use super::*;
use explorer_application::{
    cleanup::{COPIES, EMPTY},
    operations::Native,
};
use explorer_platform::NativePlatform;
use std::{fs, path::Path};

fn age(path: &Path) {
    fs::File::options()
        .write(true)
        .open(path)
        .unwrap()
        .set_modified(UNIX_EPOCH + Duration::from_secs(1_600_000_000))
        .unwrap();
}
fn temp() -> tempfile::TempDir {
    tempfile::Builder::new()
        .prefix("cleanup-fixture")
        .tempdir_in(std::env::current_dir().unwrap())
        .unwrap()
}
fn scope(path: &Path) -> ScanResult<Scope> {
    let id = NativePlatform::default()
        .identity(path, &fs::symlink_metadata(path).unwrap())
        .unwrap();
    Scope::for_cleanup(path, id, Policy::new(vec!["ignore".into()], false)?)
}
fn review(root: &Path) -> Review {
    review_mode(root, CleanupMode::Deep)
}
fn review_mode(root: &Path, mode: CleanupMode) -> Review {
    let folder = Folder::new(scope(root).unwrap());
    let analysis = analyze(mode, &folder, &|| false, &|_| {}, None).unwrap();
    Review {
        activity: super::super::tests::quiet_activity,
        folder,
        analysis,
        snapshot: 1,
        scan: token(),
        owner: "main".into(),
        plan: None,
    }
}
#[test]
fn categories_and_filters_respect_raw_empty_checks_and_protection() {
    let dir = temp();
    let root = dir.path();
    for name in [
        "Caches",
        "Logs",
        "Downloads",
        "empty",
        "not empty",
        "excluded",
        "Application Support",
        "Library",
        "Windows",
        "target",
        "Ignore",
        "example.app",
    ] {
        fs::create_dir(root.join(name)).unwrap();
    }
    for name in [
        "Application Support",
        "Library",
        "Windows",
        "target",
        "example.app",
    ] {
        assert!(scope(&root.join(name)).is_err());
        fs::write(root.join(name).join("sample.tmp"), name).unwrap();
    }
    for name in [
        "Caches/data",
        "Logs/current",
        "Downloads/test.msi",
        "work.tmp",
        "clip.MOV",
        "photo.ARW",
        "store.zip",
        "not empty/.hidden",
        "excluded/ignore",
        "Ignore/test",
    ] {
        fs::write(root.join(name), name).unwrap();
    }
    #[cfg(unix)]
    std::os::unix::fs::symlink(root, root.join("loop")).unwrap();
    let big = fs::File::create(root.join("large")).unwrap();
    big.set_len(100_000_000).unwrap();
    big.set_modified(UNIX_EPOCH + Duration::from_secs(1_600_000_000))
        .unwrap();
    drop(big);
    let mut s = review(root);
    let page = s.list(ALL, 0, 0).unwrap();
    assert_eq!(
        (page.files, page.count, page.groups, page.categories.len()),
        (8, 10, 0, 35)
    );
    let guidance = page
        .categories
        .iter()
        .find(|c| c.name == "Temporary files")
        .unwrap();
    assert!(guidance.advice.contains("temporary file"));
    assert!(guidance.advice.contains("recovery data"));
    assert!(guidance.advice.contains("creating app"));
    for c in page
        .categories
        .iter()
        .take(13)
        .skip(1)
        .filter(|c| c.name != COPIES)
    {
        assert_eq!(s.list(&c.name, 0, 0).unwrap().count, 1, "{}", c.name);
    }
    assert_eq!(s.list(ALL, 180, 0).unwrap().items[0].path, "large");
    assert_eq!(s.list(ALL, 180, 0).unwrap().count, 1);
    let empty = &s.list(EMPTY, 0, 0).unwrap().items[0];
    assert_eq!(empty.path, "empty");
    assert!(s.prepare(&[empty.index], &|| false).is_err());
    let cache = &s.list("Application caches", 0, 0).unwrap().items[0];
    assert!(s.prepare(&[cache.index], &|| false).is_err());
    assert!(s.list("bogus", 0, 0).is_err());
    assert!(analyze(CleanupMode::Deep, &s.folder, &|| true, &|_| {}, None).is_err());
}
#[test]
fn keeper_and_links_are_never_targets_and_changed_files_stop_trash() {
    let dir = temp();
    let root = dir.path();
    for name in ["a", "b", "c"] {
        fs::write(root.join(name), b"same").unwrap();
    }
    fs::write(root.join("linked"), b"other").unwrap();
    fs::hard_link(root.join("linked"), root.join("alias")).unwrap();
    let mut s = review(root);
    let page = s.list(ALL, 0, 0).unwrap();
    assert_eq!((page.groups, page.logical.as_str()), (1, "17"));
    let mut indices = Vec::new();
    for item in page.items {
        if item.selectable {
            assert!(!item.caution && item.keeper.is_some());
            indices.push(item.index);
        } else {
            assert!(s.prepare(&[item.index], &|| false).is_err());
        }
    }
    assert_eq!(indices.len(), 2);
    assert!(s.prepare(&[indices[0], indices[0]], &|| false).is_err());
    let plan = s.prepare(&indices, &|| false).unwrap();
    assert_eq!(plan.estimate, s.list(COPIES, 0, 0).unwrap().estimate);
    let keeper = root.join(plan.items[0].keeper.as_ref().unwrap());
    fs::write(keeper, b"changed").unwrap();
    let journal = temp();
    let ops = Operations::new(journal.path().into());
    assert!(
        s.execute(&plan.proposal.unwrap(), "TRASH", false, &ops, &|| false)
            .is_err()
    );
    assert!(plan.items.iter().all(|i| root.join(&i.path).exists()));
    assert!(!journal.path().join("operations.sqlite3").exists());
}
#[test]
fn unconfirmed_expired_replayed_or_mutated_plans_fail_closed() {
    let dir = temp();
    let path = dir.path().join("only.tmp");
    fs::write(&path, b"draft").unwrap();
    age(&path);
    let mut s = review(dir.path());
    let journal = temp();
    let ops = Operations::new(journal.path().into());
    assert!(s.prepare(&[], &|| false).is_err());
    assert!(s.prepare(&[1], &|| false).is_err());
    for (confirmation, caution, expired) in [
        ("", true, false),
        ("TRASH", false, false),
        ("TRASH", true, true),
    ] {
        let plan = s.prepare(&[0], &|| false).unwrap();
        assert_eq!(plan.items[0].excerpt.as_deref(), Some("draft"));
        if expired {
            s.plan.as_mut().unwrap().created -= Duration::from_secs(610);
        }
        let id = plan.proposal.unwrap();
        assert!(
            s.execute(&id, confirmation, caution, &ops, &|| false)
                .is_err()
        );
        assert!(s.execute(&id, "TRASH", true, &ops, &|| false).is_err());
    }
    let id = s.prepare(&[0], &|| false).unwrap().proposal.unwrap();
    let time = fs::metadata(&path).unwrap().modified().unwrap();
    fs::write(&path, b"edits").unwrap();
    fs::File::options()
        .write(true)
        .open(&path)
        .unwrap()
        .set_modified(time)
        .unwrap();
    let result = s.execute(&id, "TRASH", true, &ops, &|| false);
    assert!(result.is_err() || result.unwrap().stopped);
    assert_eq!(fs::read(path).unwrap(), b"edits");
}
#[test]
#[ignore = "local folder benchmark"]
fn cleanup_benchmark() {
    let dir = temp();
    let mut data = vec![0u8; 128 * 1024];
    for n in 0..1024u32 {
        let key = if n < 512 { n / 2 } else { n };
        data[..4].copy_from_slice(&key.to_le_bytes());
        fs::write(dir.path().join(format!("{n}.bin")), &data).unwrap();
    }
    let start = Instant::now();
    let mut s = review(dir.path());
    let page = s.list(COPIES, 0, 0).unwrap();
    assert_eq!(
        (page.groups, page.count, page.items.len()),
        (256, 512, PAGE)
    );
    let elapsed = start.elapsed();
    let indices = page
        .items
        .iter()
        .filter(|i| i.selectable)
        .map(|i| i.index)
        .collect::<Vec<_>>();
    let plan = s.prepare(&indices, &|| false).unwrap();
    println!(
        "1024 files, 128 MiB, scan + first page {elapsed:?}, {} previews {:?}",
        plan.items.len(),
        start.elapsed() - elapsed
    );
    #[cfg(target_os = "macos")]
    println!(
        "Peak process RSS {} bytes",
        explorer_platform::thumbnail::process_usage()
            .unwrap()
            .parent_peak_rss
    );
}

