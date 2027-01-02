use super::*;
use crate::platform::{FilePermissions, Knowledge};
use std::{
    sync::{
        Arc,
        atomic::{AtomicUsize, Ordering},
    },
    time::{Duration, Instant},
};
fn path(s: &str) -> NativePath {
    NativePath::Unix(s.as_bytes().to_vec())
}
fn meta(kind: FileKind, size: u64) -> FsMetadata {
    FsMetadata {
        accessed: None,
        syncing: false,
        cloud_status: None,
        cloud_placeholder: Knowledge::No,
        kind,
        logical_size: (kind != FileKind::Directory).then_some(size),
        allocated_size: None,
        link_count: None,
        clone_id: None,
        private_size: None,
        created: None,
        modified: None,
        permissions: FilePermissions {
            read_only: false,
            unix_mode: None,
            acl_present: Knowledge::Unknown,
        },
        hidden: false,
        package: Knowledge::Unknown,
        application_bundle: Knowledge::Unknown,
        object_id: Some(ObjectId {
            volume: 1,
            file: 42,
        }),
        volume_id: Some(1),
    }
}
fn mock() -> mock::MockFilesystem {
    let mut m = mock::MockFilesystem::default();
    m.metadata
        .insert(path("/root"), Ok(meta(FileKind::Directory, 0)));
    m.directories.insert(
        path("/root"),
        vec![
            Ok(Observation {
                name: path("z"),
                metadata: Ok(meta(FileKind::File, 9)),
            }),
            Ok(Observation {
                name: path("a"),
                metadata: Ok(meta(FileKind::File, 1)),
            }),
            Ok(Observation {
                name: path("folder"),
                metadata: Ok(meta(FileKind::Directory, 0)),
            }),
        ],
    );
    m
}
fn collect(handle: &ScanHandle) -> PlatformResult<SnapshotSummary> {
    let deadline = Instant::now() + Duration::from_secs(5);
    loop {
        assert!(Instant::now() < deadline, "scan timed out");
        match handle.recv_timeout(Duration::from_millis(20)) {
            Ok(batch) => assert!(batch.len() <= 256),
            Err(std::sync::mpsc::RecvTimeoutError::Disconnected) => {
                return handle.completion().expect("completion precedes disconnect");
            }
            Err(_) => {}
        }
    }
}
#[test]
fn progressive_order_differs_from_frozen_sorted_pages() {
    let engine = FilesystemEngine::new(Arc::new(mock()), EngineLimits::default()).unwrap();
    let h = engine
        .start(
            path("/root"),
            DirectoryOptions {
                batch_size: 1,
                ..Default::default()
            },
        )
        .unwrap();
    assert_eq!(
        display_name(&h.recv_timeout(Duration::from_secs(2)).unwrap()[0].name),
        "z"
    );
    let summary = collect(&h).unwrap();
    assert_eq!(summary.entries, 3);
    let p1 = engine.first_page(h.id, 2).unwrap();
    assert_eq!(
        p1.entries
            .iter()
            .map(|e| display_name(&e.name))
            .collect::<Vec<_>>(),
        ["folder", "a"]
    );
    let p2 = engine.page(p1.next.unwrap(), 2).unwrap();
    assert_eq!(display_name(&p2.entries[0].name), "z");
    assert!(p2.next.is_none());
    assert_ne!(p1.entries[1].id, p2.entries[0].id);
    assert_eq!(
        p1.entries[1].metadata.as_ref().unwrap().object_id,
        p2.entries[0].metadata.as_ref().unwrap().object_id
    );
    assert!(engine.release(h.id));
    assert_eq!(engine.stats().reserved_bytes, 0);
    assert!(engine.first_page(h.id, 2).is_err());
}
#[test]
fn sorting_filtering_unknowns_and_partial_errors() {
    let mut m = mock();
    let rows = m.directories.get_mut(&path("/root")).unwrap();
    let mut hidden = meta(FileKind::File, 100);
    hidden.hidden = true;
    rows.push(Ok(Observation {
        name: path(".hidden"),
        metadata: Ok(hidden),
    }));
    rows.push(Ok(Observation {
        name: path("gone"),
        metadata: Err(error(PlatformErrorKind::NotFound, "stat")),
    }));
    rows.push(Err(error(PlatformErrorKind::PermissionDenied, "next")));
    let engine = FilesystemEngine::new(Arc::new(m), EngineLimits::default()).unwrap();
    let h = engine
        .start(
            path("/root"),
            DirectoryOptions {
                sort: SortField::Size,
                descending: true,
                directories_first: false,
                include_hidden: false,
                kinds: vec![FileKind::File],
                ..Default::default()
            },
        )
        .unwrap();
    let summary = collect(&h).unwrap();
    assert_eq!(summary.error_count, 2);
    assert_eq!(summary.entries, 3);
    assert!(!summary.truncated);
    let page = engine.first_page(h.id, 256).unwrap();
    assert_eq!(
        page.entries
            .iter()
            .map(|e| display_name(&e.name))
            .collect::<Vec<_>>(),
        ["z", "a", "gone"]
    );
    assert!(page.entries[2].metadata.is_err());
}
#[test]
fn memory_and_entry_caps_are_explicit_partial_results() {
    for limits in [
        EngineLimits {
            entries_per_snapshot: 1,
            ..Default::default()
        },
        EngineLimits {
            snapshot_bytes: 4096,
            ..Default::default()
        },
    ] {
        let engine = FilesystemEngine::new(Arc::new(mock()), limits.clone()).unwrap();
        let h = engine.start(path("/root"), Default::default()).unwrap();
        let s = collect(&h).unwrap();
        assert!(s.truncated);
        assert_eq!(s.issues[0].kind, PlatformErrorKind::LimitExceeded);
        assert!(engine.stats().reserved_bytes <= limits.snapshot_bytes);
        engine.release(h.id);
        assert_eq!(engine.stats().reserved_bytes, 0);
    }
}
struct Lazy {
    count: Arc<AtomicUsize>,
}
impl FilesystemProvider for Lazy {
    fn inspect(&self, _: &NativePath) -> PlatformResult<FsMetadata> {
        Ok(meta(FileKind::Directory, 0))
    }
    fn read_directory(&self, _: &NativePath) -> PlatformResult<DirectoryStream> {
        let count = self.count.clone();
        Ok(Box::new((0..100_000).map(move |i| {
            count.fetch_add(1, Ordering::SeqCst);
            Ok(Observation {
                name: path(&format!("entry{i}")),
                metadata: Ok(meta(FileKind::File, 0)),
            })
        })))
    }
}
#[test]
fn backpressure_cancellation_and_worker_admission_are_bounded() {
    let count = Arc::new(AtomicUsize::new(0));
    let engine = FilesystemEngine::new(
        Arc::new(Lazy {
            count: count.clone(),
        }),
        EngineLimits {
            workers: 1,
            queue_capacity: 1,
            snapshots: 4,
            ..Default::default()
        },
    )
    .unwrap();
    let first = engine
        .start(
            path("/root"),
            DirectoryOptions {
                batch_size: 2,
                ..Default::default()
            },
        )
        .unwrap();
    let deadline = Instant::now() + Duration::from_secs(2);
    while count.load(Ordering::SeqCst) < 6 {
        assert!(Instant::now() < deadline);
        std::thread::sleep(Duration::from_millis(1));
    }
    let second = engine.start(path("/root"), Default::default()).unwrap();
    assert!(
        matches!(engine.start(path("/root"),Default::default()),Err(e) if e.kind==PlatformErrorKind::Busy)
    );
    std::thread::sleep(Duration::from_millis(20));
    assert_eq!(count.load(Ordering::SeqCst), 6);
    first.cancel();
    second.cancel();
    assert_eq!(
        collect(&first).unwrap_err().kind,
        PlatformErrorKind::Cancelled
    );
    assert_eq!(
        collect(&second).unwrap_err().kind,
        PlatformErrorKind::Cancelled
    );
    assert_eq!(engine.stats().reserved_bytes, 0);
    assert_eq!(engine.stats().peak_active, 1);
}
#[test]
fn expired_and_cross_engine_cursors_cannot_read_new_snapshots() {
    let engine = FilesystemEngine::new(
        Arc::new(mock()),
        EngineLimits {
            snapshot_ttl: Duration::from_millis(20),
            ..Default::default()
        },
    )
    .unwrap();
    let h = engine.start(path("/root"), Default::default()).unwrap();
    collect(&h).unwrap();
    let cursor = engine.first_page(h.id, 1).unwrap().next.unwrap();
    let other = FilesystemEngine::new(Arc::new(mock()), Default::default()).unwrap();
    assert!(other.page(cursor, 1).is_err());
    std::thread::sleep(Duration::from_millis(30));
    assert!(engine.page(cursor, 1).is_err());
    assert_eq!(engine.stats().reserved_bytes, 0);
}
#[test]
fn filesystem_boundaries_and_root_access_failure_are_explicit() {
    let mut m = mock();
    let mut child = meta(FileKind::Directory, 0);
    child.volume_id = Some(2);
    m.directories
        .get_mut(&path("/root"))
        .unwrap()
        .push(Ok(Observation {
            name: path("mount"),
            metadata: Ok(child),
        }));
    m.metadata
        .insert(path("/denied"), Ok(meta(FileKind::Directory, 0)));
    m.directory_errors.insert(
        path("/denied"),
        error(PlatformErrorKind::PermissionDenied, "open"),
    );
    let engine = FilesystemEngine::new(Arc::new(m), Default::default()).unwrap();
    let h = engine.start(path("/root"), Default::default()).unwrap();
    collect(&h).unwrap();
    let page = engine.first_page(h.id, 256).unwrap();
    assert_eq!(
        page.entries
            .iter()
            .find(|e| e.name == path("mount"))
            .unwrap()
            .filesystem_boundary,
        Knowledge::Yes
    );
    let denied = engine.start(path("/denied"), Default::default()).unwrap();
    assert_eq!(
        collect(&denied).unwrap_err().kind,
        PlatformErrorKind::PermissionDenied
    );
}
#[test]
fn invalid_configuration_and_filters_fail_before_admission() {
    assert!(
        FilesystemEngine::new(
            Arc::new(mock()),
            EngineLimits {
                workers: 0,
                ..Default::default()
            }
        )
        .is_err()
    );
    let engine = FilesystemEngine::new(Arc::new(mock()), Default::default()).unwrap();
    assert!(
        engine
            .start(
                path("/root"),
                DirectoryOptions {
                    batch_size: 257,
                    ..Default::default()
                }
            )
            .is_err()
    );
    let h = engine
        .start(
            path("/root"),
            DirectoryOptions {
                name_contains: Some("FOLD".into()),
                case_sensitive: false,
                ..Default::default()
            },
        )
        .unwrap();
    assert_eq!(collect(&h).unwrap().entries, 1);
    assert!(engine.first_page(h.id, 257).is_err());
}

