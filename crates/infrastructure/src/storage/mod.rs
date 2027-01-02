//! Serialized SQLite connection; blocking worker use only. No destructive filesystem APIs.
use explorer_domain::{platform::NativePath, storage::*};
use rusqlite::{Connection, OptionalExtension, TransactionBehavior, params};
use sha2::{Digest, Sha256};
use std::{
    path::Path,
    sync::{Mutex, MutexGuard},
    time::Duration,
};

pub use explorer_domain::storage::StorageError;
mod activity;
pub(crate) mod recovery;
pub const SCHEMA_VERSION: i64 = 3;
pub struct Database {
    connection: Mutex<Connection>,
}
pub(crate) fn sql_error(error: rusqlite::Error) -> StorageError {
    match error.sqlite_error_code() {
        Some(rusqlite::ErrorCode::DatabaseBusy | rusqlite::ErrorCode::DatabaseLocked) => {
            StorageError::Busy
        }
        Some(rusqlite::ErrorCode::DatabaseCorrupt | rusqlite::ErrorCode::NotADatabase) => {
            StorageError::Corrupt
        }
        Some(rusqlite::ErrorCode::ConstraintViolation) => StorageError::Conflict,
        _ => StorageError::Unavailable,
    }
}
pub(crate) fn open_local(path: &Path) -> StorageResult<Connection> {
    recovery::check_files(path)?;
    let parent = path
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .unwrap_or(Path::new("."));
    if !std::fs::symlink_metadata(parent)
        .map_err(|_| StorageError::Unavailable)?
        .is_dir()
    {
        return Err(StorageError::Unavailable);
    }
    let local = parent
        .canonicalize()
        .map_err(|_| StorageError::Unavailable)?
        .join(path.file_name().ok_or(StorageError::Invalid)?);
    Connection::open_with_flags(
        local,
        rusqlite::OpenFlags::default() | rusqlite::OpenFlags::SQLITE_OPEN_NOFOLLOW,
    )
    .map_err(sql_error)
}

