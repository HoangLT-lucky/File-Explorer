//! The profile lock spans crash detection, SQLite use and final checkpoint.
//! No journal path or renderer input participates in choosing a database.
use super::*;
use std::{
    fs::{self, File},
    io::{self, Write},
    path::PathBuf,
};
use tempfile::NamedTempFile;

#[derive(Debug, Default, Clone, Copy, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RecoveryReport {
    pub unclean: bool,
    pub restored_backup: bool,
    pub cache_repairs: u64,
    pub interrupted: Option<i64>,
}

pub(super) struct Profile {
    _ownership: File,
    marker: PathBuf,
    backup: PathBuf,
}

fn unavailable<T>(_: T) -> StorageError {
    StorageError::Unavailable
}

pub(crate) fn regular(path: &Path) -> StorageResult<Option<u64>> {
    match fs::symlink_metadata(path) {
        Ok(m) if m.is_file() => Ok(Some(m.len())),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
        _ => Err(StorageError::Unavailable),
    }
}

pub(super) fn check_files(path: &Path) -> StorageResult<()> {
    for suffix in ["", "-wal", "-shm", "-journal"] {
        let mut name = path.as_os_str().to_owned();
        name.push(suffix);
        regular(Path::new(&name))?;
    }
    Ok(())
}

// Make the snapshot self-contained before publishing just its main file.
fn snapshot(db: &Database, dir: &Path) -> StorageResult<NamedTempFile> {
    let tmp = NamedTempFile::new_in(dir).map_err(unavailable)?;
    db.lock()?
        .backup("main", tmp.path(), rusqlite::backup::NO_PROGRESS)
        .map_err(sql_error)?;
    let copy = super::open_local(tmp.path())?;
    let mode: String = copy
        .query_row("PRAGMA journal_mode=DELETE", [], |r| r.get(0))
        .map_err(sql_error)?;
    if mode != "delete" {
        return Err(StorageError::Busy);
    }
    check(&copy)?;
    drop(copy);
    tmp.as_file().sync_all().map_err(unavailable)?;
    Ok(tmp)
}

impl Profile {
    pub(super) fn begin(dir: &Path) -> StorageResult<(Self, Database, RecoveryReport)> {
        if !fs::symlink_metadata(dir).map_err(unavailable)?.is_dir() {
            return Err(StorageError::Unavailable);
        }
        let lock = dir.join("profile.lock");
        regular(&lock)?;
        let marker = File::options()
            .create(true)
            .truncate(false)
            .read(true)
            .write(true)
            .open(lock)
            .map_err(unavailable)?;
        marker.try_lock().map_err(|_| StorageError::Busy)?;
        let ownership = marker;
        let marker = dir.join("unclean");
        let unclean = regular(&marker)?.is_some();
        if !unclean {
            File::create_new(&marker)
                .map_err(unavailable)?
                .sync_all()
                .map_err(unavailable)?;
        }
        let mut report = RecoveryReport {
            unclean,
            ..Default::default()
        };
        let backup = dir.join("last-good.sqlite3");
        let pointer = dir.join("state.current");
        let generation = match regular(&pointer)? {
            None => 0,
            Some(4) => u32::from_le_bytes(
                fs::read(&pointer)
                    .map_err(unavailable)?
                    .try_into()
                    .map_err(|_| StorageError::Corrupt)?,
            ),
            _ => return Err(StorageError::Corrupt),
        };
        let path = if generation == 0 {
            dir.join("state.sqlite3")
        } else {
            dir.join(format!("state-{generation}.sqlite3"))
        };
        let opened = match regular(&path)? {
            Some(0) => Err(StorageError::Corrupt),
            None if generation != 0 || regular(&backup)?.is_some() => {
                Err(StorageError::Unavailable)
            }
            _ => Database::open(&path),
        };
        let database = match opened {
            Err(StorageError::Corrupt) => {
                // Never rename a live SQLite family, overwrite evidence, downgrade
                // a future schema or turn a failed restore into an empty profile.
                check_files(&backup)?;
                if regular(&backup)?.unwrap_or(0) == 0 {
                    return Err(StorageError::Corrupt);
                }
                let source = Connection::open_with_flags(
                    &backup,
                    rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY,
                )
                .map_err(sql_error)?;
                check(&source)?;
                let version: i64 = source
                    .query_row("PRAGMA user_version", [], |r| r.get(0))
                    .map_err(sql_error)?;
                // Restore a pre-upgrade snapshot through Database::open on the new copy.
                if !(2..=SCHEMA_VERSION).contains(&version) {
                    return Err(StorageError::Incompatible);
                }
                let copy = snapshot(
                    &Database {
                        connection: Mutex::new(source),
                    },
                    dir,
                )?;
                // An earlier crash may have left an unpublished generation.
                let mut next = generation;
                let dest = loop {
                    next = next.checked_add(1).ok_or(StorageError::Corrupt)?;
                    let dest = dir.join(format!("state-{next}.sqlite3"));
                    if regular(&dest)?.is_none() {
                        check_files(&dest)?;
                        copy.persist_noclobber(&dest).map_err(unavailable)?;
                        break dest;
                    }
                    if next - generation >= 32 {
                        return Err(StorageError::Unavailable);
                    }
                };
                let restored = Database::open(&dest)?;
                let mut tmp = NamedTempFile::new_in(dir).map_err(unavailable)?;
                tmp.write_all(&next.to_le_bytes()).map_err(unavailable)?;
                tmp.as_file().sync_all().map_err(unavailable)?;
                tmp.persist(pointer).map_err(unavailable)?;
                report.restored_backup = true;
                restored
            }
            other => other?,
        };
        report.interrupted = crate::journal::OperationJournal::open(dir)
            .and_then(|j| j.interrupted())
            .ok();
        Ok((
            Self {
                _ownership: ownership,
                marker,
                backup,
            },
            database,
            report,
        ))
    }

    pub(super) fn finish(&self, db: &Database) -> StorageResult<()> {
        db.checkpoint()?;
        db.integrity_check()?;
        check_files(&self.backup)?;
        snapshot(db, self.backup.parent().ok_or(StorageError::Unavailable)?)?
            .persist(&self.backup)
            .map_err(unavailable)?;
        fs::remove_file(&self.marker).map_err(unavailable)
    }
}
