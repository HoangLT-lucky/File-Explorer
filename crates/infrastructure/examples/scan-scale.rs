//! Stream a generated tree through the production scheduler, analyzer and SQLite observer.
//! Measures metadata processing, not device throughput or content hashing.
use explorer_application::{
    disk_usage::{UsageFilter, UsageScan, now},
    filesystem::{
        DirectoryStream, FileKind, FilesystemProvider, FsMetadata, ObjectId, Observation,
    },
    jobs::{JobContext, JobKind, JobManager, JobSpec, JobState, Step},
    platform::{FilePermissions, Knowledge, NativePath, PlatformResult},
};
use explorer_infrastructure::usage_index::UsageIndex;
use std::{
    sync::{
        Arc,
        atomic::{AtomicBool, Ordering},
    },
    time::{Duration, Instant},
};

const PER_DIR: usize = 1000;
struct Tree(usize);
fn metadata(folder: bool, id: usize) -> FsMetadata {
    FsMetadata {
        kind: if folder {
            FileKind::Directory
        } else {
            FileKind::File
        },
        logical_size: Some(4096),
        allocated_size: Some(4096),
        link_count: Some(1),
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
            volume: 1,
            file: id as u128,
        }),
        volume_id: Some(1),
    }
}
fn directory(path: &NativePath) -> usize {
    let NativePath::Unix(bytes) = path else {
        unreachable!()
    };
    std::str::from_utf8(bytes)
        .unwrap()
        .trim_start_matches('/')
        .parse()
        .unwrap_or(0)
}
impl FilesystemProvider for Tree {
    fn inspect(&self, path: &NativePath) -> PlatformResult<FsMetadata> {
        Ok(metadata(true, directory(path)))
    }
    fn read_directory(&self, path: &NativePath) -> PlatformResult<DirectoryStream> {
        let parent = directory(path);
        let dirs = self.0 / PER_DIR;
        let count = if parent == 0 { dirs } else { PER_DIR };
        Ok(Box::new((1..=count).map(move |i| {
            let (name, id) = if parent == 0 {
                (i.to_string(), i)
            } else {
                (format!("sample-{i}.jpg"), dirs + (parent - 1) * PER_DIR + i)
            };
            Ok(Observation {
                name: NativePath::Unix(name.into_bytes()),
                metadata: Ok(metadata(parent == 0, id)),
            })
        })))
    }
}
fn main() {
    let files: usize = std::env::args()
        .nth(1)
        .expect("file count")
        .parse()
        .unwrap();
    assert!((1_000_000..=10_000_000).contains(&files) && files.is_multiple_of(PER_DIR));
    let manager = JobManager::new(Default::default()).unwrap();
    let mut scan = UsageScan::new(Arc::new(Tree(files)), NativePath::Unix(b"/".to_vec()));
    let result = scan.result.clone();
    let mut index = Some(UsageIndex::new().unwrap());
    let reused = Arc::new(AtomicBool::new(false));
    let cached = reused.clone();
    let start = Instant::now();
    let id = manager
        .submit(JobSpec::new(JobKind::DiskUsage), move |ctx: &JobContext| {
            let step = scan.step_observed(ctx, |path, first, entries, last| {
                if let Some(db) = index.as_mut()
                    && db.record(path, first, entries, last).is_err()
                {
                    index = None
                }
            })?;
            if matches!(step, Step::Complete)
                && let Some(db) = index.as_ref()
            {
                let names = db.names(
                    &NativePath::Unix(b"/1".to_vec()),
                    &metadata(true, 1),
                    &|| false,
                );
                cached.store(names.is_some_and(|n| n.len() == PER_DIR), Ordering::Relaxed);
            }
            Ok(step)
        })
        .unwrap();
    while !manager.snapshot(id).unwrap().state.terminal() {
        assert!(start.elapsed() < Duration::from_secs(300));
        std::thread::sleep(Duration::from_millis(2));
    }
    assert_eq!(manager.snapshot(id).unwrap().state, JobState::Succeeded);
    let elapsed = start.elapsed();
    let r = result.lock().unwrap();
    assert!(r.finished && !r.partial && r.catalog_partial);
    assert_eq!(r.files, files as u64);
    assert_eq!(r.nodes[0].bytes, files as u64 * 4096);
    assert_eq!(r.categories["Images"].1, r.files);
    assert_eq!(r.catalog.len(), 50_000);
    let page = Instant::now();
    let (indices, total) = r.file_page(UsageFilter::Large, 180, now(), Default::default(), 0..128);
    assert_eq!((indices.len(), total), (128, 50_000));
    assert!(reused.load(Ordering::Relaxed));
    println!(
        "files={files} scan_ms={} files_per_second={:.0} catalog_bytes={} listing_reused={} ranking_us={}",
        elapsed.as_millis(),
        files as f64 / elapsed.as_secs_f64(),
        r.catalog_bytes,
        reused.load(Ordering::Relaxed),
        page.elapsed().as_micros()
    );
    drop(r);
    manager.shutdown();
}
