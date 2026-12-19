//! Disposable, per-scope search projection.
mod projection;
pub use projection::*;

use explorer_application::search::{Entry, Result};
use rusqlite::{Connection, OptionalExtension, Transaction, params};
use sha2::{Digest, Sha256};
use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

// Tantivy 0.27 uses a new on-disk format. Never mutate an older generation.
const VERSION: u32 = 3;
const UNAVAILABLE: &str =
    "No compatible index for this folder and policy. Build or refresh the index.";
const STORAGE: &str = "Cannot write the search catalog. Check storage and permissions.";
const LIMIT: &str = "Index budget reached. Choose a smaller folder or exclude more entries.";
const GIB: u64 = 1 << 30;
pub struct Catalog {
    root: PathBuf,
    policy: String,
}
pub struct Snapshot {
    pub index: Projection,
    pub updated: u64,
    pub skipped: u64,
    pub changed: u64,
}
fn digest(bytes: &[u8]) -> String {
    use std::fmt::Write;
    let mut out = String::new();
    for byte in Sha256::digest(bytes) {
        write!(out, "{byte:02x}").unwrap();
    }
    out
}
// Tantivy may retire segment files between read_dir and metadata. Retry a
// complete pass after a short delay, never treating missing bytes as zero.
fn measure_catalog(mut scan: impl FnMut() -> std::io::Result<u64>) -> Result<u64> {
    for delay in [2, 8] {
        match scan() {
            Ok(n) => return Ok(n),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
                tracing::debug!(
                    event = "search.budget_retry",
                    delay,
                    "Catalog changed during quota scan"
                );
                std::thread::sleep(std::time::Duration::from_millis(delay));
            }
            Err(_) => return Err(STORAGE),
        }
    }
    scan().map_err(|_| STORAGE)
}
fn budget(dir: &Path) -> Result<()> {
    fn bytes(path: &Path, depth: u8) -> std::io::Result<u64> {
        let mut total = 0;
        for item in fs::read_dir(path)? {
            let item = item?;
            if item.file_type()?.is_dir() && depth > 0 {
                total += bytes(&item.path(), depth - 1)?;
            } else {
                total += item.metadata()?.len();
            }
        }
        Ok(total)
    }
    if fs4::available_space(dir).map_err(|_| STORAGE)? < GIB
        || measure_catalog(|| bytes(dir, 2))? >= 8 * GIB
    {
        return Err(LIMIT);
    }
    Ok(())
}
impl Catalog {
    pub fn new(base: &Path, scope: &[u8], policy: &[u8]) -> Self {
        Self {
            root: base.join(digest(scope)),
            policy: format!("{VERSION}-{}", digest(policy)),
        }
    }
    /// Coordinate independent desktop processes before opening either generation.
    pub fn lock(&self) -> Result<fs::File> {
        let base = self.root.parent().ok_or(STORAGE)?;
        fs::create_dir_all(base).map_err(|_| STORAGE)?;
        if !fs::symlink_metadata(base).is_ok_and(|m| m.is_dir()) {
            return Err(STORAGE);
        }
        crate::storage::recovery::regular(&base.join("writer.lock")).map_err(|_| STORAGE)?;
        let file = fs::OpenOptions::new()
            .read(true)
            .write(true)
            .create(true)
            .truncate(false)
            .open(base.join("writer.lock"))
            .map_err(|_| STORAGE)?;
        file.try_lock()
            .map_err(|_| "Another window is using the index. Try again shortly.")?;
        for path in [&self.root, &self.root.join("a"), &self.root.join("b")] {
            if fs::symlink_metadata(path).is_ok_and(|s| !s.is_dir()) {
                return Err(STORAGE);
            }
        }
        Ok(file)
    }
    fn active(&self) -> Option<&'static str> {
        let pointer = self.root.join("current");
        let meta = fs::symlink_metadata(&pointer).ok()?;
        if !meta.is_file() || meta.len() != 1 {
            return None;
        }
        match fs::read(pointer).ok()?.as_slice() {
            b"a" => Some("a"),
            b"b" => Some("b"),
            _ => None,
        }
    }
    fn load(&self, slot: &str) -> Result<(Snapshot, Connection)> {
        let path = self.root.join(slot);
        // A generation is flat. Never allow a substituted catalog or segment
        // to redirect SQLite, mmap, garbage collection or an incremental write.
        for entry in fs::read_dir(&path).map_err(|_| UNAVAILABLE)? {
            if !entry.and_then(|e| e.file_type()).is_ok_and(|t| t.is_file()) {
                return Err(UNAVAILABLE);
            }
        }
        let db = Connection::open_with_flags(
            path.join("catalog.db"),
            rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE,
        )
        .map_err(|_| UNAVAILABLE)?;
        db.pragma_update(None, "trusted_schema", false)
            .map_err(|_| UNAVAILABLE)?;
        let (policy, nonce, updated, skipped, count): (String, String, i64, i64, i64) = db
            .query_row(
                "SELECT policy,nonce,updated,skipped,entries FROM checkpoint",
                [],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?)),
            )
            .map_err(|_| UNAVAILABLE)?;
        if policy != self.policy
            || nonce.is_empty()
            || nonce.len() > 40
            || updated < 0
            || skipped < 0
            || count < 0
        {
            return Err(UNAVAILABLE);
        }
        let index = Projection::open(&path, false)?;
        if index.checkpoint()? != nonce || index.reader()?.count() != count as u64 {
            return Err(UNAVAILABLE);
        }
        Ok((
            Snapshot {
                index,
                updated: updated as u64,
                skipped: skipped as u64,
                changed: 0,
            },
            db,
        ))
    }
    pub fn read(&self) -> Result<Snapshot> {
        Ok(self.load(self.active().ok_or(UNAVAILABLE)?)?.0)
    }
    pub fn clear(&self) -> Result<()> {
        if self.root.exists() {
            fs::remove_dir_all(&self.root).map_err(|_| STORAGE)?;
        }
        Ok(())
    }
    /// Serialize writes at the broker. A fresh generation is published only after both commits.
    pub fn refresh(
        &self,
        rebuild: bool,
        cancel: &dyn Fn() -> bool,
        scan: impl FnOnce(&mut Update<'_>) -> Result<u64>,
    ) -> Result<Snapshot> {
        fs::create_dir_all(&self.root).map_err(|_| STORAGE)?;
        let base = self.root.parent().ok_or(STORAGE)?;
        budget(base)?;
        let active = self.active();
        let existing = active
            .filter(|_| !rebuild)
            .and_then(|s| self.load(s).ok())
            .filter(|(snapshot, db)| {
                // Keep full checksum I/O off paginated reads. Repair on the next
                // authorized refresh without broadening the user's indexing policy.
                snapshot.index.intact()
                    && db
                        .query_row("PRAGMA quick_check", [], |r| r.get::<_, String>(0))
                        .is_ok_and(|v| v == "ok")
                    && db
                        .query_row("SELECT count(*) FROM stamps", [], |r| r.get::<_, i64>(0))
                        .is_ok_and(|count| {
                            snapshot
                                .index
                                .reader()
                                .is_ok_and(|r| r.count() == count as u64)
                        })
            });
        let fresh = existing.is_none();
        if fresh && active.is_some() && !rebuild {
            tracing::warn!(
                event = "search.rebuild",
                "Rebuilding incompatible or damaged search generation"
            );
        }
        if cancel() {
            return Err("Cancelled.");
        }
        let spare = if active == Some("a") { "b" } else { "a" };
        let (index, mut db) = if let Some((snapshot, db)) = existing {
            (snapshot.index, db)
        } else {
            let path = self.root.join(spare);
            if path.exists() {
                fs::remove_dir_all(&path).map_err(|_| STORAGE)?;
            }
            fs::create_dir(&path).map_err(|_| STORAGE)?;
            let db = Connection::open(path.join("catalog.db")).map_err(|_| STORAGE)?;
            db.execute_batch("CREATE TABLE stamps(path TEXT PRIMARY KEY,stamp TEXT NOT NULL) WITHOUT ROWID;
                CREATE TABLE checkpoint(policy TEXT,nonce TEXT,updated INTEGER,skipped INTEGER,entries INTEGER);").map_err(|_|STORAGE)?;
            (Projection::open(&path, true)?, db)
        };
        db.execute_batch(
            "PRAGMA temp_store=FILE; PRAGMA cache_size=-8192;
            CREATE TEMP TABLE seen(path TEXT PRIMARY KEY) WITHOUT ROWID;",
        )
        .map_err(|_| STORAGE)?;
        let tx = db.transaction().map_err(|_| STORAGE)?;
        let mut work = Update {
            tx: &tx,
            writer: index.writer()?,
            base,
            count: 0,
            changed: 0,
            input: 0,
            delete_bytes: 0,
            cancel,
            fresh,
        };
        let skipped = scan(&mut work)?;
        if !fresh {
            let mut stmt = tx
                .prepare("SELECT path FROM stamps WHERE path NOT IN (SELECT path FROM seen)")
                .map_err(|_| STORAGE)?;
            let mut rows = stmt.query([]).map_err(|_| STORAGE)?;
            while let Some(row) = rows.next().map_err(|_| STORAGE)? {
                if cancel() {
                    return Err("Cancelled.");
                }
                let path: String = row.get(0).map_err(|_| STORAGE)?;
                work.remove(&path)?;
                work.changed += 1;
            }
            drop(rows);
            tx.execute(
                "DELETE FROM stamps WHERE path NOT IN (SELECT path FROM seen)",
                [],
            )
            .map_err(|_| STORAGE)?;
        }
        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_err(|_| STORAGE)?;
        let updated = now.as_secs();
        let changed = work.changed;
        let nonce = if fresh || changed > 0 {
            now.as_nanos().to_string()
        } else {
            index.checkpoint()?
        };
        tx.execute("DELETE FROM checkpoint", [])
            .map_err(|_| STORAGE)?;
        tx.execute(
            "INSERT INTO checkpoint VALUES(?,?,?,?,?)",
            params![
                self.policy,
                nonce,
                updated as i64,
                skipped as i64,
                work.count as i64
            ],
        )
        .map_err(|_| STORAGE)?;
        if cancel() {
            return Err("Cancelled.");
        }
        budget(base)?;
        if fresh || changed > 0 {
            work.writer.publish(&nonce)?;
        } else {
            drop(work);
        }
        // A crash in this gap leaves two different nonces. Never serve that generation.
        tx.commit().map_err(|_| STORAGE)?;
        if fresh {
            let mut pointer = tempfile::NamedTempFile::new_in(&self.root).map_err(|_| STORAGE)?;
            pointer.write_all(spare.as_bytes()).map_err(|_| STORAGE)?;
            pointer.as_file().sync_all().map_err(|_| STORAGE)?;
            pointer
                .persist(self.root.join("current"))
                .map_err(|_| STORAGE)?;
            if let Some(slot) = active {
                let _ = fs::remove_dir_all(self.root.join(slot));
            }
        }
        Ok(Snapshot {
            index,
            updated,
            skipped,
            changed,
        })
    }
}
pub struct Update<'a> {
    tx: &'a Transaction<'a>,
    writer: Writer<'a>,
    base: &'a Path,
    count: u64,
    changed: u64,
    input: u64,
    delete_bytes: usize,
    cancel: &'a dyn Fn() -> bool,
    fresh: bool,
}
impl Update<'_> {
    fn remove(&mut self, path: &str) -> Result<()> {
        // Tantivy retains pending deletion terms until the next commit.
        self.delete_bytes += path.len() + 128;
        if self.delete_bytes > 32 * 1024 * 1024 {
            return Err(
                "Many entries changed. Rebuild the index to replace them in one generation.",
            );
        }
        self.writer.remove(path);
        Ok(())
    }
    pub fn observe(
        &mut self,
        mut e: Entry,
        stamp: &str,
        enrich: impl FnOnce(&mut Entry) -> Result<()>,
    ) -> Result<()> {
        if (self.cancel)() {
            return Err("Cancelled.");
        }
        self.count += 1;
        if self.count > 10_000_000 {
            return Err(LIMIT);
        }
        if self.count.is_multiple_of(4096) {
            budget(self.base)?;
            std::thread::sleep(std::time::Duration::from_millis(2));
        }
        if !self.fresh {
            self.tx
                .prepare_cached("INSERT INTO seen VALUES(?)")
                .and_then(|mut s| s.execute([&e.path]))
                .map_err(|_| STORAGE)?;
            let prior: Option<String> = self
                .tx
                .prepare_cached("SELECT stamp FROM stamps WHERE path=?")
                .and_then(|mut s| s.query_row([&e.path], |r| r.get(0)).optional())
                .map_err(|_| STORAGE)?;
            if let Some(old) = prior {
                if !old.is_empty() && old == stamp {
                    return Ok(());
                }
                self.remove(&e.path)?;
            }
        }
        enrich(&mut e)?;
        let stamp = if e.incomplete { "" } else { stamp };
        self.input +=
            (e.content.len() + e.path.len() + e.metadata.len() + e.camera.len() + e.tags.len())
                as u64;
        if self.input > 2 * GIB {
            return Err(LIMIT);
        }
        self.tx
            .prepare_cached("INSERT OR REPLACE INTO stamps VALUES(?,?)")
            .and_then(|mut s| s.execute(params![e.path, stamp]))
            .map_err(|_| STORAGE)?;
        self.writer.add(&e)?;
        self.changed += 1;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use explorer_application::search::Query;

    #[test]
    fn quota_scan_retries_disappearing_segments_but_fails_closed() {
        use std::io::ErrorKind;
        let mut attempts = 0;
        let result = measure_catalog(|| {
            attempts += 1;
            if attempts == 1 {
                Err(ErrorKind::NotFound.into())
            } else {
                Ok(8 * GIB)
            }
        });
        assert_eq!(result, Ok(8 * GIB));
        assert_eq!(attempts, 2);
        for (kind, expected) in [(ErrorKind::NotFound, 3), (ErrorKind::PermissionDenied, 1)] {
            attempts = 0;
            assert_eq!(
                measure_catalog(|| {
                    attempts += 1;
                    Err(kind.into())
                }),
                Err(STORAGE)
            );
            assert_eq!(attempts, expected);
        }
    }

    #[test]
    fn parity_replay_removal_and_recovery() {
        let temp = tempfile::tempdir().unwrap();
        let cat = Catalog::new(temp.path(), b"scope", b"policy");
        let mut e = Entry {
            path: "Trips/holiday[1].RAF".into(),
            size: 100_000_001,
            modified: Some(20),
            rating: 4,
            camera: "Sony A7".into(),
            tags: "travel".into(),
            content: "Meet at Hôtel".into(),
            metadata: "read-only".into(),
            incomplete: false,
        };
        let seed = |work: &mut Update| {
            work.observe(e.clone(), "v1", |_| Ok(()))?;
            Ok(0)
        };
        let first = cat.refresh(false, &|| false, seed).unwrap();
        assert_eq!(first.changed, 1);
        let r = first.index.reader().unwrap();
        for input in [
            "name:holiday ext:raf type:image size:>100MB modified:last30days camera:Sony rating:>=4",
            "fuzzy:holidy",
            "tag:travel path:trips",
            "content:hôtel",
            "meta:read-only",
            "name:[1]",
            "size:<100",
            "name:.*",
            "rating:5",
        ] {
            let q = Query::parse(input, 1000).unwrap();
            let mut count = 0;
            r.visit(&q, &|| false, |hit| {
                assert_eq!(hit.path, e.path);
                count += 1;
                Ok(true)
            })
            .unwrap();
            assert_eq!(count, usize::from(q.matches(&e)), "{input}");
        }
        drop(first);
        assert_eq!(
            cat.refresh(false, &|| false, |work| {
                work.observe(e.clone(), "v1", |_| panic!())?;
                Ok(0)
            })
            .unwrap()
            .changed,
            0
        );
        assert!(cat.refresh(true, &|| true, seed).is_err());
        assert_eq!(cat.read().unwrap().index.reader().unwrap().count(), 1);
        assert!(
            Catalog::new(temp.path(), b"scope", b"other")
                .read()
                .is_err()
        );
        assert!(
            Catalog::new(temp.path(), b"other", b"policy")
                .read()
                .is_err()
        );
        let path = cat.root.join(cat.active().unwrap());
        Connection::open(path.join("catalog.db"))
            .unwrap()
            .execute("UPDATE checkpoint SET nonce='interrupted'", [])
            .unwrap();
        assert!(cat.read().is_err());
        assert_eq!(cat.refresh(false, &|| false, seed).unwrap().changed, 1);
        let path = cat.root.join(cat.active().unwrap());
        Connection::open(path.join("catalog.db"))
            .unwrap()
            .execute("DELETE FROM stamps", [])
            .unwrap();
        assert_eq!(cat.refresh(false, &|| false, seed).unwrap().changed, 1);
        assert_eq!(cat.read().unwrap().index.reader().unwrap().count(), 1);
        e.rating = 2;
        let replaced = cat
            .refresh(false, &|| false, |w| {
                w.observe(e.clone(), "v2", |_| Ok(()))?;
                Ok(0)
            })
            .unwrap();
        assert_eq!(replaced.index.reader().unwrap().count(), 1);
        drop(replaced);
        assert_eq!(
            cat.refresh(false, &|| false, |_| Ok(0))
                .unwrap()
                .index
                .reader()
                .unwrap()
                .count(),
            0
        );
        cat.clear().unwrap();
        assert!(cat.read().is_err());
    }
}