#[test]
fn shared_listing_reuses_batches_but_rechecks_policy_and_content() {
    use crate::usage_index::{Generation, SharedIndex, indexed_step};
    use explorer_application::{
        disk_usage::UsageScan,
        jobs::{JobContext, JobKind, JobManager, JobSpec, JobState, Step},
    };
    use explorer_platform::from_path;
    use std::cell::Cell;
    let dir = temp();
    let root = dir.path();
    fs::create_dir(root.join("sub")).unwrap();
    fs::write(root.join("sub/file"), b"before").unwrap();
    fs::create_dir(root.join("DerivedData")).unwrap();
    fs::write(root.join("DerivedData/build.log"), b"active").unwrap();
    fs::write(root.join("ignore"), b"excluded").unwrap();
    for i in 0..260 {
        fs::write(root.join(format!("n{i}")), i.to_string()).unwrap();
    }
    let path = from_path(root);
    let mut draft = Some(Generation::begin(&path, None).unwrap());
    let mut scan = UsageScan::new(Arc::new(NativePlatform::default()), path);
    let manager = JobManager::new(Default::default()).unwrap();
    let published = SharedIndex::default();
    let writer = published.clone();
    let (tx, rx) = std::sync::mpsc::sync_channel(1);
    let id = manager
        .submit(JobSpec::new(JobKind::DiskUsage), move |cx: &JobContext| {
            let step = indexed_step(&mut scan, cx, &mut draft)?;
            if matches!(step, Step::Complete) {
                writer.publish(draft.take(), cx)?;
                tx.send(()).unwrap();
            } else {
                assert!(writer.snapshot().is_none());
            }
            Ok(step)
        })
        .unwrap();
    rx.recv_timeout(Duration::from_secs(10)).unwrap();
    let first = published.snapshot().unwrap();
    let index = first.lock().unwrap();
    assert_ne!(manager.snapshot(id).unwrap().state, JobState::Failed);
    // Cancellation at the publication boundary cannot clear an older good scan.
    let writer = published.clone();
    let (ready, started) = std::sync::mpsc::sync_channel(1);
    let (go, resume) = std::sync::mpsc::sync_channel(1);
    let (done, finished) = std::sync::mpsc::sync_channel(1);
    let next = manager
        .submit(JobSpec::new(JobKind::DiskUsage), move |cx: &JobContext| {
            ready.send(()).unwrap();
            resume.recv_timeout(Duration::from_secs(5)).unwrap();
            let result = writer.publish(None, cx);
            done.send(result.is_err()).unwrap();
            result.map(|()| Step::Complete)
        })
        .unwrap();
    started.recv_timeout(Duration::from_secs(5)).unwrap();
    manager.cancel(next).unwrap();
    go.send(()).unwrap();
    assert!(finished.recv_timeout(Duration::from_secs(5)).unwrap());
    assert!(Arc::ptr_eq(&published.snapshot().unwrap(), &first));
    let folder = Folder::new(scope(root).unwrap());
    let hits = Cell::new(0);
    let mut seen = vec![];
    folder
        .scope
        .walk_cleanup(
            &|| false,
            Some(&|path, meta| {
                // Late notifications from fixture setup may conservatively invalidate
                // a live listing. Test the immutable SQLite snapshot separately.
                let snapshot = index.observations();
                assert!(snapshot.names(path, meta, &|| true).is_none());
                let mut stale = meta.clone();
                stale.object_id.as_mut().unwrap().file ^= 1 << 100;
                assert!(snapshot.names(path, &stale, &|| false).is_none());
                let result = snapshot.names(path, meta, &|| false)?;
                hits.set(hits.get() + 1);
                Some(result)
            }),
            |entry| {
                seen.push(entry.entry.path);
                Ok(true)
            },
        )
        .unwrap();
    assert_eq!(hits.get(), 2);
    assert_eq!(seen.len(), 262);
    assert!(seen.iter().any(|p| p == "DerivedData"));
    assert!(!seen.iter().any(|p| p.starts_with("DerivedData/")));
    assert!(!seen.iter().any(|p| p == "ignore"));
    assert!(analyze(CleanupMode::Deep, &folder, &|| true, &|_| {}, Some(&index)).is_err());
    let start = Instant::now();
    let reuse = analyze(CleanupMode::Deep, &folder, &|| false, &|_| {}, Some(&index)).unwrap();
    assert_eq!(reuse.report.files.len(), 261);
    eprintln!(
        "261 files: cleanup with index available {:?}",
        start.elapsed()
    );
    fs::write(root.join("sub/file"), b"after changes").unwrap();
    fs::write(root.join("sub/added"), b"new").unwrap();
    let analysis = analyze(CleanupMode::Deep, &folder, &|| false, &|_| {}, Some(&index)).unwrap();
    assert_eq!(analysis.report.files.len(), 262);
    assert!(
        analysis
            .report
            .files
            .iter()
            .any(|f| f.path == "sub/file" && f.size == 13)
    );
    assert!(analysis.report.files.iter().any(|f| f.path == "sub/added"));
}

