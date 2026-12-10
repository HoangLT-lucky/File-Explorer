//! Reproducible isolated benchmark. Run with --release; stdout is machine-readable JSON.
use explorer_domain::storage::*;
use explorer_infrastructure::{cache::*, storage::Database};
use std::{
    sync::Arc,
    time::{Duration, Instant},
};
fn main() {
    let temp = tempfile::tempdir().unwrap();
    let db = Database::open(&temp.path().join("bench.db")).unwrap();
    let mut batch_times = vec![];
    let start = Instant::now();
    for batch in 0..20 {
        let records: Vec<_> = (0..500)
            .map(|i| Mutation::Put {
                collection: Collection::FileMetadata,
                record: Record {
                    key: format!("{:08}", batch * 500 + i),
                    payload_version: 1,
                    json: r#"{"size":4096,"observed":true}"#.into(),
                    path: None,
                    revision: 0,
                    updated_at: 0,
                },
                expected_revision: None,
            })
            .collect();
        let batch_start = Instant::now();
        db.apply(&records).unwrap();
        batch_times.push(batch_start.elapsed().as_micros() as u64);
    }
    let write_ms = start.elapsed().as_secs_f64() * 1000.;
    let start = Instant::now();
    for i in 0..10000 {
        assert!(
            db.get(Collection::FileMetadata, &format!("{i:08}"))
                .unwrap()
                .is_some()
        );
    }
    let read_ms = start.elapsed().as_secs_f64() * 1000.;
    let start = Instant::now();
    let mut after = String::new();
    let mut count = 0;
    loop {
        let page = db.list(Collection::FileMetadata, &after, 500).unwrap();
        if page.is_empty() {
            break;
        }
        count += page.len();
        after = page.last().unwrap().key.clone();
    }
    assert_eq!(count, 10000);
    let page_ms = start.elapsed().as_secs_f64() * 1000.;
    let limit = CacheLimit {
        entries: 1024,
        bytes: 8 * 1024 * 1024,
        ttl: Duration::from_secs(3600),
    };
    let mut cache = MemoryCache::new(limit);
    let start = Instant::now();
    for i in 0..100000u64 {
        let key = (i % 1000).to_le_bytes();
        if cache.get(&key, b"v1").is_none() {
            cache.put(key.to_vec(), b"v1".to_vec(), Arc::from(vec![0u8; 256]));
        }
    }
    let cache_ms = start.elapsed().as_secs_f64() * 1000.;
    let warm = cache.stats();
    let mut churn = MemoryCache::new(CacheLimit {
        entries: 100,
        ..limit
    });
    for i in 0..10000u64 {
        let key = (i % 1000).to_le_bytes();
        if churn.get(&key, b"v1").is_none() {
            churn.put(key.to_vec(), b"v1".to_vec(), Arc::from(vec![0u8; 256]));
        }
    }
    let disk_path = temp.path().join("thumbnails.db");
    let mut disk = DiskThumbnailCache::open(&disk_path, limit).unwrap();
    let start = Instant::now();
    for i in 0..100u64 {
        disk.put(&i.to_le_bytes(), b"v1", &[0; 4096]).unwrap();
    }
    let disk_write_ms = start.elapsed().as_secs_f64() * 1000.;
    drop(disk);
    let mut disk = DiskThumbnailCache::open(&disk_path, limit).unwrap();
    let start = Instant::now();
    for i in 0..1000u64 {
        assert!(disk.get(&(i % 100).to_le_bytes(), b"v1").unwrap().is_some());
    }
    let disk_read_ms = start.elapsed().as_secs_f64() * 1000.;
    batch_times.sort_unstable();
    println!(
        "{}",
        serde_json::json!({"platform":std::env::consts::OS,"arch":std::env::consts::ARCH,"records":10000,"batch_size":500,"write_ms":write_ms,"batch_p50_us":batch_times[10],"batch_p95_us":batch_times[18],"point_reads_ms":read_ms,"paged_reads_ms":page_ms,"memory_requests":100000,"memory_ms":cache_ms,"memory_hit_rate":warm.hit_rate(),"memory_accounted_bytes":warm.bytes,"churn_hit_rate":churn.stats().hit_rate(),"disk_writes":100,"disk_write_ms":disk_write_ms,"disk_reads":1000,"disk_read_ms":disk_read_ms,"disk_hit_rate":disk.stats().hit_rate()})
    );
}
