//! Separate synchronous durability boundary. A process crash never authorizes replay.
use explorer_application::operations::Journal;
use rusqlite::{Connection, params};
use std::{
    io::{Error, Result},
    path::Path,
};

pub struct OperationJournal {
    db: Connection,
    _lock: std::fs::File,
}
impl OperationJournal {
    pub fn open(dir: &Path) -> Result<Self> {
        std::fs::create_dir_all(dir)?;
        crate::storage::recovery::regular(&dir.join("operations.lock")).map_err(Error::other)?;
        let lock = std::fs::OpenOptions::new()
            .create(true)
            .truncate(false)
            .read(true)
            .write(true)
            .open(dir.join("operations.lock"))?;
        lock.try_lock()
            .map_err(|_| Error::other("Another process is using the operation journal"))?;
        let db =
            crate::storage::open_local(&dir.join("operations.sqlite3")).map_err(Error::other)?;
        db.execute_batch(
            "PRAGMA trusted_schema=OFF; PRAGMA synchronous=FULL;
        PRAGMA fullfsync=ON;
        CREATE TABLE IF NOT EXISTS events(
          seq INTEGER PRIMARY KEY, operation TEXT NOT NULL, item INTEGER NOT NULL,
          phase TEXT NOT NULL, recorded INTEGER NOT NULL DEFAULT(unixepoch()),
          native_paths BLOB NOT NULL, locations TEXT NOT NULL);
        CREATE INDEX IF NOT EXISTS by_item ON events(operation,item,seq);",
        )
        .map_err(Error::other)?;
        let status: String = db
            .query_row("PRAGMA quick_check", [], |r| r.get(0))
            .map_err(Error::other)?;
        if status != "ok" {
            return Err(Error::other("Journal integrity check failed"));
        }
        Ok(Self { db, _lock: lock })
    }
    /// Keep the last status of every batch item, including interrupted handoffs.
    pub fn cleanup_history(&self) -> Result<Vec<String>> {
        let mut q = self.db.prepare(
            "WITH latest AS (
                SELECT operation,item,min(seq) AS first,max(seq) AS last FROM events
                WHERE operation GLOB 'cleanup-*' OR operation GLOB 'recovery-*'
                GROUP BY operation,item ORDER BY last DESC LIMIT 100
            )
            SELECT datetime(b.recorded,'unixepoch','localtime') || ' · ' ||
              CASE
                WHEN l.operation GLOB 'recovery-*' AND b.phase='completed' THEN 'Restored from Trash'
                WHEN b.phase='completed' THEN 'Moved to Trash'
                WHEN b.phase='trashed' THEN 'Moved to Trash (journal interrupted)'
                WHEN b.phase IN ('trashing','outcome unknown') THEN 'Outcome unknown. Check Trash and original folder'
                WHEN b.phase='planned Trash' THEN 'Interrupted before Trash'
                ELSE b.phase END || ' · ' || a.locations
            FROM latest l JOIN events a ON a.seq=l.first JOIN events b ON b.seq=l.last
            ORDER BY l.last DESC"
        ).map_err(Error::other)?;
        q.query_map([], |r| r.get(0))
            .map_err(Error::other)?
            .collect::<rusqlite::Result<_>>()
            .map_err(Error::other)
    }
    pub fn recent(&self) -> Result<Vec<String>> {
        let mut q = self
            .db
            .prepare(
                "WITH latest AS (
                    SELECT operation,item,min(seq) AS first,max(seq) AS last
                    FROM events GROUP BY operation,item
                )
                SELECT l.operation,l.item,last_event.phase,
                    first_event.phase || ' ' || first_event.locations ||
                    CASE WHEN last_event.phase IN ('completed','skipped','not started') THEN ''
                         ELSE coalesce((SELECT ' · ' || group_concat(locations,' · ') FROM events e
                             WHERE e.operation=l.operation AND e.item=l.item AND e.seq>l.first AND locations<>''),'')
                    END
                FROM latest l JOIN events first_event ON first_event.seq=l.first
                JOIN events last_event ON last_event.seq=l.last
                ORDER BY (last_event.phase NOT IN ('completed','skipped','not started')
                          AND last_event.phase NOT LIKE 'stopped %') DESC,l.last DESC LIMIT 256",
            )
            .map_err(Error::other)?;
        q.query_map([], |r| {
            Ok(format!(
                "{} #{} · {} {}",
                r.get::<_, String>(0)?,
                r.get::<_, i64>(1)?.saturating_add(1),
                r.get::<_, String>(2)?,
                r.get::<_, String>(3)?
            ))
        })
        .map_err(Error::other)?
        .collect::<rusqlite::Result<_>>()
        .map_err(Error::other)
    }
    pub fn interrupted(&self) -> Result<i64> {
        self.db.query_row("SELECT count(*) FROM events WHERE seq IN (SELECT max(seq) FROM events GROUP BY operation,item)
        AND phase NOT IN ('completed','skipped','not started') AND phase NOT LIKE 'stopped %'",[],|r|r.get(0)).map_err(Error::other)
    }
}
impl Journal for OperationJournal {
    fn record(&mut self, id: &str, index: usize, phase: &str, paths: &[&Path]) -> Result<()> {
        let raw = paths
            .iter()
            .flat_map(|p| p.as_os_str().as_encoded_bytes().iter().copied().chain([0]))
            .collect::<Vec<_>>();
        let display = paths
            .iter()
            .map(|p| format!("{p:?}"))
            .collect::<Vec<_>>()
            .join(" → ");
        self.db
            .execute(
                "INSERT INTO events(operation,item,phase,native_paths,locations) VALUES(?,?,?,?,?)",
                params![id, index as i64, phase, raw, display],
            )
            .map_err(Error::other)?;
        Ok(())
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn cleanup_history_is_persistent_and_keeps_only_the_latest_status_per_attempt() {
        let dir = tempfile::tempdir().unwrap();
        let mut db = OperationJournal::open(dir.path()).unwrap();
        let path = dir.path().join("one");
        db.record("dup-1", 0, "completed", &[&path]).unwrap();
        db.record("cleanup-a", 0, "planned Trash", &[&path])
            .unwrap();
        db.record("cleanup-a", 0, "completed", &[]).unwrap();
        db.record("cleanup-b", 0, "planned Trash", &[&path])
            .unwrap();
        db.record("cleanup-b", 0, "stopped Other", &[]).unwrap();
        drop(db);
        let rows = OperationJournal::open(dir.path())
            .unwrap()
            .cleanup_history()
            .unwrap();
        assert_eq!(rows.len(), 2);
        assert!(rows[0].contains("stopped Other") && rows[1].contains("Moved to Trash"));
        assert!(rows.iter().all(|s| s.contains("one")));
    }
    #[test]
    fn reopen_incomplete_never_replays() {
        let dir = tempfile::tempdir().unwrap();
        let p = dir.path().join("partial");
        std::fs::write(&p, b"unverified").unwrap();
        let mut db = OperationJournal::open(dir.path()).unwrap();
        db.record("a", 0, "published", &[&p]).unwrap();
        db.record("b", 0, "completed", &[]).unwrap();
        assert!(OperationJournal::open(dir.path()).is_err());
        drop(db);
        let db = OperationJournal::open(dir.path()).unwrap();
        assert_eq!(db.interrupted().unwrap(), 1);
        assert!(db.recent().unwrap()[0].contains("partial"));
        assert_eq!(std::fs::read(p).unwrap(), b"unverified");
    }
}

#[cfg(test)]
mod cleanup_batch_tests {
    use super::*;
    #[test]
    fn reopened_batches_preserve_partial_results_and_recovery_without_replay() {
        let dir = tempfile::tempdir().unwrap();
        let mut journal = OperationJournal::open(dir.path()).unwrap();
        for (i, name) in ["a", "b", "c"].iter().enumerate() {
            journal
                .record("cleanup-batch", i, "planned Trash", &[Path::new(name)])
                .unwrap();
        }
        journal
            .record("cleanup-batch", 0, "completed", &[])
            .unwrap();
        journal.record("cleanup-batch", 1, "trashing", &[]).unwrap();
        journal
            .record("cleanup-batch", 2, "not started", &[])
            .unwrap();
        journal
            .record(
                "recovery-test",
                0,
                "planned Restore",
                &[Path::new("bin"), Path::new("a")],
            )
            .unwrap();
        journal
            .record("recovery-test", 0, "completed", &[])
            .unwrap();
        drop(journal);
        let reopened = OperationJournal::open(dir.path()).unwrap();
        let rows = reopened.cleanup_history().unwrap();
        assert_eq!(rows.len(), 4);
        for (row, (phase, name)) in rows.iter().zip([
            ("Restored from Trash", "a"),
            ("not started", "c"),
            ("Outcome unknown", "b"),
            ("Moved to Trash", "a"),
        ]) {
            assert!(row.contains(phase) && row.ends_with(&format!("{name:?}")));
        }
        assert_eq!(reopened.interrupted().unwrap(), 1);
    }
}