#[test]
fn protected_resources_stay_visible_but_cannot_enter_a_plan() {
    let dir = temp();
    for name in [
        "catalog.lrcat",
        "photo.ARW",
        "photo.xmp",
        "login.sqlite-wal",
        "key.pem",
        "build.rs",
        "data.bak",
    ] {
        fs::write(dir.path().join(name), name).unwrap();
    }
    let mut review = review(dir.path());
    let page = review.list(ALL, 0, 0).unwrap();
    assert_eq!(page.items.len(), 7);
    for item in page.items {
        assert!(!item.selectable && item.caution);
        assert!(review.prepare(&[item.index], &|| false).is_err());
        assert!(review.plan.is_none());
    }
}

#[test]
fn aged_temporary_sidecars_and_profile_copies_cannot_enter_a_plan() {
    let dir = temp();
    let protected = [
        "store.sqlite-wal.tmp",
        "profile 2.TEMP",
        "Local Storage.tmp.temp",
        "edit.rs. .tmp",
    ];
    for name in protected.into_iter().chain(["work.tmp"]) {
        let path = dir.path().join(name);
        fs::write(&path, name).unwrap();
        age(&path);
    }
    let mut review = review(dir.path());
    let page = review.list(ALL, 0, 0).unwrap();
    assert_eq!(page.items.len(), protected.len() + 1);
    let ordinary = page
        .items
        .iter()
        .find(|i| i.path == "work.tmp")
        .unwrap()
        .index;
    assert!(review.prepare(&[ordinary], &|| false).is_ok());
    for name in protected {
        let item = page.items.iter().find(|i| i.path == name).unwrap();
        assert!(!item.selectable, "{name}");
        assert!(review.prepare(&[ordinary, item.index], &|| false).is_err());
        assert!(review.plan.is_none());
        assert_eq!(fs::read(dir.path().join(name)).unwrap(), name.as_bytes());
    }
}

#[test]
fn permission_change_after_review_invalidates_the_live_selection() {
    let dir = temp();
    let path = dir.path().join("work.tmp");
    fs::write(&path, b"draft").unwrap();
    age(&path);
    let mut review = review(dir.path());
    assert!(review.prepare(&[0], &|| false).is_ok());

    let original = fs::metadata(&path).unwrap().permissions();
    let mut readonly = original.clone();
    readonly.set_readonly(true);
    fs::set_permissions(&path, readonly).unwrap();
    let live = review
        .folder
        .scope
        .check_removal(&review.analysis.report.files[0]);
    let refresh = review.prepare(&[0], &|| false);
    fs::set_permissions(&path, original).unwrap();

    assert!(live.is_err() && refresh.is_err());
    assert!(review.plan.is_none());
    assert_eq!(fs::read(path).unwrap(), b"draft");
}

#[test]
fn cancelled_or_superseded_proposals_cannot_be_replayed() {
    let dir = temp();
    let path = dir.path().join("work.tmp");
    fs::write(&path, b"draft").unwrap();
    age(&path);
    let mut review = review(dir.path());
    let journal = temp();
    let ops = Operations::new(journal.path().into());
    for cancel in [false, true] {
        let old = review.prepare(&[0], &|| false).unwrap().proposal.unwrap();
        let current = review.prepare(&[0], &|| false).unwrap().proposal.unwrap();
        assert_ne!(old, current);
        let attempted = if cancel { &current } else { &old };
        assert!(
            review
                .execute(attempted, "TRASH", true, &ops, &|| cancel)
                .is_err()
        );
        assert!(review.plan.is_none());
        assert!(
            review
                .execute(&current, "TRASH", true, &ops, &|| false)
                .is_err()
        );
        assert_eq!(fs::read(&path).unwrap(), b"draft");
        assert!(!journal.path().join("operations.sqlite3").exists());
    }
}

