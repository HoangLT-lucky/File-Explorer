//! Disposable observations. Keys include native path identity and producer/source generation.
//! This module deliberately exposes no filesystem mutation authorization.
use crate::storage::{configure, sql_error};
use explorer_domain::storage::{StorageError, StorageResult};
use rusqlite::{Connection, OptionalExtension, params};
use sha2::{Digest, Sha256};
use std::{
    collections::{BTreeMap, HashMap},
    path::Path,
    sync::Arc,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

#[derive(Clone, Copy, Debug)]
pub struct CacheLimit {
    pub entries: usize,
    pub bytes: usize,
    pub ttl: Duration,
}
impl Default for CacheLimit {
    fn default() -> Self {
        Self {
            entries: 4096,
            bytes: 32 * 1024 * 1024,
            ttl: Duration::from_secs(60),
        }
    }
}
#[derive(Clone, Copy, Debug, Default)]
pub struct CacheStats {
    pub hits: u64,
    pub misses: u64,
    pub evictions: u64,
    pub invalidations: u64,
    pub corruptions: u64,
    pub entries: usize,
    pub bytes: usize,
}
impl CacheStats {
    pub fn hit_rate(&self) -> f64 {
        let requests = self.hits + self.misses;
        if requests == 0 {
            0.0
        } else {
            self.hits as f64 / requests as f64
        }
    }
}
struct Entry {
    value: Arc<[u8]>,
    fingerprint: Vec<u8>,
    expires: Instant,
    access: u64,
    cost: usize,
}
/// Byte and entry bounded LRU. Payloads use Arc to avoid copying thumbnail buffers on hits.
pub struct MemoryCache {
    entries: HashMap<Vec<u8>, Entry>,
    order: BTreeMap<u64, Vec<u8>>,
    clock: u64,
    limit: CacheLimit,
    stats: CacheStats,
}
impl MemoryCache {
    pub fn new(limit: CacheLimit) -> Self {
        Self {
            entries: HashMap::new(),
            order: BTreeMap::new(),
            clock: 0,
            limit,
            stats: CacheStats::default(),
        }
    }
    pub fn stats(&self) -> CacheStats {
        self.stats
    }
    fn remove(&mut self, key: &[u8]) -> bool {
        if let Some(entry) = self.entries.remove(key) {
            self.order.remove(&entry.access);
            self.stats.bytes -= entry.cost;
            self.stats.entries -= 1;
            true
        } else {
            false
        }
    }
    pub fn invalidate(&mut self, key: &[u8]) {
        if self.remove(key) {
            self.stats.invalidations += 1;
        }
    }
    pub fn clear(&mut self) {
        self.stats.invalidations += self.entries.len() as u64;
        self.entries.clear();
        self.entries.shrink_to_fit();
        self.order.clear();
        self.stats.entries = 0;
        self.stats.bytes = 0;
    }
    pub fn cleanup(&mut self) {
        let now = Instant::now();
        let stale: Vec<_> = self
            .entries
            .iter()
            .filter(|(_, v)| v.expires <= now)
            .map(|(k, _)| k.clone())
            .collect();
        for key in stale {
            self.invalidate(&key);
        }
        self.enforce_limits();
    }
    fn enforce_limits(&mut self) {
        while self.stats.bytes > self.limit.bytes || self.stats.entries > self.limit.entries {
            if let Some((_, key)) = self.order.first_key_value() {
                let key = key.clone();
                self.remove(&key);
                self.stats.evictions += 1;
            } else {
                break;
            }
        }
    }
    pub fn set_limit(&mut self, limit: CacheLimit) {
        self.limit = limit;
        self.clear();
    }
    pub fn put(&mut self, key: Vec<u8>, fingerprint: Vec<u8>, value: Arc<[u8]>) {
        self.put_for(key, fingerprint, value, self.limit.ttl);
    }
    pub(crate) fn put_for(
        &mut self,
        key: Vec<u8>,
        fingerprint: Vec<u8>,
        value: Arc<[u8]>,
        ttl: Duration,
    ) {
        self.invalidate(&key);
        // Include both key copies and per-entry overhead in accounting.
        let cost = value
            .len()
            .saturating_add(key.len().saturating_mul(2))
            .saturating_add(fingerprint.len())
            .saturating_add(256);
        if cost > self.limit.bytes || self.limit.entries == 0 {
            return;
        }
        let Some(expires) = Instant::now().checked_add(ttl.min(self.limit.ttl)) else {
            return;
        };
        self.clock += 1;
        self.order.insert(self.clock, key.clone());
        self.entries.insert(
            key,
            Entry {
                value,
                fingerprint,
                expires,
                access: self.clock,
                cost,
            },
        );
        self.stats.bytes += cost;
        self.stats.entries += 1;
        self.enforce_limits();
    }
    pub fn get(&mut self, key: &[u8], fingerprint: &[u8]) -> Option<Arc<[u8]>> {
        if self
            .entries
            .get(key)
            .is_some_and(|v| v.expires > Instant::now() && v.fingerprint == fingerprint)
        {
            self.clock += 1;
            let entry = self.entries.get_mut(key)?;
            self.order.remove(&entry.access);
            entry.access = self.clock;
            self.order.insert(entry.access, key.to_vec());
            self.stats.hits += 1;
            Some(entry.value.clone())
        } else {
            self.invalidate(key);
            self.stats.misses += 1;
            None
        }
    }
}
fn now() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
        .min(i64::MAX as u64) as i64
}
/// Dedicated disposable SQLite BLOB disk cache; filenames never derive from untrusted paths.
/// Own this object on a blocking worker. A single owner per cache directory is required.
pub struct DiskThumbnailCache {
    connection: Connection,
    _ownership: Option<std::fs::File>,
    limit: CacheLimit,
    stats: CacheStats,
}
const MAX_PAYLOAD: usize = 4 * 1024 * 1024;
impl DiskThumbnailCache {
    pub fn open(path: &Path, limit: CacheLimit) -> StorageResult<Self> {
        let mut lock_path = path.as_os_str().to_os_string();
        lock_path.push(".lock");
        crate::storage::recovery::regular(Path::new(&lock_path))?;
        let ownership = std::fs::OpenOptions::new()
            .read(true)
            .write(true)
            .create(true)
            .truncate(false)
            .open(lock_path)
            .map_err(|_| StorageError::Unavailable)?;
        ownership.try_lock().map_err(|_| StorageError::Busy)?;
        match Self::open_inner(path, limit) {
            Ok(mut cache) => {
                cache._ownership = Some(ownership);
                Ok(cache)
            }
            Err(StorageError::Corrupt) => {
                // Preserve evidence; never apply this recovery policy to durable user databases.
                let suffix = SystemTime::now()
                    .duration_since(UNIX_EPOCH)
                    .unwrap_or_default()
                    .as_nanos();
                for extra in ["", "-wal", "-shm"] {
                    let mut original = path.as_os_str().to_os_string();
                    original.push(extra);
                    let mut quarantine = original.clone();
                    quarantine.push(format!(".corrupt-{suffix}"));
                    match std::fs::rename(&original, &quarantine) {
                        Ok(()) => (),
                        Err(e) if e.kind() == std::io::ErrorKind::NotFound => (),
                        Err(_) => return Err(StorageError::Unavailable),
                    }
                }
                let mut cache = Self::open_inner(path, limit)?;
                cache.stats.corruptions = 1;
                cache._ownership = Some(ownership);
                Ok(cache)
            }
            Err(e) => Err(e),
        }
    }
    fn open_inner(path: &Path, limit: CacheLimit) -> StorageResult<Self> {
        let connection = crate::storage::open_local(path)?;
        let version: i64 = connection
            .query_row("PRAGMA user_version", [], |r| r.get(0))
            .map_err(sql_error)?;
        if !(0..=1).contains(&version) {
            return Err(StorageError::Incompatible);
        }
        if version == 0 {
            connection
                .execute_batch("PRAGMA auto_vacuum=INCREMENTAL;")
                .map_err(sql_error)?;
        }
        configure(&connection)?;
        connection.execute_batch("CREATE TABLE IF NOT EXISTS thumbnails(key BLOB PRIMARY KEY NOT NULL, fingerprint BLOB NOT NULL, payload BLOB NOT NULL, digest BLOB NOT NULL, bytes INTEGER NOT NULL, expires INTEGER NOT NULL, access INTEGER NOT NULL) STRICT; CREATE INDEX IF NOT EXISTS thumbnail_lru ON thumbnails(access); PRAGMA user_version=1;").map_err(sql_error)?;
        let integrity: String = connection
            .query_row("PRAGMA quick_check", [], |r| r.get(0))
            .map_err(sql_error)?;
        if integrity != "ok" {
            return Err(StorageError::Corrupt);
        }
        let corruptions = connection.execute("DELETE FROM thumbnails WHERE length(key)>65536 OR length(fingerprint)>1024 OR length(payload)>?1 OR length(digest)<>32 OR bytes<>length(key)+length(fingerprint)+length(payload)+128 OR access<0 OR access>=9223372036854775806", [MAX_PAYLOAD as i64]).map_err(sql_error)? as u64;
        let mut cache = Self {
            connection,
            _ownership: None,
            limit,
            stats: CacheStats {
                corruptions,
                ..Default::default()
            },
        };
        cache.cleanup()?;
        Ok(cache)
    }
    pub fn stats(&self) -> CacheStats {
        self.stats
    }
    fn recount(&mut self) -> StorageResult<()> {
        let (entries, bytes): (i64, i64) = self
            .connection
            .query_row(
                "SELECT count(*),coalesce(sum(bytes),0) FROM thumbnails",
                [],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .map_err(sql_error)?;
        self.stats.entries = usize::try_from(entries).map_err(|_| StorageError::Corrupt)?;
        self.stats.bytes = usize::try_from(bytes).map_err(|_| StorageError::Corrupt)?;
        Ok(())
    }
    pub fn invalidate(&mut self, key: &[u8]) -> StorageResult<()> {
        let deleted = self
            .connection
            .prepare_cached("DELETE FROM thumbnails WHERE key=?1 RETURNING bytes")
            .map_err(sql_error)?
            .query_row([key], |row| row.get::<_, i64>(0))
            .optional()
            .map_err(sql_error)?;
        if let Some(bytes) = deleted {
            self.stats.entries -= 1;
            self.stats.bytes = self
                .stats
                .bytes
                .checked_sub(usize::try_from(bytes).map_err(|_| StorageError::Corrupt)?)
                .ok_or(StorageError::Corrupt)?;
            self.stats.invalidations += 1;
        }
        Ok(())
    }
    pub fn clear(&mut self) -> StorageResult<()> {
        self.stats.invalidations += self
            .connection
            .execute("DELETE FROM thumbnails", [])
            .map_err(sql_error)? as u64;
        self.cleanup()
    }
    pub fn set_limit(&mut self, limit: CacheLimit) -> StorageResult<()> {
        self.limit = limit;
        self.clear()
    }
    pub fn cleanup(&mut self) -> StorageResult<()> {
        self.stats.invalidations += self
            .connection
            .execute("DELETE FROM thumbnails WHERE expires<=?1", [now()])
            .map_err(sql_error)? as u64;
        self.recount()?;
        self.enforce_limits()?;
        self.connection
            .execute_batch("PRAGMA wal_checkpoint(TRUNCATE); PRAGMA incremental_vacuum;")
            .map_err(sql_error)?;
        Ok(())
    }
    fn enforce_limits(&mut self) -> StorageResult<()> {
        while self.stats.entries > self.limit.entries || self.stats.bytes > self.limit.bytes {
            let bytes = self.connection.prepare_cached(
                "DELETE FROM thumbnails WHERE key=(SELECT key FROM thumbnails ORDER BY access,key LIMIT 1) RETURNING bytes",
            ).map_err(sql_error)?.query_row([], |row| row.get::<_, i64>(0)).map_err(sql_error)?;
            self.stats.bytes = self
                .stats
                .bytes
                .checked_sub(usize::try_from(bytes).map_err(|_| StorageError::Corrupt)?)
                .ok_or(StorageError::Corrupt)?;
            self.stats.entries -= 1;
            self.stats.evictions += 1;
        }
        Ok(())
    }
    pub fn put(&mut self, key: &[u8], fingerprint: &[u8], value: &[u8]) -> StorageResult<()> {
        self.invalidate(key)?;
        let bytes = key
            .len()
            .saturating_add(fingerprint.len())
            .saturating_add(value.len())
            .saturating_add(128);
        if bytes > self.limit.bytes
            || value.len() > MAX_PAYLOAD
            || self.limit.entries == 0
            || key.len() > 65536
            || fingerprint.len() > 1024
        {
            return Ok(());
        }
        let digest = Sha256::digest(value).to_vec();
        self.connection.prepare_cached("INSERT INTO thumbnails VALUES (?1,?2,?3,?4,?5,?6,(SELECT coalesce(max(access),0)+1 FROM thumbnails))").map_err(sql_error)?.execute(params![key,fingerprint,value,digest,bytes as i64,now().saturating_add(self.limit.ttl.as_secs().min(i64::MAX as u64) as i64)]).map_err(sql_error)?;
        self.stats.bytes += bytes;
        self.stats.entries += 1;
        self.enforce_limits()
    }
    pub fn get(&mut self, key: &[u8], fingerprint: &[u8]) -> StorageResult<Option<Arc<[u8]>>> {
        // Reject oversized/corrupt lengths in SQL before allocating the payload.
        let row = self.connection.prepare_cached("SELECT fingerprint,payload,digest,expires FROM thumbnails WHERE key=?1 AND length(payload)<=?2 AND length(fingerprint)<=1024 AND length(digest)=32").map_err(sql_error)?.query_row(params![key,self.limit.bytes.min(MAX_PAYLOAD) as i64],|r|Ok((r.get::<_,Vec<u8>>(0)?,r.get::<_,Vec<u8>>(1)?,r.get::<_,Vec<u8>>(2)?,r.get::<_,i64>(3)?))).optional().map_err(sql_error)?;
        if let Some((stored, value, digest, expires)) = row {
            if Sha256::digest(&value).as_slice() != digest {
                self.stats.corruptions += 1;
            } else if stored == fingerprint && expires > now() {
                self.connection.execute("UPDATE thumbnails SET access=(SELECT coalesce(max(access),0)+1 FROM thumbnails) WHERE key=?1",[key]).map_err(sql_error)?;
                self.stats.hits += 1;
                return Ok(Some(value.into()));
            }
        }
        self.invalidate(key)?;
        self.stats.misses += 1;
        Ok(None)
    }
}
#[derive(Clone, Copy, Debug, Default)]
pub struct CacheConfig {
    pub metadata: CacheLimit,
    pub thumbnails: CacheLimit,
    pub directories: CacheLimit,
    pub disk: CacheLimit,
}
/// Shared facade: memory thumbnails promote disk hits; all tiers share invalidation keys.
pub struct CacheManager {
    pub metadata: MemoryCache,
    pub thumbnails: MemoryCache,
    pub directories: MemoryCache,
    pub disk: DiskThumbnailCache,
}
impl CacheManager {
    pub fn open(path: &Path, config: CacheConfig) -> StorageResult<Self> {
        Ok(Self {
            metadata: MemoryCache::new(config.metadata),
            thumbnails: MemoryCache::new(config.thumbnails),
            directories: MemoryCache::new(config.directories),
            disk: DiskThumbnailCache::open(path, config.disk)?,
        })
    }
    pub fn thumbnail(
        &mut self,
        key: &[u8],
        fingerprint: &[u8],
    ) -> StorageResult<Option<Arc<[u8]>>> {
        if let Some(value) = self.thumbnails.get(key, fingerprint) {
            return Ok(Some(value));
        }
        let value = self.disk.get(key, fingerprint)?;
        if let Some(value) = &value {
            self.thumbnails
                .put(key.to_vec(), fingerprint.to_vec(), value.clone());
        }
        Ok(value)
    }
    pub fn put_thumbnail(
        &mut self,
        key: &[u8],
        fingerprint: &[u8],
        value: Arc<[u8]>,
    ) -> StorageResult<()> {
        self.disk.put(key, fingerprint, &value)?;
        self.thumbnails
            .put(key.to_vec(), fingerprint.to_vec(), value);
        Ok(())
    }
    /// Watch events must invalidate the file key AND parent directory key; overflow clears all tiers.
    pub fn invalidate(&mut self, key: &[u8]) -> StorageResult<()> {
        self.metadata.invalidate(key);
        self.thumbnails.invalidate(key);
        self.directories.invalidate(key);
        self.disk.invalidate(key)
    }
    pub fn clear(&mut self) -> StorageResult<()> {
        self.metadata.clear();
        self.thumbnails.clear();
        self.directories.clear();
        self.disk.clear()
    }
    pub fn cleanup(&mut self) -> StorageResult<()> {
        self.metadata.cleanup();
        self.thumbnails.cleanup();
        self.directories.cleanup();
        self.disk.cleanup()
    }
}