#[test]
fn shutdown_cancels_backpressured_workers_without_waiting_for_consumers() {
    let count = Arc::new(AtomicUsize::new(0));
    let engine = FilesystemEngine::new(
        Arc::new(Lazy {
            count: count.clone(),
        }),
        EngineLimits {
            workers: 2,
            ..Default::default()
        },
    )
    .unwrap();
    let a = engine
        .start(
            path("/root"),
            DirectoryOptions {
                batch_size: 1,
                ..Default::default()
            },
        )
        .unwrap();
    let b = engine
        .start(
            path("/root"),
            DirectoryOptions {
                batch_size: 1,
                ..Default::default()
            },
        )
        .unwrap();
    let deadline = Instant::now() + Duration::from_secs(2);
    while count.load(Ordering::SeqCst) < 6 {
        assert!(Instant::now() < deadline);
        std::thread::sleep(Duration::from_millis(1));
    }
    assert_eq!(engine.stats().peak_active, 2);
    drop(engine);
    assert_eq!(collect(&a).unwrap_err().kind, PlatformErrorKind::Cancelled);
    assert_eq!(collect(&b).unwrap_err().kind, PlatformErrorKind::Cancelled);
}
#[test]
fn retained_snapshots_share_one_global_memory_budget() {
    let engine = FilesystemEngine::new(
        Arc::new(mock()),
        EngineLimits {
            snapshot_bytes: 8192,
            ..Default::default()
        },
    )
    .unwrap();
    let a = engine.start(path("/root"), Default::default()).unwrap();
    collect(&a).unwrap();
    let b = engine.start(path("/root"), Default::default()).unwrap();
    assert_eq!(
        collect(&b).unwrap_err().kind,
        PlatformErrorKind::LimitExceeded
    );
    assert!(engine.stats().reserved_bytes <= 8192);
    engine.release(a.id);
    assert_eq!(engine.stats().reserved_bytes, 0);
    let c = engine.start(path("/root"), Default::default()).unwrap();
    assert!(!collect(&c).unwrap().truncated);
}
#[test]
fn native_names_remain_distinct_when_display_keys_collide() {
    let mut m = mock();
    m.directories.insert(
        path("/root"),
        vec![
            Ok(Observation {
                name: NativePath::Unix(vec![0xff]),
                metadata: Ok(meta(FileKind::File, 1)),
            }),
            Ok(Observation {
                name: NativePath::Unix(vec![0xfe]),
                metadata: Ok(meta(FileKind::File, 1)),
            }),
        ],
    );
    let engine = FilesystemEngine::new(Arc::new(m), Default::default()).unwrap();
    let h = engine.start(path("/root"), Default::default()).unwrap();
    collect(&h).unwrap();
    let page = engine.first_page(h.id, 2).unwrap();
    assert_eq!(page.entries[0].name, NativePath::Unix(vec![0xfe]));
    assert_eq!(page.entries[1].name, NativePath::Unix(vec![0xff]));
}