#[test]
fn an_open_file_blocks_review_then_becomes_eligible_after_close() {
    let dir = temp();
    let path = dir.path().join("draft.tmp");
    fs::write(&path, b"draft").unwrap();
    age(&path);
    let mut review = review(dir.path());
    let open = fs::File::open(&path).unwrap();
    assert!(review.prepare(&[0], &|| false).is_err());
    drop(open);
    let plan = review.prepare(&[0], &|| false).unwrap();
    let open = fs::File::open(&path).unwrap();
    let journal = temp();
    let ops = Operations::new(journal.path().into());
    assert!(
        review
            .execute(&plan.proposal.unwrap(), "TRASH", true, &ops, &|| false)
            .is_err()
    );
    drop(open);
    assert!(!journal.path().join("operations.sqlite3").exists());
    assert_eq!(fs::read(path).unwrap(), b"draft");
}

#[test]
fn scan_modes_limit_reading_and_plan_eligibility() {
    let dir = temp();
    for name in ["a", "b", "c.tmp"] {
        fs::write(dir.path().join(name), b"same").unwrap();
    }
    fs::File::create(dir.path().join("large"))
        .unwrap()
        .set_len(1 << 20)
        .unwrap();
    let folder = Folder::new(scope(dir.path()).unwrap());
    let stages = std::cell::RefCell::new(Vec::new());
    let run = |mode| {
        analyze(
            mode,
            &folder,
            &|| false,
            &|s| stages.borrow_mut().push(s.to_owned()),
            None,
        )
    };
    let quick = run(CleanupMode::Quick).unwrap();
    assert_eq!(
        (quick.report.sampled, quick.report.hashed, quick.groups),
        (0, 0, 0)
    );
    assert!(quick.rows.iter().all(|r| !r.selectable));
    assert!(quick.plan(&folder, &[0], &|| false).is_err());
    assert!(stages.borrow().iter().any(|s| s.contains("4 scanned")));
    let safe = run(CleanupMode::Safe).unwrap();
    assert_eq!(safe.groups, 1);
    assert_eq!(safe.rows.iter().filter(|r| r.selectable).count(), 1);
    for (i, row) in safe.rows.iter().enumerate() {
        if row.selectable {
            assert!(!row.caution && safe.keeper(i).is_some());
        } else {
            assert!(safe.plan(&folder, &[i], &|| false).is_err());
        }
    }
    let custom = run(CleanupMode::Custom { minimum_mib: 1 }).unwrap();
    assert_eq!(custom.rows.len(), 1);
    assert_eq!(custom.report.files[0].path, "large");
    for minimum_mib in [0, 1_048_577] {
        assert!(run(CleanupMode::Custom { minimum_mib }).is_err());
    }
    assert_eq!(fs::read_dir(dir.path()).unwrap().count(), 4);
    assert_eq!(fs::read(dir.path().join("c.tmp")).unwrap(), b"same");
}

#[test]
fn only_the_live_owner_can_pause_and_cancel_wakes_the_worker() {
    let service = Service::default();
    let flag = Arc::new(AtomicBool::new(false));
    let stop = Arc::new(AtomicBool::new(false));
    *service.active.lock().unwrap() = Some(Running {
        owner: "main".into(),
        id: "job".into(),
        stop: stop.clone(),
        cleanup_pause: Some((12, flag.clone())),
    });
    for (owner, id, scope) in [
        ("other", "job", 12),
        ("main", "old", 12),
        ("main", "job", 11),
    ] {
        assert!(set_paused(&service, owner, id, scope, true).is_err());
    }
    assert!(!flag.load(Ordering::Acquire));
    for abort in [false, true] {
        set_paused(&service, "main", "job", 12, true).unwrap();
        std::thread::scope(|s| {
            let worker = s.spawn(|| checkpoint(&flag, &|| stop.load(Ordering::Acquire)));
            std::thread::sleep(Duration::from_millis(50));
            assert!(!worker.is_finished());
            if abort {
                stop.store(true, Ordering::Release);
            } else {
                set_paused(&service, "main", "job", 12, false).unwrap();
            }
            assert_eq!(worker.join().unwrap(), abort);
        });
    }
    assert!(set_paused(&service, "main", "job", 12, false).is_err());
}

#[test]
fn dashboard_queries_filter_and_sort_before_paging_without_renumbering() {
    let dir = temp();
    fs::create_dir(dir.path().join("ExampleApp")).unwrap();
    for n in 0..40 {
        fs::write(
            dir.path().join(format!("ExampleApp/{n:02}.log.1")),
            vec![0; 40 - n],
        )
        .unwrap();
        age(&dir.path().join(format!("ExampleApp/{n:02}.log.1")));
    }
    fs::File::create(dir.path().join("large"))
        .unwrap()
        .set_len(1 << 20)
        .unwrap();
    fs::create_dir(dir.path().join("empty")).unwrap();
    let review = review(dir.path());
    let page = review
        .query(
            ALL,
            0,
            32,
            CleanupView {
                sort: CleanupSort::Name,
                path_contains: "exampleAPP".into(),
                risk: CleanupRisk::Caution,
                ..Default::default()
            },
        )
        .unwrap();
    assert_eq!((page.count, page.items.len()), (40, 8));
    assert_eq!(page.items[0].path, "ExampleApp/32.log.1");
    assert_eq!(review.item(page.items[0].index).path, page.items[0].path);
    assert_eq!(
        page.categories
            .iter()
            .find(|c| c.name == "Logs")
            .unwrap()
            .count,
        40
    );
    let large = review
        .query(
            ALL,
            0,
            0,
            CleanupView {
                minimum_mib: 1,
                ..Default::default()
            },
        )
        .unwrap();
    assert_eq!(large.count, 1);
    assert_eq!(large.items[0].path, "large");
    let protected = review
        .query(
            ALL,
            0,
            0,
            CleanupView {
                risk: CleanupRisk::Protected,
                ..Default::default()
            },
        )
        .unwrap();
    assert_eq!(protected.items[0].path, "empty");
    let small = review
        .query(
            ALL,
            0,
            0,
            CleanupView {
                sort: CleanupSort::Smallest,
                ..Default::default()
            },
        )
        .unwrap();
    assert_eq!(small.items[0].path, "empty");
    assert!(
        review
            .query(
                ALL,
                0,
                0,
                CleanupView {
                    path_contains: "x".repeat(513),
                    ..Default::default()
                }
            )
            .is_err()
    );
}

