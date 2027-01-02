//! Separate from the operation journal. These events are never replayed.
use super::*;

pub(super) const SCHEMA: &str = "CREATE TABLE activity_history (
    id INTEGER PRIMARY KEY,
    payload TEXT NOT NULL CHECK(length(CAST(payload AS BLOB)) <= 512 AND json_valid(payload))
) STRICT;";

#[cfg(test)]
const LIMIT: i64 = 500;

fn retention(connection: &Connection) -> StorageResult<u16> {
    let setting: Option<String> = connection
        .query_row(
            "SELECT payload FROM user_preferences WHERE key='activity.retention.v1'",
            [],
            |row| row.get(0),
        )
        .optional()
        .map_err(sql_error)?;
    match setting.as_deref() {
        Some("250") => Ok(250),
        Some("100") => Ok(100),
        // Missing or invalid preferences must never disable recording or reduce retention.
        _ => Ok(500),
    }
}

fn prune(connection: &Connection, limit: u16) -> StorageResult<()> {
    // Insertion order is stable across clock changes and equal timestamps.
    connection
        .execute(
            "DELETE FROM activity_history WHERE id <=
        (SELECT id FROM activity_history ORDER BY id DESC LIMIT 1 OFFSET ?1)",
            [limit],
        )
        .map_err(sql_error)?;
    Ok(())
}

impl Database {
    pub fn activity_retention(&self) -> StorageResult<u16> {
        retention(&*self.lock()?)
    }

    pub fn set_activity_retention(&self, expected: u16, limit: u16) -> StorageResult<u16> {
        if !matches!(limit, 100 | 250 | 500) {
            return Err(StorageError::Invalid);
        }
        let mut connection = self.lock()?;
        let tx = connection
            .transaction_with_behavior(TransactionBehavior::Immediate)
            .map_err(sql_error)?;
        if retention(&tx)? != expected {
            return Err(StorageError::Conflict);
        }
        tx.execute("INSERT INTO user_preferences(key,payload_version,payload,revision,updated_at)
            VALUES('activity.retention.v1',1,?1,1,unixepoch())
            ON CONFLICT(key) DO UPDATE SET payload=excluded.payload, revision=revision+1, updated_at=excluded.updated_at",
            [limit.to_string()]).map_err(sql_error)?;
        prune(&tx, limit)?;
        tx.commit().map_err(sql_error)?;
        Ok(limit)
    }

    pub fn record_activity(&self, payload: &str) -> StorageResult<()> {
        if payload.len() > 512 {
            return Err(StorageError::Invalid);
        }
        let mut connection = self.lock()?;
        let tx = connection
            .transaction_with_behavior(TransactionBehavior::Immediate)
            .map_err(sql_error)?;
        tx.execute(
            "INSERT INTO activity_history(payload) VALUES(?1)",
            [payload],
        )
        .map_err(sql_error)?;
        prune(&tx, retention(&tx)?)?;
        tx.commit().map_err(sql_error)
    }

