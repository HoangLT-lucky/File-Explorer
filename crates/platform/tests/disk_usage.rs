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

#[test]
fn whole_tree_handles_sparse_files_links_and_custom_exclusions() {
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path();
    std::fs::create_dir(root.join("target")).unwrap();
    let file = root.join("target/photo.jpg");
    std::fs::File::create_new(&file)
        .unwrap()
        .set_len(16 * 1024 * 1024)
        .unwrap();
    std::fs::hard_link(&file, root.join("alias.jpg")).unwrap();
    std::fs::write(root.join("omit"), b"ignored").unwrap();
    #[cfg(unix)]
    std::os::unix::fs::symlink(root, root.join("loop")).unwrap();
    let scan = UsageScan::with_options(
        Arc::new(explorer_platform::NativePlatform::default()),
        explorer_platform::from_path(root),
        explorer_application::disk_usage::UsageOptions {
            conservative: false,
            exclusions: vec!["omit".into()],
        },
    );
    let shared = scan.result.clone();
    let manager = JobManager::new(Default::default()).unwrap();
    let id = manager
        .submit(JobSpec::new(JobKind::DiskUsage), scan)
        .unwrap();
    let deadline = Instant::now() + Duration::from_secs(10);
    while !manager.snapshot(id).unwrap().state.terminal() {
        assert!(Instant::now() < deadline);
        std::thread::sleep(Duration::from_millis(2));
    }
    manager.shutdown();
    let r = shared.lock().unwrap();
    assert!(r.finished && !r.partial, "{:?}", r.issues);
    assert_eq!((r.files, r.hard_links, r.nodes[0].directories), (1, 1, 1));
    assert_eq!(r.nodes[0].bytes, 16 * 1024 * 1024);
    assert_eq!(r.excluded, if cfg!(unix) { 2 } else { 1 });
    assert_eq!(r.nodes[0].unknown_allocation, 0);
    #[cfg(target_os = "macos")]
    assert!(r.nodes[0].allocated < r.nodes[0].bytes);
    assert_eq!(std::fs::metadata(file).unwrap().len(), 16 * 1024 * 1024);
}

#[cfg(target_os = "macos")]
#[test]
fn apfs_native_clone_allocation() {
    use explorer_application::filesystem::FilesystemProvider;
    let temp = tempfile::tempdir().unwrap();
    let a = temp.path().join("original");
    let b = temp.path().join("clone");
    std::fs::write(&a, vec![1; 65536]).unwrap();
    std::fs::copy(&a, &b).unwrap();
    let provider = explorer_platform::NativePlatform::default();
    let facts: Vec<_> = provider
        .usage_directory(&explorer_platform::from_path(temp.path()))
        .unwrap()
        .map(|v| v.unwrap().metadata.unwrap())
        .collect();
    assert_eq!(facts.len(), 2);
    assert_ne!(facts[0].object_id, facts[1].object_id);
    eprintln!(
        "clone facts {:?}",
        facts
            .iter()
            .map(|f| (f.clone_id, f.private_size, f.allocated_size))
            .collect::<Vec<_>>()
    );
    if facts[0].clone_id.is_some() {
        assert_eq!(facts[0].clone_id, facts[1].clone_id);
    }
}