pub(crate) fn configure(connection: &Connection) -> StorageResult<()> {
    connection
        .busy_timeout(Duration::from_secs(2))
        .map_err(sql_error)?;
    connection.execute_batch("PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA trusted_schema=OFF; PRAGMA wal_autocheckpoint=1000;").map_err(sql_error)?;
    connection.set_prepared_statement_cache_capacity(32);
    Ok(())
}
fn migrations() -> Vec<String> {
    let mut initial = String::new();
    for collection in Collection::ALL {
        initial.push_str(&format!("CREATE TABLE {} (
            key TEXT PRIMARY KEY NOT NULL CHECK(length(key) BETWEEN 1 AND 1024),
            payload_version INTEGER NOT NULL CHECK(payload_version=1),
            payload TEXT NOT NULL CHECK(json_valid(payload) AND length(CAST(payload AS BLOB))<=1048576),
            path_platform INTEGER, path BLOB,
            revision INTEGER NOT NULL CHECK(revision>0), updated_at INTEGER NOT NULL,
            CHECK((path_platform IS NULL AND path IS NULL) OR
                (path_platform IN (1,2) AND path IS NOT NULL AND length(path)<=65536)),
            CHECK(path_platform IS NOT 2 OR length(path)%2=0)
            {} ) STRICT;", collection.table(), if collection == Collection::Ratings {
                ", CHECK(json_type(payload,'$.rating')='integer' AND json_extract(payload,'$.rating') BETWEEN 0 AND 5 AND json_extract(payload,'$.rating') IS NOT NULL)"
            } else { "" }));
    }
    let mut indexes = String::new();
    for collection in Collection::ALL {
        indexes.push_str(&format!("CREATE INDEX {0}_updated ON {0}(updated_at,key); CREATE INDEX {0}_path ON {0}(path_platform,path) WHERE path IS NOT NULL;", collection.table()));
    }
    vec![initial, indexes, activity::SCHEMA.to_owned()]
}
impl Database {
    pub fn open(path: &Path) -> StorageResult<Self> {
        let mut connection = open_local(path)?;
        connection
            .pragma_update(None, "trusted_schema", false)
            .map_err(sql_error)?;
        let previous: i64 = connection
            .query_row("PRAGMA user_version", [], |r| r.get(0))
            .map_err(sql_error)?;
        if !(0..=SCHEMA_VERSION).contains(&previous) {
            return Err(StorageError::Incompatible);
        }
        check(&connection)?;
        if previous > 0 && previous < SCHEMA_VERSION {
            let mut backup = path.as_os_str().to_os_string();
            let timestamp = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap_or_default()
                .as_nanos();
            backup.push(format!(".pre-v{previous}-{timestamp}.sqlite3"));
            let reservation = std::fs::OpenOptions::new()
                .write(true)
                .create_new(true)
                .open(&backup)
                .map_err(|_| StorageError::Unavailable)?;
            drop(reservation);
            connection
                .backup("main", Path::new(&backup), rusqlite::backup::NO_PROGRESS)
                .map_err(sql_error)?;
        }
        configure(&connection)?;
        // Single immediate transaction serializes schema inspection and migration across processes.
        let tx = connection
            .transaction_with_behavior(TransactionBehavior::Immediate)
            .map_err(sql_error)?;
        let version: i64 = tx
            .query_row("PRAGMA user_version", [], |r| r.get(0))
            .map_err(sql_error)?;
        if !(0..=SCHEMA_VERSION).contains(&version) {
            return Err(StorageError::Incompatible);
        }
        tx.execute_batch("CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY, checksum TEXT NOT NULL, applied_at INTEGER NOT NULL) STRICT;").map_err(sql_error)?;
        for (index, sql) in migrations().iter().enumerate() {
            let target = index as i64 + 1;
            let checksum = Sha256::digest(sql.as_bytes())
                .iter()
                .map(|b| format!("{b:02x}"))
                .collect::<String>();
            if target <= version {
                let stored: Option<String> = tx
                    .query_row(
                        "SELECT checksum FROM schema_migrations WHERE version=?1",
                        [target],
                        |r| r.get(0),
                    )
                    .optional()
                    .map_err(sql_error)?;
                if stored.as_deref() != Some(&checksum) {
                    return Err(StorageError::Incompatible);
                }
            } else {
                tx.execute_batch(sql).map_err(sql_error)?;
                tx.execute(
                    "INSERT INTO schema_migrations VALUES (?1,?2,unixepoch())",
                    params![target, checksum],
                )
                .map_err(sql_error)?;
                tx.pragma_update(None, "user_version", target)
                    .map_err(sql_error)?;
            }
        }
        tx.commit().map_err(sql_error)?;
        let db = Self {
            connection: Mutex::new(connection),
        };
        db.integrity_check()?;
        Ok(db)
    }
    fn lock(&self) -> StorageResult<MutexGuard<'_, Connection>> {
        self.connection
            .lock()
            .map_err(|_| StorageError::Unavailable)
    }
    pub fn integrity_check(&self) -> StorageResult<()> {
        check(&*self.lock()?)
    }
    pub fn checkpoint(&self) -> StorageResult<()> {
        let (busy, _, _): (i64, i64, i64) = self
            .lock()?
            .query_row("PRAGMA wal_checkpoint(TRUNCATE)", [], |r| {
                Ok((r.get(0)?, r.get(1)?, r.get(2)?))
            })
            .map_err(sql_error)?;
        if busy != 0 {
            Err(StorageError::Busy)
        } else {
            Ok(())
        }
    }
    /// Creates a new consistent backup; never overwrites any existing file.
    pub fn backup(&self, destination: &Path) -> StorageResult<()> {
        recovery::check_files(destination)?;
        let reservation = std::fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(destination)
            .map_err(|_| StorageError::Unavailable)?;
        drop(reservation);
        self.lock()?
            .backup("main", destination, rusqlite::backup::NO_PROGRESS)
            .map_err(sql_error)?;
        let saved =
            Connection::open_with_flags(destination, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY)
                .map_err(sql_error)?;
        check(&saved)
    }
    /// Offline recovery into a NEW path preserves the damaged original and its WAL for diagnosis.
    pub fn recover(backup: &Path, destination: &Path) -> StorageResult<Self> {
        recovery::check_files(backup)?;
        let source =
            Connection::open_with_flags(backup, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY)
                .map_err(sql_error)?;
        check(&source)?;
        let source = Self {
            connection: Mutex::new(source),
        };
        source.backup(destination)?;
        Self::open(destination)
    }
}
fn check(connection: &Connection) -> StorageResult<()> {
    connection
        .pragma_update(None, "trusted_schema", false)
        .map_err(sql_error)?;
    let result: String = connection
        .query_row("PRAGMA integrity_check", [], |r| r.get(0))
        .map_err(sql_error)?;
    if result != "ok" {
        return Err(StorageError::Corrupt);
    }
    let broken = connection
        .prepare("PRAGMA foreign_key_check")
        .map_err(sql_error)?
        .exists([])
        .map_err(sql_error)?;
    if broken {
        return Err(StorageError::Corrupt);
    }
    Ok(())
}
fn decode(row: &rusqlite::Row<'_>) -> rusqlite::Result<Record> {
    let platform: Option<i64> = row.get(3)?;
    let bytes: Option<Vec<u8>> = row.get(4)?;
    let path = match (platform, bytes) {
        (Some(1), Some(v)) => Some(NativePath::Unix(v)),
        (Some(2), Some(v)) => Some(NativePath::Windows(
            v.as_chunks::<2>()
                .0
                .iter()
                .map(|p| u16::from_le_bytes([p[0], p[1]]))
                .collect(),
        )),
        _ => None,
    };
    Ok(Record {
        key: row.get(0)?,
        payload_version: row.get(1)?,
        json: row.get(2)?,
        path,
        revision: row.get::<_, i64>(5)? as u64,
        updated_at: row.get(6)?,
    })
}
impl RecordStore for Database {
    fn get(&self, collection: Collection, key: &str) -> StorageResult<Option<Record>> {
        self.lock()?
            .prepare_cached(&format!(
                "SELECT * FROM {} WHERE key=?1",
                collection.table()
            ))
            .map_err(sql_error)?
            .query_row([key], decode)
            .optional()
            .map_err(sql_error)
    }
    fn list(
        &self,
        collection: Collection,
        after: &str,
        limit: usize,
    ) -> StorageResult<Vec<Record>> {
        if !(1..=1000).contains(&limit) {
            return Err(StorageError::Invalid);
        }
        let connection = self.lock()?;
        let mut statement = connection
            .prepare_cached(&format!(
                "SELECT * FROM {} WHERE key>?1 ORDER BY key LIMIT ?2",
                collection.table()
            ))
            .map_err(sql_error)?;
        let rows = statement
            .query_map(params![after, limit as i64], decode)
            .map_err(sql_error)?;
        let mut page = Vec::new();
        let mut bytes = 0usize;
        for row in rows {
            let row = row.map_err(sql_error)?;
            let path_bytes = match &row.path {
                Some(NativePath::Unix(v)) => v.len(),
                Some(NativePath::Windows(v)) => v.len() * 2,
                None => 0,
            };
            let cost = row.json.len() + row.key.len() + path_bytes + 128;
            if bytes + cost > 16 * 1024 * 1024 {
                break;
            }
            bytes += cost;
            page.push(row);
        }
        Ok(page)
    }
    fn apply(&self, mutations: &[Mutation]) -> StorageResult<()> {
        if mutations.len() > 1000 {
            return Err(StorageError::Invalid);
        }
        let mut connection = self.lock()?;
        let tx = connection
            .transaction_with_behavior(TransactionBehavior::Immediate)
            .map_err(sql_error)?;
        let mut batch_bytes = 0usize;
        for mutation in mutations {
            match mutation {
                Mutation::Put {
                    collection,
                    record,
                    expected_revision,
                } => {
                    batch_bytes = batch_bytes.saturating_add(record.json.len());
                    if record.key.is_empty()
                        || record.key.len() > 1024
                        || record.json.len() > 1048576
                        || batch_bytes > 16 * 1024 * 1024
                        || record.payload_version != 1
                        || serde_json::from_str::<serde_json::Value>(&record.json).is_err()
                    {
                        return Err(StorageError::Invalid);
                    }
                    let (platform, path) = match &record.path {
                        Some(NativePath::Unix(v)) => (Some(1), Some(v.clone())),
                        Some(NativePath::Windows(v)) => (
                            Some(2),
                            Some(v.iter().flat_map(|u| u.to_le_bytes()).collect::<Vec<_>>()),
                        ),
                        None => (None, None),
                    };
                    if path.as_ref().is_some_and(|p| p.len() > 65536) {
                        return Err(StorageError::Invalid);
                    }
                    let revision = expected_revision
                        .unwrap_or(0)
                        .checked_add(1)
                        .filter(|v| *v <= i64::MAX as u64)
                        .ok_or(StorageError::Invalid)?;
                    let sql = if expected_revision.is_some() {
                        format!(
                            "UPDATE {} SET payload_version=?2,payload=?3,path_platform=?4,path=?5,revision=?6,updated_at=unixepoch() WHERE key=?1 AND revision=?7",
                            collection.table()
                        )
                    } else {
                        format!(
                            "INSERT INTO {} VALUES (?1,?2,?3,?4,?5,?6,unixepoch())",
                            collection.table()
                        )
                    };
                    let mut statement = tx.prepare_cached(&sql).map_err(sql_error)?;
                    let changed = if let Some(expected) = expected_revision {
                        statement.execute(params![
                            record.key,
                            record.payload_version,
                            record.json,
                            platform,
                            path,
                            revision as i64,
                            *expected as i64
                        ])
                    } else {
                        statement.execute(params![
                            record.key,
                            record.payload_version,
                            record.json,
                            platform,
                            path,
                            revision as i64
                        ])
                    }
                    .map_err(sql_error)?;
                    if changed != 1 {
                        return Err(StorageError::Conflict);
                    }
                }
                Mutation::Delete {
                    collection,
                    key,
                    expected_revision,
                } => {
                    let changed = tx
                        .prepare_cached(&format!(
                            "DELETE FROM {} WHERE key=?1 AND revision=?2",
                            collection.table()
                        ))
                        .map_err(sql_error)?
                        .execute(params![
                            key,
                            i64::try_from(*expected_revision).map_err(|_| StorageError::Invalid)?
                        ])
                        .map_err(sql_error)?;
                    if changed != 1 {
                        return Err(StorageError::Conflict);
                    }
                }
            }
        }
        tx.commit().map_err(sql_error)
    }
}