#[test]
fn browser_layout_requires_a_local_index_and_keeps_private_content_out_of_hashes() {
    use explorer_application::cleanup::general::BROWSER;
    let dir = temp();
    let root = dir.path();
    for path in [
        "Chrome/Default/Cache/Cache_Data/index",
        "Chrome/Default/Cache/Cache_Data/0123456789abcdef_0",
        "Chrome/Default/Cache/Cache_Data/notes.txt",
        "Browser/Cache/Cache_Data/1234567890abcdef_0",
        "Firefox/cache2/index",
        "Firefox/cache2/entries/0123456789abcdef0123456789abcdef01234567",
        "Chrome/Default/Cookies",
        "Chrome/Default/Login Data",
        "Chrome/Default/Local Storage/value",
        "Firefox/logins.json",
        "Firefox/places.sqlite",
        "Firefox/sessionstore-backups/data",
        "Profile 3/personal.txt",
        "data.sqlite",
        "id_rsa.tmp",
        "ordinary.txt",
    ] {
        let target = root.join(path);
        fs::create_dir_all(target.parent().unwrap()).unwrap();
        fs::write(target, b"private content").unwrap();
    }
    let mut r = review(root);
    let page = r.list(BROWSER, 0, 0).unwrap();
    assert_eq!(page.count, 2);
    assert_eq!(page.groups, 0);
    assert_eq!(r.analysis.report.sampled, 0);
    assert_eq!(r.analysis.report.hashed, 0);
    assert!(page.skipped >= 6);
    assert!(scope(&root.join("Chrome/Default/Local Storage")).is_err());
    let all = r.list(ALL, 0, 0).unwrap();
    assert_eq!(all.files, 10);
    for row in all.items.iter().filter(|row| row.path != "ordinary.txt") {
        assert!(!row.selectable, "{}", row.path);
        assert!(r.prepare(&[row.index], &|| false).is_err());
        let preview = r
            .preview(row.index, &ThumbnailResources::default(), &|| false)
            .unwrap();
        assert_eq!(
            preview.items[0].excerpt.as_deref(),
            Some("Protected data. Content preview is disabled.")
        );
    }
}

#[test]
fn retention_and_download_guards_apply_before_review_and_at_the_native_boundary() {
    let dir = temp();
    for (i, name) in [
        "fresh.tmp",
        "active.log",
        "setup.part",
        "work.crdownload",
        "draft.pdf.tmp",
        "Downloads/notes.docx",
        "rotated.log.1.gz",
        "aged.temp",
        "Downloads/setup.msi",
        "Downloads/receipt.txt",
    ]
    .iter()
    .enumerate()
    {
        let path = dir.path().join(name);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(&path, name).unwrap();
        if i > 0 {
            age(&path);
        }
    }
    let mut r = review(dir.path());
    for (tag, count) in [
        ("Archived logs", 1),
        ("Aged temporary files", 2),
        ("Installers", 1),
        ("Downloads", 3),
    ] {
        assert_eq!(r.list(tag, 0, 0).unwrap().count, count, "{tag}");
    }
    for row in r.list(ALL, 0, 0).unwrap().items {
        let selectable = matches!(
            row.path.as_str(),
            "rotated.log.1.gz" | "aged.temp" | "Downloads/setup.msi" | "Downloads/receipt.txt"
        );
        assert_eq!(row.selectable, selectable, "{}", row.path);
        assert!(row.caution);
        if !selectable {
            assert!(
                r.folder
                    .scope
                    .check_removal(&r.analysis.report.files[row.index])
                    .is_err()
            );
            assert!(r.prepare(&[row.index], &|| false).is_err());
        } else {
            assert!(r.prepare(&[row.index], &|| false).is_ok(), "{}", row.path);
        }
    }
}

#[test]
fn cleanup_retains_a_working_copy_and_only_counts_independent_extras() {
    let dir = temp();
    let root = dir.path();
    for name in ["vendor", "Backups"] {
        fs::create_dir(root.join(name)).unwrap();
        fs::write(root.join(name).join("copy.txt"), b"same").unwrap();
    }
    fs::write(root.join("working.txt"), b"same").unwrap();
    let mut first = review(root);
    let page = first.list(COPIES, 0, 0).unwrap();
    assert_eq!(page.count, 3);
    assert_eq!(page.estimate.as_deref(), Some("0"));
    for item in page.items {
        assert!(!item.selectable);
        assert!(first.prepare(&[item.index], &|| false).is_err());
    }
    fs::write(root.join("extra.txt"), b"same").unwrap();
    let mut second = review(root);
    let page = second.list(COPIES, 0, 0).unwrap();
    let eligible: Vec<_> = page.items.iter().filter(|i| i.selectable).collect();
    assert_eq!(eligible.len(), 1);
    let item = eligible[0];
    assert!(matches!(
        item.keeper.as_deref(),
        Some("working.txt" | "extra.txt")
    ));
    assert!(second.prepare(&[item.index], &|| false).is_ok());
}

#[test]
fn aged_temporary_pair_cannot_supply_its_own_keeper() {
    let dir = temp();
    for name in ["one.tmp", "two.tmp"] {
        let path = dir.path().join(name);
        fs::write(&path, b"same").unwrap();
        age(&path);
    }
    let mut review = review(dir.path());
    let page = review.list(COPIES, 0, 0).unwrap();
    assert_eq!(page.count, 2);
    for item in page.items {
        assert!(!item.selectable && item.keeper.is_none());
        assert!(review.prepare(&[item.index], &|| false).is_err());
    }
}