#[test]
fn every_sort_field_has_deterministic_ascending_and_descending_pages() {
    let mut m = mock();
    let mut rows = Vec::new();
    for (name, kind, size, created, modified) in [
        ("a", FileKind::File, 9, 3, 2),
        ("b", FileKind::Directory, 0, 2, 1),
        ("c", FileKind::SymbolicLink, 1, 1, 3),
    ] {
        let mut metadata = meta(kind, size);
        metadata.created = Some(Timestamp {
            seconds: created,
            nanos: 0,
        });
        metadata.modified = Some(Timestamp {
            seconds: modified,
            nanos: 0,
        });
        rows.push(Ok(Observation {
            name: path(name),
            metadata: Ok(metadata),
        }));
    }
    m.directories.insert(path("/root"), rows);
    let engine = FilesystemEngine::new(Arc::new(m), Default::default()).unwrap();
    for (sort, expected) in [
        (SortField::Name, vec!["a", "b", "c"]),
        (SortField::Size, vec!["b", "c", "a"]),
        (SortField::Created, vec!["c", "b", "a"]),
        (SortField::Modified, vec!["b", "a", "c"]),
        (SortField::Kind, vec!["a", "b", "c"]),
    ] {
        for descending in [false, true] {
            let h = engine
                .start(
                    path("/root"),
                    DirectoryOptions {
                        sort,
                        descending,
                        directories_first: false,
                        ..Default::default()
                    },
                )
                .unwrap();
            collect(&h).unwrap();
            let actual = engine
                .first_page(h.id, 256)
                .unwrap()
                .entries
                .iter()
                .map(|e| display_name(&e.name))
                .collect::<Vec<_>>();
            let mut expected = expected.clone();
            if descending {
                expected.reverse();
            }
            assert_eq!(actual, expected, "{sort:?} descending={descending}");
            engine.release(h.id);
        }
    }
}

