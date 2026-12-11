use explorer_application::{
    disk_usage::UsageScan,
    jobs::{JobKind, JobManager, JobSpec, JobState},
};
use std::{
    sync::Arc,
    time::{Duration, Instant},
};
#[test]
fn native_storage_aggregation_excludes_dependencies_and_preserves_logical_totals() {
    let root = std::env::current_dir()
        .unwrap()
        .join(format!(".explorer-usage-test-{}", std::process::id()));
    std::fs::create_dir_all(root.join("photos")).unwrap();
    std::fs::create_dir_all(root.join("node_modules")).unwrap();
    std::fs::write(root.join("notes.txt"), b"12345").unwrap();
    std::fs::write(root.join("photos/image.jpg"), b"1234567890").unwrap();
    std::fs::write(root.join("node_modules/ignored"), b"12345678901234567890").unwrap();
    let scan = UsageScan::new(
        Arc::new(explorer_platform::NativePlatform::default()),
        explorer_platform::from_path(&root),
    );
    let result = scan.result.clone();
    let manager = JobManager::new(Default::default()).unwrap();
    let id = manager
        .submit(JobSpec::new(JobKind::DiskUsage), scan)
        .unwrap();
    let deadline = Instant::now() + Duration::from_secs(5);
    while !manager.snapshot(id).unwrap().state.terminal() {
        assert!(Instant::now() < deadline);
        std::thread::sleep(Duration::from_millis(5));
    }
    assert_eq!(manager.snapshot(id).unwrap().state, JobState::Succeeded);
    let result = result.lock().unwrap();
    assert!(result.finished);
    assert!(!result.partial);
    assert_eq!(result.files, 2);
    assert_eq!(result.excluded, 1);
    assert_eq!(result.nodes[0].bytes, 15);
    assert_eq!(result.nodes.len(), 2);
    assert_eq!(result.nodes[1].bytes, 10);
    assert_eq!(result.catalog.len(), 2);
    assert_eq!(result.categories["Documents"], (5, 1));
    assert_eq!(result.categories["Images"], (10, 1));
    assert_eq!(result.observed_excluded_bytes, 0); // excluded tree is not traversed
    assert!(result.finished_at.is_some());
    manager.shutdown();
    std::fs::remove_dir_all(root).unwrap();
}