pub mod worker;

impl Database {
    fn session_labels(&self, manifest: &Record) -> StorageResult<Vec<String>> {
        if let Ok(labels) = serde_json::from_str::<Vec<String>>(&manifest.json)
            && labels.len() <= 16
            && labels
                .iter()
                .all(|l| explorer_application::validate_request(l, 1, "restore").is_ok())
        {
            return Ok(labels);
        }
        // Salvage independently committed records only when the manifest has an
        // invalid shape. Never interpret a stored label as a path or grant.
        let conn = self.lock()?;
        let mut query=conn.prepare("SELECT substr(key,9) FROM workspace_layouts WHERE key='session-main' OR key GLOB 'session-workspace-*' ORDER BY key LIMIT 16").map_err(sql_error)?;
        let rows = query
            .query_map([], |r| r.get::<_, String>(0))
            .map_err(sql_error)?;
        let mut labels = rows
            .collect::<rusqlite::Result<Vec<_>>>()
            .map_err(sql_error)?;
        labels.retain(|l| explorer_application::validate_request(l, 1, "restore").is_ok());
        if labels.is_empty() {
            return Err(StorageError::Corrupt);
        }
        tracing::warn!(
            event = "workspace.salvage",
            windows = labels.len(),
            "Recovered window records from invalid manifest"
        );
        Ok(labels)
    }
    /// A window is one bounded record; the manifest and records commit atomically.
    pub fn read_session_bundle(&self) -> StorageResult<Option<String>> {
        let Some(manifest) = self.get(Collection::WorkspaceLayouts, "session-manifest")? else {
            return self.read_workspace();
        };
        let labels = self.session_labels(&manifest)?;
        let mut sessions = serde_json::Map::new();
        for label in labels.into_iter().take(16) {
            if let Some(record) =
                self.get(Collection::WorkspaceLayouts, &format!("session-{label}"))?
                && let Ok(value) = serde_json::from_str(&record.json)
            {
                sessions.insert(label, value);
            }
        }
        Ok(Some(serde_json::Value::Object(sessions).to_string()))
    }
    pub fn write_session_bundle(&self, json: String) -> StorageResult<()> {
        let sessions: std::collections::BTreeMap<String, serde_json::Value> =
            serde_json::from_str(&json).map_err(|_| StorageError::Invalid)?;
        if sessions.len() > 16 {
            return Err(StorageError::Invalid);
        }
        let mut records: Vec<(String, String)> = sessions
            .iter()
            .map(|(label, value)| (format!("session-{label}"), value.to_string()))
            .collect();
        records.push((
            "session-manifest".into(),
            serde_json::to_string(&sessions.keys().collect::<Vec<_>>())
                .map_err(|_| StorageError::Invalid)?,
        ));
        let mut mutations = Vec::new();
        if let Some(old) = self.get(Collection::WorkspaceLayouts, "session-manifest")? {
            let labels = self.session_labels(&old)?;
            for label in labels {
                if !sessions.contains_key(&label) {
                    let key = format!("session-{label}");
                    if let Some(record) = self.get(Collection::WorkspaceLayouts, &key)? {
                        mutations.push(Mutation::Delete {
                            collection: Collection::WorkspaceLayouts,
                            key,
                            expected_revision: record.revision,
                        });
                    }
                }
            }
        }
        for (key, json) in records {
            let old = self.get(Collection::WorkspaceLayouts, &key)?;
            if old.as_ref().is_some_and(|r| r.json == json) {
                continue;
            }
            mutations.push(Mutation::Put {
                collection: Collection::WorkspaceLayouts,
                expected_revision: old.map(|r| r.revision),
                record: Record {
                    key,
                    json,
                    payload_version: 1,
                    path: None,
                    revision: 0,
                    updated_at: 0,
                },
            });
        }
        if mutations.is_empty() {
            Ok(())
        } else {
            self.apply(&mutations)
        }
    }
    pub fn read_workspace(&self) -> StorageResult<Option<String>> {
        Ok(self
            .get(Collection::WorkspaceLayouts, "main")?
            .map(|r| r.json))
    }
    pub fn write_workspace(&self, json: String) -> StorageResult<()> {
        let old = self.get(Collection::WorkspaceLayouts, "main")?;
        self.apply(&[Mutation::Put {
            collection: Collection::WorkspaceLayouts,
            expected_revision: old.map(|r| r.revision),
            record: Record {
                key: "main".into(),
                payload_version: 1,
                json,
                path: None,
                revision: 0,
                updated_at: 0,
            },
        }])
    }
}