#[test]
fn shared_job_manager_executes_and_cancels_directory_work() {
    let manager = Arc::new(crate::jobs::JobManager::new(Default::default()).unwrap());
    let engine = FilesystemEngine::with_job_manager(
        Arc::new(mock()),
        EngineLimits::default(),
        manager.clone(),
    )
    .unwrap();
    let scan = engine
        .start(path("/root"), DirectoryOptions::default())
        .unwrap();
    assert_eq!(collect(&scan).unwrap().entries, 3);
    let deadline = Instant::now() + Duration::from_secs(3);
    while !manager.snapshots().iter().all(|s| s.state.terminal()) {
        assert!(Instant::now() < deadline);
        std::thread::yield_now();
    }
    assert_eq!(
        manager.snapshots()[0].state,
        crate::jobs::JobState::Succeeded
    );
    let scan = engine
        .start(
            path("/root"),
            DirectoryOptions {
                batch_size: 1,
                ..Default::default()
            },
        )
        .unwrap();
    manager.shutdown();
    assert_eq!(
        collect(&scan).unwrap_err().kind,
        PlatformErrorKind::Cancelled
    );
}

#[test]
fn grouping_preserves_secondary_sort_and_hidden_filtering() {
    let mut provider = mock();
    provider.directories.insert(
        path("/root"),
        vec![
            Ok(Observation {
                name: path("big.txt"),
                metadata: Ok(meta(FileKind::File, 100)),
            }),
            Ok(Observation {
                name: path("small.txt"),
                metadata: Ok(meta(FileKind::File, 1)),
            }),
            Ok(Observation {
                name: path("photo.png"),
                metadata: Ok(meta(FileKind::File, 50)),
            }),
            Ok(Observation {
                name: path(".hidden.txt"),
                metadata: Ok(FsMetadata {
                    hidden: true,
                    ..meta(FileKind::File, 2)
                }),
            }),
        ],
    );
    let engine = FilesystemEngine::new(Arc::new(provider), Default::default()).unwrap();
    let scan = engine
        .start(
            path("/root"),
            DirectoryOptions {
                sort: SortField::Size,
                group: Some(SortField::Extension),
                descending: true,
                include_hidden: false,
                ..Default::default()
            },
        )
        .unwrap();
    assert_eq!(collect(&scan).unwrap().entries, 3);
    let names: Vec<_> = engine
        .page_at(scan.id, 0, 256)
        .unwrap()
        .entries
        .into_iter()
        .map(|e| display_name(&e.name))
        .collect();
    assert_eq!(names, ["photo.png", "big.txt", "small.txt"]);
}