#[test]
fn developer_directories_are_opaque_and_never_authorize_a_plan() {
    let dir = temp();
    let root = dir.path();
    let cases = [
        ("target", "Cargo outputs"),
        ("DerivedData", "Xcode builds"),
        ("node_modules", "Node dependencies"),
        ("__pycache__", "Python environments"),
        ("Docker", "Docker storage"),
        ("gradle", "Gradle builds"),
        ("Cellar", "Homebrew packages"),
    ];
    for (name, _) in cases {
        let folder = root.join(name);
        fs::create_dir_all(folder.join("nested")).unwrap();
        fs::write(folder.join("nested/secret"), b"shared").unwrap();
        assert!(scope(&folder).is_err());
        assert!(scope(&folder.join("nested")).is_err());
    }
    fs::create_dir_all(root.join("volumes/data")).unwrap();
    fs::write(root.join("volumes/data/private"), b"shared").unwrap();
    fs::create_dir_all(root.join("ignore/target")).unwrap();
    #[cfg(unix)]
    std::os::unix::fs::symlink(root.join("Docker"), root.join("BuildKit")).unwrap();
    let mut review = review(root);
    assert_eq!(review.analysis.report.files.len(), 0);
    assert_eq!(review.analysis.report.hashed, 0);
    assert_eq!(review.analysis.logical, 0);
    assert_eq!(review.list(EMPTY, 0, 0).unwrap().count, 0);
    assert_eq!(review.list(ALL, 0, 0).unwrap().count, 7);
    for (name, category) in cases {
        let page = review.list(category, 0, 0).unwrap();
        assert_eq!(page.count, 1);
        let item = &page.items[0];
        assert_eq!(item.path, name);
        assert!(!item.selectable);
        assert!(item.reason.contains("24 hours"));
        assert!(review.prepare(&[item.index], &|| false).is_err());
        assert!(
            review
                .preview(item.index, &ThumbnailResources::default(), &|| false)
                .is_err()
        );
    }
    let id = NativePlatform::default()
        .identity(root, &fs::symlink_metadata(root).unwrap())
        .unwrap();
    let folder = Folder::new(
        Scope::for_cleanup(
            root,
            id,
            Policy::new(vec!["TARGET".into(), "ignore".into()], false).unwrap(),
        )
        .unwrap(),
    );
    let analysis = analyze(CleanupMode::Quick, &folder, &|| false, &|_| {}, None).unwrap();
    assert_eq!(analysis.directories.len(), 6);
}
#[test]
fn developer_inputs_and_build_work_are_not_trash_targets() {
    let dir = temp();
    for name in [
        "Dockerfile",
        "src/main.rs",
        "gradle.properties",
        "gradle.lockfile",
        "yarn.lock.tmp",
        "package-lock.json",
        "auth.json",
        "build/output.tmp",
        "docker.raw",
        "source/app.vue",
    ] {
        let file = dir.path().join(name);
        fs::create_dir_all(file.parent().unwrap()).unwrap();
        fs::write(&file, b"same").unwrap();
        age(&file);
    }
    let mut r = review(dir.path());
    let page = r.list(ALL, 0, 0).unwrap();
    assert_eq!(page.files, 10);
    for row in page.items {
        assert!(!row.selectable, "{}", row.path);
        assert!(r.prepare(&[row.index], &|| false).is_err());
        assert!(
            r.folder
                .scope
                .check_removal(&r.analysis.report.files[row.index])
                .is_err()
        );
    }
}

#[test]
fn media_cache_review_never_enters_stores_or_counts_recoverable_bytes() {
    let dir = temp();
    let root = dir.path();
    let cases = [
        ("Travel Smart Previews.lrdata", "Lightroom previews"),
        ("CameraRaw/Cache", "Photoshop and Camera Raw"),
        ("CacheDocuments", "Luminar cache hints"),
        ("Session/CaptureOne/Cache", "Capture One cache"),
        ("PerfectBrowseCache", "ON1 previews"),
        ("Media Cache Files", "Premiere media cache"),
        ("CacheClip", "Resolve render cache"),
        ("Film.fcpcache", "Final Cut generated media"),
    ];
    for (path, _) in cases {
        let folder = root.join(path);
        fs::create_dir_all(folder.join("nested")).unwrap();
        fs::write(folder.join("nested/work"), b"do not read").unwrap();
        assert!(scope(&folder).is_err(), "{path}");
        assert!(scope(&folder.join("nested")).is_err());
    }
    for name in [
        "Original Media",
        "Edit.fcpbundle",
        "Work.cocatalog",
        "Presets",
        "Settings165",
        "ignore/CacheClip",
    ] {
        let path = root.join(name);
        fs::create_dir_all(&path).unwrap();
        fs::write(path.join("work"), b"do not read").unwrap();
    }
    #[cfg(unix)]
    std::os::unix::fs::symlink(root.join("CacheClip"), root.join("Photoshop Cache")).unwrap();
    let mut r = review(root);
    assert_eq!(r.analysis.report.files.len(), 0);
    assert_eq!(r.analysis.logical, 0);
    assert_eq!(r.list(EMPTY, 0, 0).unwrap().count, 0);
    for (path, category) in cases {
        let page = r.list(category, 0, 0).unwrap();
        assert_eq!(page.count, 1, "{path}");
        assert_eq!(page.estimate.as_deref(), Some("0"));
        let item = &page.items[0];
        assert_eq!(item.path, path);
        assert!(!item.selectable);
        assert!(r.prepare(&[item.index], &|| false).is_err());
        assert!(
            r.preview(item.index, &ThumbnailResources::default(), &|| false)
                .is_err()
        );
    }
    assert_eq!(r.list(ALL, 0, 0).unwrap().count, 8);
    let nested = review(&root.join("Session/CaptureOne"));
    assert_eq!(nested.list("Capture One cache", 0, 0).unwrap().count, 1);
}