impl Database {
    /// Persist one completed scan summary and bound history in the same transaction.
    pub fn record_scan_history(&self, record: Record) -> StorageResult<()> {
        let old = self.list(Collection::StorageScanHistory, "", 1000)?;
        let mut changes = vec![Mutation::Put {
            collection: Collection::StorageScanHistory,
            record,
            expected_revision: None,
        }];
        changes.extend(old.into_iter().skip(99).map(|r| Mutation::Delete {
            collection: Collection::StorageScanHistory,
            key: r.key,
            expected_revision: r.revision,
        }));
        self.apply(&changes)
    }
}

#[cfg(test)]
mod migration_tests {
    use super::*;
    #[test]
    fn session_manifest_and_windows_recover_atomically() {
        let temp = tempfile::tempdir().unwrap();
        let path = temp.path().join("sessions.sqlite3");
        let db = Database::open(&path).unwrap();
        let original =
            serde_json::json!({"main": {"tabs": ["one"]}, "workspace-second": {"tabs": ["two"]}})
                .to_string();
        db.write_session_bundle(original.clone()).unwrap();
        let oversized = serde_json::json!({"main": {"tabs": ["changed"]}, "workspace-second": {"payload": "x".repeat(1_048_577)}}).to_string();
        assert!(db.write_session_bundle(oversized).is_err());
        drop(db);
        let db = Database::open(&path).unwrap();
        assert_eq!(db.read_session_bundle().unwrap().unwrap(), original);
        db.write_session_bundle(serde_json::json!({"main": {"tabs": ["one"]}}).to_string())
            .unwrap();
        assert!(
            db.get(Collection::WorkspaceLayouts, "session-workspace-second")
                .unwrap()
                .is_none()
        );
    }