#[test]
fn hundred_thousand_entry_navigation_sort_filter_and_release() {
    let engine = FilesystemEngine::new(
        Arc::new(Lazy {
            count: Arc::new(AtomicUsize::new(0)),
        }),
        Default::default(),
    )
    .unwrap();
    for query in [None, Some("entry99"), None] {
        let scan = engine
            .start(
                path("/root"),
                DirectoryOptions {
                    descending: true,
                    name_contains: query.map(str::to_owned),
                    ..Default::default()
                },
            )
            .unwrap();
        let summary = collect(&scan).unwrap();
        assert_eq!(
            summary.entries,
            if query.is_some() { 1111 } else { 100_000 }
        );
        assert!(!summary.truncated);
        assert!(summary.reserved_bytes < 128 * 1024 * 1024);
        let first = engine.page_at(scan.id, 0, 256).unwrap();
        assert_eq!(display_name(&first.entries[0].name), "entry99999");
        let last = engine.page_at(scan.id, summary.entries - 1, 256).unwrap();
        assert_eq!(
            display_name(&last.entries[0].name),
            if query.is_some() { "entry99" } else { "entry0" }
        );
        engine.release(scan.id);
        assert_eq!(engine.stats().reserved_bytes, 0);
    }
}

#[test]
fn background_access_requires_positive_residency_and_stable_sync() {
    let mut item = meta(FileKind::File, 4096);
    assert!(item.resident());
    item.syncing = true;
    assert!(!item.resident());
    item.syncing = false;
    for value in [Knowledge::Yes, Knowledge::Unknown] {
        item.cloud_placeholder = value;
        assert!(!item.resident());
    }
    let provider = mock();
    let info = provider.provider_info(&path("/root")).unwrap();
    assert!(info.capabilities.list);
    assert!(
        !info.capabilities.preview && !info.capabilities.write && !info.capabilities.offline_access
    );
}

