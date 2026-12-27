use explorer_platform::monitoring::{Change, Watch};
use std::{
    fs, thread,
    time::{Duration, Instant},
};

fn batch(watch: &mut Watch) -> Vec<Change> {
    let start = Instant::now();
    loop {
        let events = watch.poll();
        if !events.is_empty() {
            return events;
        }
        assert!(start.elapsed() < Duration::from_secs(5), "no native change");
        thread::sleep(Duration::from_millis(25));
    }
}
#[test]
fn external_bursts_renames_and_removals() {
    let dir = tempfile::tempdir().unwrap();
    let root = dir.path();
    let mut watch = Watch::new(root.into());
    let start = Instant::now();
    for i in 0..100 {
        fs::write(root.join(format!("a{i}")), b"a").unwrap();
    }
    fs::create_dir(root.join("sub")).unwrap();
    let created = batch(&mut watch);
    eprintln!(
        "100 writes + mkdir through first batch: {:?}",
        start.elapsed()
    );
    assert_eq!(created.len(), 101);
    assert!(created.contains(&Change::Created("sub".into(), true)));
    assert!(created.contains(&Change::Created("a0".into(), false)));
    for i in 0..100 {
        fs::rename(root.join(format!("a{i}")), root.join(format!("b{i}"))).unwrap();
    }
    let moved = batch(&mut watch);
    assert_eq!(moved.len(), 100);
    for i in 0..100 {
        assert!(moved.contains(&Change::Renamed(
            format!("a{i}").into(),
            format!("b{i}").into()
        )));
    }
    fs::write(root.join("b0"), b"changed").unwrap();
    fs::write(root.join("b0"), b"changed again").unwrap();
    assert_eq!(batch(&mut watch), vec![Change::Modified("b0".into())]);
    fs::remove_dir(root.join("sub")).unwrap();
    for i in 0..100 {
        fs::remove_file(root.join(format!("b{i}"))).unwrap();
    }
    let deleted = batch(&mut watch);
    assert_eq!(deleted.len(), 101);
    assert!(deleted.contains(&Change::Removed("sub".into(), true)));
    assert!(deleted.contains(&Change::Removed("b0".into(), false)));
    assert!(watch.reconcile(false).is_empty());
}

#[test]
fn missed_events_overflow_and_disconnected_root() {
    let dir = tempfile::tempdir().unwrap();
    let root = dir.path().join("drive");
    fs::create_dir(&root).unwrap();
    let mut watch = Watch::new(root.clone());
    fs::write(root.join("missed"), b"a").unwrap();
    assert_eq!(
        watch.reconcile(false),
        vec![Change::Created("missed".into(), false)]
    );
    assert_eq!(watch.reconcile(true), vec![Change::Rescan]);
    fs::remove_dir_all(&root).unwrap();
    assert_eq!(watch.reconcile(false), vec![Change::Rescan]);
    assert!(watch.reconcile(false).is_empty());
    fs::create_dir(&root).unwrap();
    assert_eq!(watch.reconcile(false), vec![Change::Rescan]);
}

#[test]
fn search_watcher_observes_nested_writes() {
    let dir = tempfile::tempdir().unwrap();
    let nested = dir.path().join("nested");
    fs::create_dir(&nested).unwrap();
    let (tx, rx) = std::sync::mpsc::sync_channel(1);
    let _watch = explorer_platform::search::watch(dir.path(), move || {
        let _ = tx.try_send(());
    })
    .unwrap();
    for i in 0..10 {
        fs::write(nested.join("changed.txt"), i.to_string()).unwrap();
        if rx.recv_timeout(Duration::from_millis(500)).is_ok() {
            return;
        }
    }
    panic!("no recursive search notification");
}

#[test]
fn storage_listing_invalidates_changed_parent() {
    let dir = tempfile::tempdir().unwrap();
    let root = fs::canonicalize(dir.path()).unwrap();
    let watch = explorer_platform::monitoring::ListingWatch::start(&root).unwrap();
    let start = Instant::now();
    while watch.unchanged(&root) {
        assert!(
            start.elapsed() < Duration::from_secs(5),
            "missing storage notification"
        );
        fs::write(root.join("added"), b"change").unwrap();
        thread::sleep(Duration::from_millis(100));
    }
}