    #[test]
    fn invalid_manifest_recovers_independent_window_rows() {
        let temp = tempfile::tempdir().unwrap();
        let db = Database::open(&temp.path().join("state.sqlite3")).unwrap();
        let original = r#"{"main":{"tabs":["one"]},"workspace-2":{"tabs":["two"]}}"#;
        db.write_session_bundle(original.into()).unwrap();
        db.lock()
            .unwrap()
            .execute(
                "UPDATE workspace_layouts SET payload='{}' WHERE key='session-manifest'",
                [],
            )
            .unwrap();
        assert_eq!(db.read_session_bundle().unwrap().unwrap(), original);
        db.write_session_bundle(original.into()).unwrap();
        assert_eq!(db.read_session_bundle().unwrap().unwrap(), original);
    }

    #[test]
    fn workspace_roundtrip_is_durable_and_updates_revision() {
        let temp = tempfile::tempdir().unwrap();
        let path = temp.path().join("workspace.sqlite3");
        let db = Database::open(&path).unwrap();
        assert_eq!(db.read_workspace().unwrap(), None);
        db.write_workspace(r#"{"tabs":["Home"]}"#.into()).unwrap();
        db.write_workspace(r#"{"tabs":["Home","Volumes"]}"#.into())
            .unwrap();
        drop(db);
        let db = Database::open(&path).unwrap();
        assert_eq!(
            db.read_workspace().unwrap().as_deref(),
            Some(r#"{"tabs":["Home","Volumes"]}"#)
        );
    }
    #[test]
    fn upgrades_v1_with_backup_and_rolls_back_failed_migration() {
        for fail in [false, true] {
            let temp = tempfile::tempdir().unwrap();
            let path = temp.path().join("state.db");
            let c = Connection::open(&path).unwrap();
            c.execute_batch(&migrations()[0]).unwrap();
            c.execute_batch("CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY,checksum TEXT NOT NULL,applied_at INTEGER NOT NULL) STRICT; PRAGMA user_version=1;").unwrap();
            let checksum = Sha256::digest(migrations()[0].as_bytes())
                .iter()
                .map(|b| format!("{b:02x}"))
                .collect::<String>();
            c.execute("INSERT INTO schema_migrations VALUES(1,?1,0)", [checksum])
                .unwrap();
            if fail {
                c.execute_batch("CREATE INDEX ratings_path ON ratings(key);")
                    .unwrap();
            }
            drop(c);
            let result = Database::open(&path);
            assert_eq!(result.is_err(), fail);
            let c = Connection::open(&path).unwrap();
            assert_eq!(
                c.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))
                    .unwrap(),
                if fail { 1 } else { SCHEMA_VERSION }
            );
            if fail {
                assert_eq!(c.query_row("SELECT count(*) FROM sqlite_master WHERE name='application_settings_updated'",[],|r|r.get::<_,i64>(0)).unwrap(),0);
            }
            assert!(
                std::fs::read_dir(temp.path()).unwrap().any(|e| e
                    .unwrap()
                    .file_name()
                    .to_string_lossy()
                    .contains("pre-v1"))
            );
        }
    }
}