#[test]
fn preserve_originals_edits_and_project_files_even_when_old() {
    let dir = temp();
    let names = [
        "film.BRAW",
        "shot.IIQ",
        "still.NRW",
        "edit.psb",
        "photo.xmp.tmp",
        "shot.on1",
        "session.cosessiondb",
        "photo.comask",
        "catalog.lrcat",
        "edit.lhzd",
        "preset.costyle",
        "export.prfpset",
        "project.prproj",
        "movie.fcpxml",
        "edit.drp",
        "recording.r3d",
        "Photoshop Temp1234",
        "grade.cube",
    ];
    for name in names {
        let file = dir.path().join(name);
        fs::write(&file, b"same").unwrap();
        age(&file);
    }
    let mut r = review(dir.path());
    let page = r.list(ALL, 0, 0).unwrap();
    assert_eq!(page.files, names.len());
    for item in page.items {
        assert!(!item.selectable, "{}", item.path);
        assert!(r.prepare(&[item.index], &|| false).is_err());
        assert!(
            r.folder
                .scope
                .check_removal(&r.analysis.report.files[item.index])
                .is_err()
        );
    }
}

#[test]
fn steam_cache_requires_same_library_manifest_and_stays_opaque() {
    use explorer_application::cleanup::gaming::SHADERS;
    let dir = temp();
    let root = dir.path();
    for path in [
        "A/steamapps/shadercache/123/log",
        "A/steamapps/shadercache/124/data",
        "A/steamapps/shadercache/125/cache",
        "A/steamapps/shadercache/0123/other",
        "A/steamapps/common/Game/mods/edit",
        "B/steamapps/shadercache/123/data",
        "other/shadercache/123/data",
        "A/steamapps/appmanifest_123.acf",
        "B/steamapps/appmanifest_124.acf",
        "A/steamapps/shadercache/126/data",
    ] {
        let file = root.join(path);
        fs::create_dir_all(file.parent().unwrap()).unwrap();
        fs::write(file, b"same").unwrap();
    }
    fs::write(root.join("A/steamapps/appmanifest_125.acf"), b"").unwrap();
    #[cfg(unix)]
    std::os::unix::fs::symlink(
        root.join("A/steamapps/appmanifest_123.acf"),
        root.join("A/steamapps/appmanifest_126.acf"),
    )
    .unwrap();
    let mut r = review(root);
    let page = r.list(SHADERS, 0, 0).unwrap();
    assert_eq!(page.count, 1);
    assert_eq!(page.items[0].path, "A/steamapps/shadercache/123");
    assert_eq!(page.estimate.as_deref(), Some("0"));
    assert_eq!(r.analysis.report.hashed, 0);
    assert_eq!(r.analysis.report.sampled, 0);
    assert_eq!(page.files, 3);
    assert!(r.prepare(&[page.items[0].index], &|| false).is_err());
    assert!(scope(&root.join("A/steamapps/shadercache/123")).is_err());
    assert_eq!(
        review(&root.join("A/steamapps"))
            .list(SHADERS, 0, 0)
            .unwrap()
            .count,
        1
    );
    let id = NativePlatform::default()
        .identity(root, &fs::symlink_metadata(root).unwrap())
        .unwrap();
    for name in ["shadercache", "123", "APPMANIFEST_123.ACF"] {
        let folder = Folder::new(
            Scope::for_cleanup(root, id, Policy::new(vec![name.into()], false).unwrap()).unwrap(),
        );
        let inventory = analyze(CleanupMode::Quick, &folder, &|| false, &|_| {}, None).unwrap();
        assert!(
            !inventory.rows.iter().any(|row| row.tags.contains(&SHADERS)),
            "{name}"
        );
    }
    let manifest = root.join("A/steamapps/appmanifest_123.acf");
    fs::hard_link(&manifest, root.join("linked.acf")).unwrap();
    assert_eq!(review(root).list(SHADERS, 0, 0).unwrap().count, 0);
    fs::remove_file(manifest).unwrap();
    assert_eq!(review(root).list(SHADERS, 0, 0).unwrap().count, 0);
}

#[test]
fn games_and_communication_protect_offline_data_and_installer_contents() {
    use explorer_application::cleanup::gaming::{INSTALLERS, MEETINGS, THUMBNAILS};
    let dir = temp();
    let root = dir.path();
    for path in [
        "Saves/game.sav",
        "Mods/addon",
        "Workshop/asset",
        "userdata/save",
        "Messages/body",
        "Local Only/attachment",
        "Discord/Thumbnails/preview",
        "Discord/unread/secret",
        "Zoom/meeting/audio.m4a",
        "Zoom/meeting/chat.txt",
        "SteamSetup.exe",
        "clip.zoom",
        "meeting_saved_chat.txt",
        "game.sav.tmp",
    ] {
        let file = root.join(path);
        fs::create_dir_all(file.parent().unwrap()).unwrap();
        fs::write(&file, b"same").unwrap();
        age(&file);
    }
    for path in [
        "Saves",
        "Mods",
        "Workshop",
        "Messages",
        "Discord/unread",
        "Discord/Thumbnails",
        "Zoom/meeting",
    ] {
        assert!(scope(&root.join(path)).is_err(), "{path}");
    }
    let mut r = review(root);
    let page = r.list(ALL, 0, 0).unwrap();
    assert_eq!((page.files, page.count, page.groups), (4, 6, 0));
    assert_eq!(r.analysis.report.sampled, 0);
    for category in [MEETINGS, THUMBNAILS, INSTALLERS] {
        let result = r.list(category, 0, 0).unwrap();
        assert_eq!(result.count, 1);
        assert_eq!(result.estimate.as_deref(), Some("0"));
    }
    for item in page.items {
        assert!(!item.selectable, "{}", item.path);
        assert!(r.prepare(&[item.index], &|| false).is_err());
        if let Some(file) = r.analysis.report.files.get(item.index) {
            assert!(r.folder.scope.check_removal(file).is_err());
            assert!(r.analysis.rows[item.index].metadata_only);
        }
    }
}

