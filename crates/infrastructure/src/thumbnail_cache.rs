//! Typed keys for the existing disposable thumbnail cache.
//! Source identities and versions must be obtained from an authorized, freshly
//! revalidated file handle by the thumbnail broker.
use crate::cache::CacheManager;
use explorer_domain::storage::StorageResult;
use sha2::{Digest, Sha256};
use std::sync::Arc;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ThumbnailSize {
    Small,
    Medium,
    Large,
}
impl ThumbnailSize {
    pub const fn pixels(self) -> u16 {
        match self {
            Self::Small => 128,
            Self::Medium => 256,
            Self::Large => 512,
        }
    }
}

/// Domain-separated and length-prefixed: native path bytes are never converted
/// to UTF-8, and concatenated variable-length fields cannot alias each other.
fn digest_fields(domain: &[u8], fields: &[&[u8]]) -> [u8; 32] {
    let mut digest = Sha256::new();
    digest.update(domain);
    for field in fields {
        digest.update((field.len() as u64).to_be_bytes());
        digest.update(field);
    }
    digest.finalize().into()
}

pub struct ThumbnailCacheKey {
    key: [u8; 32],
    fingerprint: [u8; 32],
}
impl ThumbnailCacheKey {
    /// `source` must be a platform-qualified native identity. `version` must
    /// change when source content changes. Weak versions require a short TTL.
    pub fn new(source: &[u8], version: &[u8], size: ThumbnailSize, policy: &[u8]) -> Self {
        Self {
            key: digest_fields(
                b"thumbnail-key-v1",
                &[source, &size.pixels().to_be_bytes(), policy],
            ),
            fingerprint: digest_fields(b"thumbnail-source-v1", &[version]),
        }
    }
    pub fn get(&self, cache: &mut CacheManager) -> StorageResult<Option<Arc<[u8]>>> {
        cache.thumbnail(&self.key, &self.fingerprint)
    }
    pub fn put(&self, cache: &mut CacheManager, bytes: Arc<[u8]>) -> StorageResult<()> {
        cache.put_thumbnail(&self.key, &self.fingerprint, bytes)
    }
    pub fn mark_negative(&self, cache: &mut CacheManager) {
        cache.thumbnails.put_for(
            self.key.to_vec(),
            self.fingerprint.to_vec(),
            Arc::from([]),
            std::time::Duration::from_secs(30),
        );
    }
    pub fn invalidate(&self, cache: &mut CacheManager) -> StorageResult<()> {
        cache.invalidate(&self.key)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::cache::{CacheConfig, CacheLimit};
    use std::time::Duration;

    #[test]
    fn versions_sizes_and_policy_are_isolated_across_cache_tiers() {
        let dir = tempfile::tempdir().unwrap();
        let limit = CacheLimit {
            entries: 20,
            bytes: 65536,
            ttl: Duration::from_secs(60),
        };
        let config = CacheConfig {
            metadata: limit,
            thumbnails: limit,
            directories: limit,
            disk: limit,
        };
        let path = dir.path().join("cache.db");
        let a = ThumbnailCacheKey::new(
            b"unix:\xff",
            b"version-1",
            ThumbnailSize::Small,
            b"decoder-1",
        );
        let changed = ThumbnailCacheKey::new(
            b"unix:\xff",
            b"version-2",
            ThumbnailSize::Small,
            b"decoder-1",
        );
        let larger = ThumbnailCacheKey::new(
            b"unix:\xff",
            b"version-1",
            ThumbnailSize::Large,
            b"decoder-1",
        );
        let other = ThumbnailCacheKey::new(
            b"unix:\xff",
            b"version-1",
            ThumbnailSize::Small,
            b"decoder-2",
        );
        {
            let mut cache = CacheManager::open(&path, config).unwrap();
            a.put(&mut cache, Arc::from(&b"preview"[..])).unwrap();
            assert!(larger.get(&mut cache).unwrap().is_none());
            assert!(other.get(&mut cache).unwrap().is_none());
        }
        {
            let mut cache = CacheManager::open(&path, config).unwrap();
            assert_eq!(&*a.get(&mut cache).unwrap().unwrap(), b"preview");
            assert!(changed.get(&mut cache).unwrap().is_none());
            assert!(a.get(&mut cache).unwrap().is_none());
        }
    }
    #[test]
    fn negative_results_are_versioned_and_never_persisted() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("cache.db");
        let key = ThumbnailCacheKey::new(b"file", b"old", ThumbnailSize::Small, b"decoder");
        let changed = ThumbnailCacheKey::new(b"file", b"new", ThumbnailSize::Small, b"decoder");
        {
            let mut cache = CacheManager::open(&path, CacheConfig::default()).unwrap();
            key.mark_negative(&mut cache);
            assert!(key.get(&mut cache).unwrap().unwrap().is_empty());
            assert!(changed.get(&mut cache).unwrap().is_none());
            key.mark_negative(&mut cache);
            assert_eq!(cache.disk.stats().entries, 0);
        }
        let mut cache = CacheManager::open(&path, CacheConfig::default()).unwrap();
        assert!(key.get(&mut cache).unwrap().is_none());
    }
    #[test]
    fn length_prefix_prevents_ambiguous_inputs() {
        assert_ne!(
            digest_fields(b"x", &[b"ab", b"c"]),
            digest_fields(b"x", &[b"a", b"bc"])
        );
    }
}