    pub fn activity_history(&self) -> StorageResult<Vec<String>> {
        let connection = self.lock()?;
        let limit = retention(&connection)?;
        let mut query = connection
            .prepare(
                "SELECT CASE WHEN length(CAST(payload AS BLOB)) <= 512 THEN payload END
             FROM activity_history ORDER BY id DESC LIMIT ?1",
            )
            .map_err(sql_error)?;
        query
            .query_map([limit], |r| r.get(0))
            .map_err(sql_error)?
            .collect::<Result<_, _>>()
            .map_err(sql_error)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn activity_is_bounded_and_atomic_across_reopen() {
        let temp = tempfile::tempdir().unwrap();
        let path = temp.path().join("profile.db");
        let db = Database::open(&path).unwrap();
        assert!(db.activity_history().unwrap().is_empty());
        let start = std::time::Instant::now();
        for i in 0..=LIMIT {
            db.record_activity(&i.to_string()).unwrap();
        }
        let writes = start.elapsed();
        let start = std::time::Instant::now();
        let rows = db.activity_history().unwrap();
        eprintln!("501 inserts {writes:?}, 500 rows {:?}", start.elapsed());
        assert_eq!(
            rows,
            (1..=LIMIT).rev().map(|i| i.to_string()).collect::<Vec<_>>()
        );
        assert!(db.record_activity("invalid").is_err());
        assert!(db.record_activity(&"0".repeat(513)).is_err());
        db.lock().unwrap().execute_batch("CREATE TRIGGER fail_prune BEFORE DELETE ON activity_history BEGIN SELECT RAISE(ABORT,'fixture'); END;").unwrap();
        assert!(db.record_activity("501").is_err());
        drop(db);
        assert_eq!(
            Database::open(&path).unwrap().activity_history().unwrap(),
            rows
        );
    }

    #[test]
    fn retention_is_atomic_persistent_and_rejects_stale_or_invalid_changes() {
        let temp = tempfile::tempdir().unwrap();
        let path = temp.path().join("profile.db");
        let db = Database::open(&path).unwrap();
        assert_eq!(db.activity_retention().unwrap(), 500);
        for i in 0..260 {
            db.record_activity(&i.to_string()).unwrap();
        }
        assert_eq!(db.set_activity_retention(500, 250), Ok(250));
        assert_eq!(
            db.set_activity_retention(500, 100),
            Err(StorageError::Conflict)
        );
        for invalid in [0, 1, 99, 101, 499, 501, u16::MAX] {
            assert_eq!(
                db.set_activity_retention(250, invalid),
                Err(StorageError::Invalid)
            );
        }
        db.lock().unwrap().execute_batch("CREATE TRIGGER fail_prune BEFORE DELETE ON activity_history BEGIN SELECT RAISE(ABORT,'fixture'); END;").unwrap();
        assert!(db.set_activity_retention(250, 100).is_err());
        assert_eq!(db.activity_retention().unwrap(), 250);
        assert_eq!(db.activity_history().unwrap().len(), 250);
        db.lock()
            .unwrap()
            .execute_batch("DROP TRIGGER fail_prune;")
            .unwrap();
        assert_eq!(db.set_activity_retention(250, 100), Ok(100));
        drop(db);
        let db = Database::open(&path).unwrap();
        assert_eq!(db.activity_retention().unwrap(), 100);
        db.record_activity("260").unwrap();
        db.set_activity_retention(100, 500).unwrap();
        let events = db.activity_history().unwrap();
        assert_eq!(events.len(), 100);
        assert_eq!(events.last().unwrap(), "161");
        db.lock()
            .unwrap()
            .execute_batch(
                "UPDATE user_preferences SET payload='0' WHERE key='activity.retention.v1';",
            )
            .unwrap();
        assert_eq!(db.activity_retention(), Ok(500));
        db.record_activity("261").unwrap();
        assert_eq!(
            db.lock()
                .unwrap()
                .query_row("SELECT count(*) FROM activity_history", [], |row| row
                    .get::<_, i64>(0))
                .unwrap(),
            101
        );
    }

    #[test]
    fn v2_migrates_with_an_untouched_backup() {
        let temp = tempfile::tempdir().unwrap();
        let path = temp.path().join("profile.db");
        let db = Database::open(&path).unwrap();
        db.lock().unwrap().execute_batch("DROP TABLE activity_history; DELETE FROM schema_migrations WHERE version=3; PRAGMA user_version=2;").unwrap();
        drop(db);
        Database::open(&path)
            .unwrap()
            .record_activity("{}")
            .unwrap();
        let backup = std::fs::read_dir(temp.path())
            .unwrap()
            .flatten()
            .find(|file| file.file_name().to_string_lossy().contains("pre-v2"))
            .unwrap();
        let old = Connection::open(backup.path()).unwrap();
        assert_eq!(
            old.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))
                .unwrap(),
            2
        );
        assert!(old.prepare("SELECT * FROM activity_history").is_err());
    }
}
