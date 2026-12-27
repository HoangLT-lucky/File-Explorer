//! One disposable SQLite generation per scan. Never persist paths to the profile.
//! A listing supplies names only. The platform must re-inspect every candidate.
use explorer_application::{
    filesystem::{FsMetadata, ObjectId, Observation},
    platform::{NativePath, PlatformResult},
};
use rusqlite::{Connection, OptionalExtension, params};

pub struct UsageIndex(Connection);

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
        Ok(Self(db))
    }

    pub fn record(
        &mut self,
        path: &NativePath,
        first: Option<&FsMetadata>,
        entries: &[PlatformResult<Observation>],
        last: bool,
    ) -> rusqlite::Result<()> {
        let tx = self.0.transaction()?;
        let path = key(path);
        if let Some(meta) = first {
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
        }
        let parent: i64 = tx.query_row(
            "SELECT id FROM dirs WHERE path=? AND complete=0",
            [path],
            |r| r.get(0),
        )?;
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
        let parent: i64 = self.0.query_row(
            "SELECT id FROM dirs WHERE path=? AND object=? AND seconds=? AND nanos=? AND complete=1",
            params![key(path), identity(meta.object_id?), stamp.seconds, stamp.nanos],
            |r| r.get(0),
        ).optional().ok()??;
        let mut query = self
            .0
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
            let fields: (i64, Vec<u8>, Option<Vec<u8>>) =
                db.0.query_row(
                    "SELECT length(object),logical,allocated FROM entries",
                    [],
                    |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
                )
                .unwrap();
            assert_eq!(fields, (24, u64::MAX.to_be_bytes().to_vec(), None));
        }
    }
}