#[test]
fn root_lost_mid_scan_cannot_publish_a_snapshot_and_retry_recovers() {
    struct Mount(AtomicUsize);
    impl FilesystemProvider for Mount {
        fn inspect(&self, _: &NativePath) -> PlatformResult<FsMetadata> {
            match self.0.fetch_add(1, Ordering::AcqRel) {
                1 => Err(error(PlatformErrorKind::Unavailable, "disconnect")),
                _ => Ok(meta(FileKind::Directory, 0)),
            }
        }
        fn read_directory(&self, _: &NativePath) -> PlatformResult<DirectoryStream> {
            Ok(Box::new(std::iter::empty()))
        }
    }
    let engine = FilesystemEngine::new(Arc::new(Mount(0.into())), Default::default()).unwrap();
    let first = engine.start(path("/mount"), Default::default()).unwrap();
    assert_eq!(
        collect(&first).unwrap_err().kind,
        PlatformErrorKind::Unavailable
    );
    assert!(engine.first_page(first.id, 1).is_err());
    let retry = engine.start(path("/mount"), Default::default()).unwrap();
    assert!(collect(&retry).is_ok());
    assert!(engine.first_page(retry.id, 1).is_ok());
}

#[test]
fn snapshot_only_avoids_backpressure_and_preserves_sorted_pages() {
    let engine = FilesystemEngine::new(Arc::new(mock()), Default::default()).unwrap();
    let scan = engine
        .start_snapshot(
            path("/root"),
            DirectoryOptions {
                batch_size: 1,
                ..Default::default()
            },
            Arc::default(),
        )
        .unwrap();
    assert!(matches!(
        scan.recv_timeout(Duration::from_secs(5)),
        Err(std::sync::mpsc::RecvTimeoutError::Disconnected)
    ));
    assert_eq!(scan.completion().unwrap().unwrap().entries, 3);
    let names: Vec<_> = engine
        .first_page(scan.id, 256)
        .unwrap()
        .entries
        .into_iter()
        .map(|e| display_name(&e.name))
        .collect();
    assert_eq!(names, ["folder", "a", "z"]);
    assert!(engine.release(scan.id));
    assert_eq!(engine.stats().reserved_bytes, 0);
}

#[test]
fn snapshot_worker_checks_request_cancellation_without_a_receiver_poll() {
    let engine = FilesystemEngine::new(Arc::new(mock()), Default::default()).unwrap();
    let cancelled = Arc::new(std::sync::atomic::AtomicBool::new(true));
    let scan = engine
        .start_snapshot(path("/root"), Default::default(), cancelled)
        .unwrap();
    assert_eq!(
        collect(&scan).unwrap_err().kind,
        PlatformErrorKind::Cancelled
    );
    assert_eq!(engine.stats().snapshots, 0);
    assert_eq!(engine.stats().reserved_bytes, 0);
}

#[test]
fn cloud_review_requires_current_single_link_resident_files() {
    let mut file = meta(FileKind::File, 1024);
    file.link_count = Some(1);
    assert!(!file.cloud_reviewable());
    for status in [CloudStatus::ICloudCurrent, CloudStatus::WindowsCurrent] {
        file.cloud_status = Some(status);
        assert!(file.cloud_reviewable());
        for state in [Knowledge::Yes, Knowledge::Unknown] {
            assert!(
                !FsMetadata {
                    cloud_placeholder: state,
                    ..file.clone()
                }
                .cloud_reviewable()
            );
        }
        assert!(
            !FsMetadata {
                syncing: true,
                ..file.clone()
            }
            .cloud_reviewable()
        );
        assert!(
            !FsMetadata {
                object_id: None,
                ..file.clone()
            }
            .cloud_reviewable()
        );
        assert!(
            !FsMetadata {
                link_count: Some(2),
                ..file.clone()
            }
            .cloud_reviewable()
        );
        assert!(
            !FsMetadata {
                kind: FileKind::SymbolicLink,
                ..file.clone()
            }
            .cloud_reviewable()
        );
    }
    file.cloud_status = Some(CloudStatus::Pinned);
    assert!(file.resident() && !file.cloud_reviewable());
    file.cloud_status = Some(CloudStatus::Error);
    assert!(!file.resident() && !file.cloud_reviewable());
}