#[test]
fn native_maintenance_data_is_outside_cleanup_even_as_a_selected_root() {
    use explorer_application::cleanup_safety::component;
    let dir = temp();
    for name in [
        "Windows.old",
        "WinSxS",
        "SoftwareDistribution",
        "Installer",
        "System Volume Information",
        "WindowsImageBackup",
        "FileHistory",
        "Backups.backupdb",
        "APFS Snapshots",
        "Time Machine",
        "Recovery HD",
        "macOS Install Data",
    ] {
        let folder = dir.path().join(name);
        fs::create_dir_all(folder.join("nested")).unwrap();
        fs::write(folder.join("nested/work.tmp"), b"protected").unwrap();
        assert!(scope(&folder.join("nested")).is_err(), "{name}");
        assert!(component(name).is_err(), "{name}");
    }
    for name in [
        "HIBERFIL.SYS",
        "pagefile.sys.tmp",
        "swapfile.sys",
        "sleepimage",
        "Winre.wim",
        "sleepimage.temp.tmp",
    ] {
        let path = dir.path().join(name);
        fs::write(&path, b"protected").unwrap();
        age(&path);
        assert!(component(name).is_err(), "{name}");
    }
    fs::write(dir.path().join("ordinary.txt"), b"protected").unwrap();
    let r = review(dir.path());
    let page = r.list(ALL, 0, 0).unwrap();
    assert_eq!(page.count, 1);
    assert_eq!(page.items[0].path, "ordinary.txt");
    assert_eq!(r.analysis.report.sampled, 0);
    assert_eq!(r.analysis.report.hashed, 0);
}

#[test]
fn recovery_excludes_protected_and_open_files_and_rechecks_before_preview() {
    let dir = temp();
    let root = dir.path();
    for name in ["copy-a.txt", "copy-b.txt"] {
        fs::write(root.join(name), vec![5u8; 8192]).unwrap();
    }
    fs::write(root.join("draft.jpg"), vec![7u8; 32768]).unwrap();
    fs::write(root.join("busy.txt"), vec![1u8; 65536]).unwrap();
    let held = fs::File::open(root.join("busy.txt")).unwrap();
    let mut review = review_mode(root, CleanupMode::Recovery);
    let page = review.list(ALL, 0, 0).unwrap();
    assert_eq!(page.count, 1);
    let item = &page.items[0];
    assert!(item.selectable && !item.caution && item.keeper.is_some());
    assert_eq!(item.recovery.as_ref().unwrap().verification_bytes, "16384");
    assert!(page.proposal.is_none());
    drop(held);
    let busy = review
        .analysis
        .report
        .files
        .iter()
        .position(|f| f.path == "busy.txt")
        .unwrap();
    assert!(review.prepare(&[busy], &|| false).is_err());
    fs::write(root.join(item.keeper.as_ref().unwrap()), b"changed").unwrap();
    assert!(review.prepare(&[item.index], &|| false).is_err());
    assert!(root.join(&item.path).exists());
}

#[test]
#[ignore = "isolated recovery planner benchmark"]
fn recovery_benchmark() {
    let dir = temp();
    for i in 0..128u32 {
        let mut bytes = vec![1u8; 64 * 1024];
        bytes[..4].copy_from_slice(&(i / 2).to_le_bytes());
        fs::write(dir.path().join(format!("fixture-{i}.txt")), bytes).unwrap();
    }
    let start = Instant::now();
    let review = review_mode(dir.path(), CleanupMode::Recovery);
    let first = review.list(ALL, 0, 0).unwrap();
    let next = review.list(ALL, 0, PAGE).unwrap();
    assert_eq!(
        (first.count, first.items.len(), next.items.len()),
        (64, PAGE, PAGE)
    );
    assert!(
        first
            .items
            .iter()
            .all(|f| next.items.iter().all(|n| f.index != n.index))
    );
    println!(
        "128 files, 8 MiB, scan, rank and two pages {:?}",
        start.elapsed()
    );
    #[cfg(target_os = "macos")]
    println!(
        "Peak process RSS {} bytes",
        explorer_platform::thumbnail::process_usage()
            .unwrap()
            .parent_peak_rss
    );
}

#[test]
fn unknown_activity_blocks_plan_and_a_new_build_invalidates_confirmation() {
    let dir = temp();
    let path = dir.path().join("only.tmp");
    fs::write(&path, b"draft").unwrap();
    age(&path);
    let mut s = review(dir.path());
    let journal = temp();
    let ops = Operations::new(journal.path().into());
    s.activity = Default::default;
    assert!(
        s.list(ALL, 0, 0)
            .unwrap()
            .activity
            .unwrap()
            .deferred
            .is_some()
    );
    assert!(s.prepare(&[0], &|| false).is_err());
    s.activity = super::super::tests::quiet_activity;
    let id = s.prepare(&[0], &|| false).unwrap().proposal.unwrap();
    s.activity = || {
        let mut a = super::super::tests::quiet_activity();
        a.observe("rustc");
        a
    };
    assert!(s.execute(&id, "TRASH", true, &ops, &|| false).is_err());
    assert!(s.plan.is_none());
    assert_eq!(fs::read(path).unwrap(), b"draft");
}
#[test]
fn activity_after_content_verification_stops_a_journaled_move() {
    static CALLS: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);
    let dir = temp();
    let path = dir.path().join("only.tmp");
    fs::write(&path, b"draft").unwrap();
    age(&path);
    let mut s = review(dir.path());
    let journal = temp();
    let ops = Operations::new(journal.path().into());
    let id = s.prepare(&[0], &|| false).unwrap().proposal.unwrap();
    s.activity = || {
        let mut a = super::super::tests::quiet_activity();
        if CALLS.fetch_add(1, Ordering::SeqCst) > 0 {
            a.observe("ffmpeg")
        };
        a
    };
    let result = s.execute(&id, "TRASH", true, &ops, &|| false).unwrap();
    assert!(result.stopped);
    assert_eq!(result.moved, 0);
    assert_eq!(fs::read(path).unwrap(), b"draft");
}
