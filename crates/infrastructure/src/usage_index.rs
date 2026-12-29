//! One disposable SQLite generation per scan. Never persist paths to the profile.
//! A listing supplies names only. The platform must re-inspect every candidate.
use explorer_application::{
    filesystem::{FsMetadata, ObjectId, Observation},
    platform::{NativePath, PlatformResult},
};
use rusqlite::{Connection, OptionalExtension, params};

pub struct UsageIndex {
    db: Connection,
    sealed: bool,
}

fn key(path: &NativePath) -> Vec<u8> {
    match path {
        NativePath::Unix(bytes) => bytes.clone(),
        NativePath::Windows(units) => units.iter().flat_map(|u| u.to_le_bytes()).collect(),
    }
}

fn identity(id: ObjectId) -> Vec<u8> {
    [id.volume.to_be_bytes().as_slice(), &id.file.to_be_bytes()].concat()
}

impl UsageIndex {
    pub fn new() -> rusqlite::Result<Self> {
        let db = Connection::open_in_memory()?;
        db.execute_batch("PRAGMA page_size=4096;
            PRAGMA max_page_count=4096;
            PRAGMA temp_store=MEMORY;
            CREATE TABLE dirs(id INTEGER PRIMARY KEY, path BLOB UNIQUE, object BLOB,
                seconds INTEGER, nanos INTEGER, complete INTEGER DEFAULT 0);
            CREATE TABLE entries(parent INTEGER, name BLOB, object BLOB, logical BLOB, allocated BLOB);
            CREATE INDEX children ON entries(parent);")?;
        Ok(Self { db, sealed: false })
    }

    pub fn record(
        &mut self,
        path: &NativePath,
        first: Option<&FsMetadata>,
        entries: &[PlatformResult<Observation>],
        last: bool,
    ) -> rusqlite::Result<()> {
        if self.sealed {
            return Ok(());
        }
        match self.write_batch(path, first, entries, last) {
            Err(e)
                if e.sqlite_error_code() == Some(rusqlite::ErrorCode::DiskFull)
                    && self.db.is_autocommit() =>
            {
                // SQLite rolled back this transaction. Preserve committed, complete
                // directories only. Later batches must never complete a partial listing.
                self.sealed = true;
                Ok(())
            }
            result => result,
        }
    }

    fn write_batch(
        &mut self,
        path: &NativePath,
        first: Option<&FsMetadata>,
        entries: &[PlatformResult<Observation>],
        last: bool,
    ) -> rusqlite::Result<()> {
        let tx = self.db.transaction()?;
        let path = key(path);
        let parent: i64 = if let Some(meta) = first {
            let stamp = meta.modified;
            tx.execute(
                "INSERT INTO dirs(path, object, seconds, nanos) VALUES(?,?,?,?)",
                params![
                    path,
                    meta.object_id.map(identity),
                    stamp.map(|t| t.seconds),
                    stamp.map(|t| t.nanos)
                ],
            )?;
            tx.last_insert_rowid()
        } else {
            tx.prepare_cached("SELECT id FROM dirs WHERE path=? AND complete=0")?
                .query_row([path], |r| r.get(0))?
        };
        {
            let mut add = tx.prepare_cached("INSERT INTO entries VALUES(?,?,?,?,?)")?;
            for item in entries {
                let item = item.as_ref().map_err(|_| rusqlite::Error::InvalidQuery)?;
                let meta = item.metadata.as_ref().ok();
                add.execute(params![
                    parent,
                    key(&item.name),
                    meta.and_then(|m| m.object_id).map(identity),
                    meta.and_then(|m| m.logical_size).map(u64::to_be_bytes),
                    meta.and_then(|m| m.allocated_size).map(u64::to_be_bytes)
                ])?;
            }
        }
        if last {
            tx.execute("UPDATE dirs SET complete=1 WHERE id=?", [parent])?;
        }
        tx.commit()
    }

    pub fn names(
        &self,
        path: &NativePath,
        meta: &FsMetadata,
        cancel: &dyn Fn() -> bool,
    ) -> Option<Vec<NativePath>> {
        let stamp = meta.modified?;
        let parent: i64 = self.db.query_row(
            "SELECT id FROM dirs WHERE path=? AND object=? AND seconds=? AND nanos=? AND complete=1",
            params![key(path), identity(meta.object_id?), stamp.seconds, stamp.nanos],
            |r| r.get(0),
        ).optional().ok()??;
        let mut query = self
            .db
            .prepare_cached("SELECT name FROM entries WHERE parent=? ORDER BY rowid")
            .ok()?;
        let mut rows = query.query([parent]).ok()?;
        let mut names = Vec::new();
        while let Some(row) = rows.next().ok()? {
            if cancel() || names.len() >= 100_000 {
                return None;
            }
            let raw: Vec<u8> = row.get(0).ok()?;
            let name = match path {
                NativePath::Unix(_) => NativePath::Unix(raw),
                NativePath::Windows(_) if raw.len().is_multiple_of(2) => NativePath::Windows(
                    raw.as_chunks::<2>()
                        .0
                        .iter()
                        .copied()
                        .map(u16::from_le_bytes)
                        .collect(),
                ),
                _ => return None,
            };
            names.push(name);
        }
        Some(names)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use explorer_application::{
        filesystem::FileKind,
        platform::{FilePermissions, Knowledge},
    };
    fn meta(kind: FileKind) -> FsMetadata {
        FsMetadata {
            kind,
            logical_size: Some(10),
            allocated_size: None,
            link_count: None,
            clone_id: None,
            private_size: None,
            created: None,
            modified: Some(explorer_application::filesystem::Timestamp {
                seconds: 1,
                nanos: 0,
            }),
            accessed: None,
            syncing: false,
            cloud_status: None,
            cloud_placeholder: Knowledge::No,
            permissions: FilePermissions {
                read_only: false,
                unix_mode: None,
                acl_present: Knowledge::Unknown,
            },
            hidden: false,
            package: Knowledge::No,
            application_bundle: Knowledge::No,
            object_id: Some(ObjectId {
                volume: u64::MAX,
                file: u128::MAX,
            }),
            volume_id: Some(1),
        }
    }
    #[test]
    fn full_index_retains_completed_listings_and_never_publishes_a_prefix() {
        let mut index = UsageIndex::new().unwrap();
        let dir = meta(FileKind::Directory);
        let first = NativePath::Unix(b"/finished".to_vec());
        let other = NativePath::Unix(b"/incomplete".to_vec());
        let entry = Ok(Observation {
            name: NativePath::Unix(b"file".to_vec()),
            metadata: Ok(meta(FileKind::File)),
        });
        index
            .record(&first, Some(&dir), std::slice::from_ref(&entry), true)
            .unwrap();
        index
            .record(&other, Some(&dir), std::slice::from_ref(&entry), false)
            .unwrap();
        index.db.execute_batch("PRAGMA max_page_count=8").unwrap();
        index
            .record(&other, None, &vec![entry; 512], false)
            .unwrap();
        assert!(index.sealed);
        index.record(&other, None, &[], true).unwrap();
        assert!(index.names(&other, &dir, &|| false).is_none());
        assert_eq!(index.names(&first, &dir, &|| false).unwrap().len(), 1);
        assert!(index.names(&first, &dir, &|| true).is_none());
        let mut replaced = dir;
        replaced.object_id = None;
        assert!(index.names(&first, &replaced, &|| false).is_none());
    }
    #[test]
    fn incomplete_batches_are_private_and_native_names_are_lossless() {
        for (root, leaf) in [
            (NativePath::Unix(vec![47]), NativePath::Unix(vec![255])),
            (
                NativePath::Windows(vec![67, 58, 92]),
                NativePath::Windows(vec![0xd800]),
            ),
        ] {
            let mut db = UsageIndex::new().unwrap();
            let mut dir = meta(FileKind::Directory);
            let mut file = meta(FileKind::File);
            file.logical_size = Some(u64::MAX);
            let entry = Ok(Observation {
                name: leaf.clone(),
                metadata: Ok(file),
            });
            db.record(&root, Some(&dir), &[entry], false).unwrap();
            assert!(db.names(&root, &dir, &|| false).is_none());
            db.record(&root, None, &[], true).unwrap();
            assert_eq!(db.names(&root, &dir, &|| false), Some(vec![leaf]));
            dir.modified.as_mut().unwrap().nanos += 1;
            assert!(db.names(&root, &dir, &|| false).is_none());
            let fields: (i64, Vec<u8>, Option<Vec<u8>>) = db
                .db
                .query_row(
                    "SELECT length(object),logical,allocated FROM entries",
                    [],
                    |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
                )
                .unwrap();
            assert_eq!(fields, (24, u64::MAX.to_be_bytes().to_vec(), None));
        }
    }
}