#[test]
fn managed_scans_wait_before_opening_and_recheck_the_mount_after_contention() {
    use crate::{
        disk_usage::UsageScan,
        jobs::{JobContext, JobKind, JobManager, JobSpec, JobState, Step},
    };
    use std::sync::mpsc;

    struct Mount {
        volume: AtomicUsize,
        opens: AtomicUsize,
    }
    impl FilesystemProvider for Mount {
        fn inspect(&self, _: &NativePath) -> PlatformResult<FsMetadata> {
            let mut m = meta(FileKind::Directory, 0);
            let volume = self.volume.load(Ordering::Acquire) as u64;
            m.volume_id = Some(volume);
            m.object_id = Some(ObjectId { volume, file: 42 });
            Ok(m)
        }
        fn read_directory(&self, _: &NativePath) -> PlatformResult<DirectoryStream> {
            self.opens.fetch_add(1, Ordering::AcqRel);
            Ok(Box::new(std::iter::empty()))
        }
    }
    for replace in [false, true] {
        let provider = Arc::new(Mount {
            volume: 1.into(),
            opens: 0.into(),
        });
        let manager = Arc::new(JobManager::new(Default::default()).unwrap());
        let engine = FilesystemEngine::with_job_manager(
            provider.clone(),
            EngineLimits::default(),
            manager.clone(),
        )
        .unwrap();
        let (started, ready) = mpsc::channel();
        let (release, gate) = mpsc::channel();
        manager
            .submit(JobSpec::new(JobKind::Thumbnail), move |ctx: &JobContext| {
                assert!(ctx.try_volume(Some(1))?);
                started.send(()).unwrap();
                gate.recv_timeout(Duration::from_secs(5)).unwrap();
                Ok(Step::Complete)
            })
            .unwrap();
        ready.recv_timeout(Duration::from_secs(3)).unwrap();
        let scan = engine
            .start(path("/mount"), DirectoryOptions::default())
            .unwrap();
        let usage = UsageScan::new(provider.clone(), path("/mount")).expect_root(ObjectId {
            volume: 1,
            file: 42,
        });
        let result = usage.result.clone();
        let usage_id = manager
            .submit(JobSpec::new(JobKind::DiskUsage), usage)
            .unwrap();
        let deadline = Instant::now() + Duration::from_secs(3);
        // Both jobs must attempt acquisition and yield before the owner releases.
        for kind in [JobKind::DirectoryScan, JobKind::DiskUsage] {
            while manager
                .events_since(0)
                .events
                .iter()
                .filter(|e| e.job.kind == kind && e.job.state == JobState::Queued)
                .count()
                < 2
            {
                assert!(Instant::now() < deadline, "did not yield for {kind:?}");
                std::thread::yield_now();
            }
        }
        assert_eq!(provider.opens.load(Ordering::Acquire), 0);
        assert!(scan.completion().is_none());
        if replace {
            provider.volume.store(2, Ordering::Release);
        }
        release.send(()).unwrap();
        let completion = collect(&scan);
        while !manager.snapshot(usage_id).unwrap().state.terminal() {
            assert!(Instant::now() < deadline);
            std::thread::yield_now();
        }
        manager.shutdown();
        let usage = result.lock().unwrap();
        if replace {
            assert_eq!(completion.unwrap_err().kind, PlatformErrorKind::Unavailable);
            assert_eq!(manager.snapshot(usage_id).unwrap().state, JobState::Failed);
            assert!(usage.partial && !usage.finished);
            assert_eq!(provider.opens.load(Ordering::Acquire), 0);
        } else {
            assert_eq!(completion.unwrap().entries, 0);
            assert!(usage.finished && !usage.partial);
            assert_eq!(provider.opens.load(Ordering::Acquire), 2);
        }
        assert_eq!(engine.stats().active, 0);
        assert_eq!(engine.stats().queued, 0);
    }
}
