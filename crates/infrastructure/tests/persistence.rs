use explorer_domain::{platform::NativePath, storage::*};
use explorer_infrastructure::{
    cache::*,
    storage::{Database, worker::StorageWorker},
};
use std::{sync::Arc, time::Duration};
fn record(key: &str) -> Record {
    Record {
        key: key.into(),
        payload_version: 1,
        json: r#"{"rating":4,"value":"local"}"#.into(),
        path: Some(NativePath::Unix(vec![b'/', 255])),
        revision: 0,
        updated_at: 0,
    }
}
fn put(collection: Collection, key: &str) -> Mutation {
    Mutation::Put {
        collection,
        record: record(key),
        expected_revision: None,
    }
}
fn limit(entries: usize) -> CacheLimit {
    CacheLimit {
        entries,
        bytes: 4096,
        ttl: Duration::from_secs(60),
    }
}
#[test]
fn all_collections_survive_restart_and_native_paths_round_trip() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("state.db");
    let db = Database::open(&path).unwrap();
    db.apply(
        &Collection::ALL
            .into_iter()
            .map(|c| put(c, "first"))
            .collect::<Vec<_>>(),
    )
    .unwrap();
    let mut windows = record("windows");
    windows.path = Some(NativePath::Windows(vec![0xd800, 0x5c, 0x1234]));
    db.apply(&[Mutation::Put {
        collection: Collection::Bookmarks,
        record: windows.clone(),
        expected_revision: None,
    }])
    .unwrap();
    drop(db);
    let db = Database::open(&path).unwrap();
    for c in Collection::ALL {
        let stored = db.get(c, "first").unwrap().unwrap();
        assert_eq!(stored.path, record("first").path);
        assert_eq!(stored.revision, 1);
    }
    assert_eq!(
        db.get(Collection::Bookmarks, "windows")
            .unwrap()
            .unwrap()
            .path,
        windows.path
    );
    assert_eq!(
        db.list(Collection::Bookmarks, "first", 1).unwrap()[0].key,
        "windows"
    );
    assert!(db.list(Collection::Bookmarks, "", 1001).is_err());
    db.integrity_check().unwrap();
    let connection = rusqlite::Connection::open(path).unwrap();
    assert_eq!(
        connection
            .query_row("PRAGMA journal_mode", [], |r| r.get::<_, String>(0))
            .unwrap(),
        "wal"
    );
}
#[test]
fn conflicts_and_invalid_payload_roll_back_entire_batch() {
    let temp = tempfile::tempdir().unwrap();
    let db = Database::open(&temp.path().join("state.db")).unwrap();
    db.apply(&[put(Collection::Favorites, "existing")]).unwrap();
    assert_eq!(
        db.apply(&[
            put(Collection::Tags, "rolled-back"),
            put(Collection::Favorites, "existing")
        ]),
        Err(StorageError::Conflict)
    );
    assert!(db.get(Collection::Tags, "rolled-back").unwrap().is_none());
    let mut invalid = record("bad");
    invalid.json = "not json".into();
    assert!(
        db.apply(&[
            put(Collection::Tags, "also-rolled-back"),
            Mutation::Put {
                collection: Collection::Tags,
                record: invalid,
                expected_revision: None
            }
        ])
        .is_err()
    );
    assert!(
        db.get(Collection::Tags, "also-rolled-back")
            .unwrap()
            .is_none()
    );
    db.apply(&[Mutation::Put {
        collection: Collection::Favorites,
        record: record("existing"),
        expected_revision: Some(1),
    }])
    .unwrap();
    assert_eq!(
        db.get(Collection::Favorites, "existing")
            .unwrap()
            .unwrap()
            .revision,
        2
    );
    assert_eq!(
        db.apply(&[Mutation::Delete {
            collection: Collection::Favorites,
            key: "existing".into(),
            expected_revision: 1
        }]),
        Err(StorageError::Conflict)
    );
}
#[test]
fn backup_includes_wal_and_recovery_preserves_original() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("state.db");
    let backup = temp.path().join("backup.db");
    let db = Database::open(&path).unwrap();
    db.apply(&[put(Collection::WorkspaceLayouts, "layout")])
        .unwrap();
    db.backup(&backup).unwrap();
    assert!(db.backup(&backup).is_err());
    drop(db);
    std::fs::write(&path, b"damaged database").unwrap();
    assert!(Database::open(&path).is_err());
    let recovered = Database::recover(&backup, &temp.path().join("recovered.db")).unwrap();
    assert!(
        recovered
            .get(Collection::WorkspaceLayouts, "layout")
            .unwrap()
            .is_some()
    );
    assert_eq!(std::fs::read(&path).unwrap(), b"damaged database");
    assert!(Database::recover(&path, &temp.path().join("invalid.db")).is_err());
}
#[test]
fn reject_future_schema_and_changed_migration_history() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("state.db");
    drop(Database::open(&path).unwrap());
    let connection = rusqlite::Connection::open(&path).unwrap();
    connection
        .execute(
            "UPDATE schema_migrations SET checksum='tampered' WHERE version=1",
            [],
        )
        .unwrap();
    drop(connection);
    assert!(matches!(
        Database::open(&path),
        Err(StorageError::Incompatible)
    ));
    let future = temp.path().join("future.db");
    let c = rusqlite::Connection::open(&future).unwrap();
    c.execute_batch("PRAGMA user_version=999;").unwrap();
    drop(c);
    assert!(matches!(
        Database::open(&future),
        Err(StorageError::Incompatible)
    ));
}
#[test]
fn concurrent_connections_cannot_lose_updates() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("state.db");
    let db = Database::open(&path).unwrap();
    db.apply(&[put(Collection::UserPreferences, "theme")])
        .unwrap();
    let other = Database::open(&path).unwrap();
    let a = std::thread::spawn(move || {
        db.apply(&[Mutation::Put {
            collection: Collection::UserPreferences,
            record: record("theme"),
            expected_revision: Some(1),
        }])
    });
    let b = std::thread::spawn(move || {
        other.apply(&[Mutation::Put {
            collection: Collection::UserPreferences,
            record: record("theme"),
            expected_revision: Some(1),
        }])
    });
    let results = [a.join().unwrap(), b.join().unwrap()];
    assert_eq!(results.iter().filter(|r| r.is_ok()).count(), 1);
}
#[test]
fn memory_lru_limits_ttl_generation_and_stats() {
    let mut cache = MemoryCache::new(limit(2));
    for key in [b"a", b"b"] {
        cache.put(key.to_vec(), b"v1".to_vec(), Arc::from(&b"value"[..]));
    }
    assert!(cache.get(b"a", b"v1").is_some());
    cache.put(b"c".to_vec(), b"v1".to_vec(), Arc::from(&b"value"[..]));
    assert!(cache.get(b"b", b"v1").is_none());
    assert!(cache.get(b"a", b"v2").is_none());
    assert_eq!(cache.stats().evictions, 1);
    assert_eq!(cache.stats().hit_rate(), 1.0 / 3.0);
    cache.set_limit(CacheLimit {
        entries: 1,
        bytes: 1,
        ttl: Duration::ZERO,
    });
    cache.put(vec![1], vec![], Arc::from(&b"huge"[..]));
    assert_eq!(cache.stats().entries, 0);
    cache.set_limit(CacheLimit {
        ttl: Duration::ZERO,
        ..limit(2)
    });
    cache.put(vec![1], vec![], Arc::from(&b"small"[..]));
    assert!(cache.get(&[1], &[]).is_none());
}
#[test]
fn disk_restart_lru_corruption_and_tier_promotion() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("cache.db");
    let mut cache = DiskThumbnailCache::open(&path, limit(2)).unwrap();
    cache.put(b"a", b"v1", b"image-a").unwrap();
    cache.put(b"b", b"v1", b"image-b").unwrap();
    assert!(cache.get(b"a", b"v1").unwrap().is_some());
    cache.put(b"c", b"v1", b"image-c").unwrap();
    assert!(cache.get(b"b", b"v1").unwrap().is_none());
    drop(cache);
    let mut manager = CacheManager::open(
        &path,
        CacheConfig {
            disk: limit(2),
            ..Default::default()
        },
    )
    .unwrap();
    assert!(manager.thumbnail(b"a", b"v1").unwrap().is_some());
    assert!(manager.thumbnail(b"a", b"v1").unwrap().is_some());
    assert_eq!(manager.thumbnails.stats().hits, 1);
    manager.invalidate(b"a").unwrap();
    assert!(manager.thumbnail(b"a", b"v1").unwrap().is_none());
    drop(manager);
    let c = rusqlite::Connection::open(&path).unwrap();
    c.execute("UPDATE thumbnails SET payload=x'00' WHERE key=x'63'", [])
        .unwrap();
    drop(c);
    let mut cache = DiskThumbnailCache::open(&path, limit(2)).unwrap();
    assert!(cache.get(b"c", b"v1").unwrap().is_none());
    assert_eq!(cache.stats().corruptions, 1);
    drop(cache);
    std::fs::write(&path, b"corrupted cache").unwrap();
    let cache = DiskThumbnailCache::open(&path, limit(2)).unwrap();
    assert_eq!(cache.stats().corruptions, 1);
    assert_eq!(cache.stats().entries, 0);
}
#[test]
fn worker_persists_and_survives_failed_requests() {
    let temp = tempfile::tempdir().unwrap();
    let worker = StorageWorker::start(
        temp.path().join("data"),
        temp.path().join("cache"),
        Default::default(),
    )
    .unwrap();
    worker
        .submit(|s| s.database.apply(&[put(Collection::SavedSearches, "query")]))
        .unwrap()
        .recv()
        .unwrap()
        .unwrap();
    let result = worker
        .submit::<()>(|_| panic!("isolated request panic"))
        .unwrap()
        .recv()
        .unwrap();
    assert_eq!(result, Err(StorageError::Unavailable));
    assert!(
        worker
            .submit(|s| s.database.get(Collection::SavedSearches, "query"))
            .unwrap()
            .recv()
            .unwrap()
            .unwrap()
            .is_some()
    );
    drop(worker);
}

#[test]
fn disk_cache_has_exclusive_ownership_and_releases_it_on_drop() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("cache.db");
    let cache = DiskThumbnailCache::open(&path, limit(2)).unwrap();
    assert!(matches!(
        DiskThumbnailCache::open(&path, limit(2)),
        Err(StorageError::Busy)
    ));
    drop(cache);
    assert!(DiskThumbnailCache::open(&path, limit(2)).is_ok());
}

#[test]
fn storage_queue_applies_backpressure_without_dropping_accepted_work() {
    let temp = tempfile::tempdir().unwrap();
    let worker = StorageWorker::start(
        temp.path().join("data"),
        temp.path().join("cache"),
        Default::default(),
    )
    .unwrap();
    let (started_send, started_receive) = std::sync::mpsc::channel();
    let (release_send, release_receive) = std::sync::mpsc::channel();
    let first = worker
        .submit(move |_| {
            started_send.send(()).unwrap();
            release_receive.recv().unwrap();
            Ok(())
        })
        .unwrap();
    started_receive.recv().unwrap();
    let replies: Vec<_> = (0..64)
        .map(|_| worker.submit(|_| Ok(())).unwrap())
        .collect();
    assert!(matches!(worker.submit(|_| Ok(())), Err(StorageError::Busy)));
    release_send.send(()).unwrap();
    first.recv().unwrap().unwrap();
    for reply in replies {
        reply.recv().unwrap().unwrap();
    }
}
#[test]
fn invalid_ratings_and_oversized_batches_are_rejected() {
    let temp = tempfile::tempdir().unwrap();
    let db = Database::open(&temp.path().join("state.db")).unwrap();
    for json in [
        r#"{"rating":6}"#,
        r#"{"rating":"5"}"#,
        r#"{}"#,
        r#"{"rating":2.5}"#,
    ] {
        let mut value = record("rating");
        value.json = json.into();
        assert!(
            db.apply(&[Mutation::Put {
                collection: Collection::Ratings,
                record: value,
                expected_revision: None
            }])
            .is_err()
        );
    }
    assert!(
        db.apply(
            &(0..1001)
                .map(|i| put(Collection::Tags, &i.to_string()))
                .collect::<Vec<_>>()
        )
        .is_err()
    );
    assert!(db.list(Collection::Tags, "", 1).unwrap().is_empty());
}
#[test]
fn large_pages_stop_at_byte_budget_and_resume_without_skipping_rows() {
    let temp = tempfile::tempdir().unwrap();
    let db = Database::open(&temp.path().join("state.db")).unwrap();
    for batch in 0..2 {
        let mutations: Vec<_> = (0..9)
            .map(|i| {
                let mut value = record(&format!("{:03}", batch * 9 + i));
                value.json = format!("\"{}\"", "a".repeat(1024 * 1024 - 2));
                Mutation::Put {
                    collection: Collection::FileMetadata,
                    record: value,
                    expected_revision: None,
                }
            })
            .collect();
        db.apply(&mutations).unwrap();
    }
    let page = db.list(Collection::FileMetadata, "", 1000).unwrap();
    assert!(page.len() < 18);
    assert!(!page.is_empty());
    let remaining = db
        .list(Collection::FileMetadata, &page.last().unwrap().key, 1000)
        .unwrap();
    assert_eq!(page.len() + remaining.len(), 18);
}

#[test]
fn storage_history_retains_100_and_survives_restart_without_losing_on_failed_insert() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("history.sqlite3");
    let db = Database::open(&path).unwrap();
    for i in 0..105 {
        let entry = record(&format!("{:020}", 1000 - i));
        db.record_scan_history(entry).unwrap();
    }
    let before = db.list(Collection::StorageScanHistory, "", 1000).unwrap();
    assert_eq!(before.len(), 100);
    assert_eq!(before[0].key, format!("{:020}", 896));
    assert_eq!(before.last().unwrap().key, format!("{:020}", 995));
    let mut bad = record("bad");
    bad.json = "broken".into();
    assert!(db.record_scan_history(bad).is_err());
    assert_eq!(
        db.list(Collection::StorageScanHistory, "", 1000).unwrap(),
        before
    );
    drop(db);
    let reopened = Database::open(&path).unwrap();
    assert_eq!(
        reopened
            .list(Collection::StorageScanHistory, "", 1000)
            .unwrap(),
        before
    );
}
#[test]
fn storage_handles_do_not_keep_worker_alive_after_owner_drop() {
    let temp = tempfile::tempdir().unwrap();
    let worker = StorageWorker::start(
        temp.path().join("data"),
        temp.path().join("cache"),
        Default::default(),
    )
    .unwrap();
    let handle = worker.handle().unwrap();
    assert!(
        handle
            .submit(|s| s.database.integrity_check())
            .unwrap()
            .recv()
            .unwrap()
            .is_ok()
    );
    drop(worker);
    assert!(matches!(
        handle.submit(|s| s.database.integrity_check()),
        Err(StorageError::Unavailable)
    ));
}

#[test]
fn monitoring_invalidates_observations_but_preserves_user_records() {
    let temp = tempfile::tempdir().unwrap();
    let worker = StorageWorker::start(
        temp.path().join("data"),
        temp.path().join("cache"),
        Default::default(),
    )
    .unwrap();
    worker
        .submit(|s| {
            use Collection::*;
            s.database.apply(&[
                put(SearchIndexState, "search"),
                put(FileMetadata, "file"),
                put(ThumbnailMetadata, "thumb"),
                put(Tags, "tag"),
            ])?;
            let key = &[b'/', 255];
            s.caches
                .put_thumbnail(key, b"v1", Arc::from(&b"image"[..]))?;
            s.caches
                .put_thumbnail(b"other", b"v1", Arc::from(&b"image"[..]))?;
            s.invalidate_changes(Some(vec![NativePath::Unix(key.to_vec())]))?;
            assert!(s.caches.thumbnail(key, b"v1")?.is_none());
            assert!(s.caches.thumbnail(b"other", b"v1")?.is_some());
            for (c, k) in [
                (SearchIndexState, "search"),
                (FileMetadata, "file"),
                (ThumbnailMetadata, "thumb"),
            ] {
                assert!(s.database.get(c, k)?.is_none());
            }
            s.invalidate_changes(None)?;
            assert!(s.caches.thumbnail(b"other", b"v1")?.is_none());
            assert!(s.database.get(Tags, "tag")?.is_some());
            Ok(())
        })
        .unwrap()
        .recv()
        .unwrap()
        .unwrap();
}

#[test]
fn worker_drains_writes_and_recovers_corruption_without_replacing_original() {
    let temp = tempfile::tempdir().unwrap();
    let data = temp.path().join("profile");
    let cache = temp.path().join("cache");
    let start = || StorageWorker::start(data.clone(), cache.clone(), Default::default()).unwrap();
    let worker = start();
    let receipt = worker
        .submit(|s| {
            s.database
                .write_session_bundle(r#"{"main":{"tabs":["Work"]}}"#.into())
        })
        .unwrap();
    worker.shutdown().unwrap();
    receipt.recv().unwrap().unwrap();
    assert!(worker.handle().is_err());
    let primary = data.join("state.sqlite3");
    std::fs::write(&primary, b"broken").unwrap();
    std::fs::write(cache.join("thumbnails.sqlite3"), b"broken").unwrap();
    std::fs::write(data.join("unclean"), b"").unwrap();
    let worker = start();
    let (report, json) = worker
        .submit(|s| Ok((s.recovery, s.database.read_session_bundle()?)))
        .unwrap()
        .recv()
        .unwrap()
        .unwrap();
    assert!(report.unclean && report.restored_backup);
    assert_eq!(report.cache_repairs, 1);
    assert!(json.unwrap().contains("Work"));
    assert_eq!(std::fs::read(&primary).unwrap(), b"broken");
    assert!(matches!(
        start().submit(|_| Ok(())).unwrap().recv().unwrap(),
        Err(StorageError::Busy)
    ));
    worker.shutdown().unwrap();
    let worker = start();
    let (report, json) = worker
        .submit(|s| Ok((s.recovery, s.database.read_session_bundle()?)))
        .unwrap()
        .recv()
        .unwrap()
        .unwrap();
    assert!(!report.unclean && !report.restored_backup);
    assert!(json.unwrap().contains("Work"));
}

#[test]
fn missing_or_corrupt_backup_never_resets_user_state() {
    let temp = tempfile::tempdir().unwrap();
    let dir = temp.path();
    let original = dir.join("state.sqlite3");
    std::fs::write(&original, b"bad").unwrap();
    for bad in [None, Some(b"bad".as_slice()), Some(b"".as_slice())] {
        if let Some(bytes) = bad {
            std::fs::write(dir.join("last-good.sqlite3"), bytes).unwrap();
        }
        let worker =
            StorageWorker::start(dir.into(), dir.join("cache"), Default::default()).unwrap();
        assert!(worker.submit(|_| Ok(())).unwrap().recv().unwrap().is_err());
        assert_eq!(std::fs::read(&original).unwrap(), b"bad");
        assert!(!dir.join("state.current").exists());
    }
}

#[test]
fn abrupt_exit_keeps_saved_windows_and_unresolved_journal_across_clean_restarts() {
    use explorer_application::operations::Journal;
    use explorer_infrastructure::journal::OperationJournal;
    use std::{fs, path::Path, process::Command};

    const CHILD: &str = "EXPLORER_TEST_CHECKPOINT_CHILD";
    const SESSION: &str = r#"{"main":{"tabs":["A"]},"workspace-2":{"tabs":["B"]}}"#;
    let start = |root: &Path| {
        StorageWorker::start(root.join("profile"), root.join("cache"), Default::default()).unwrap()
    };
    if std::env::var_os(CHILD).is_some() {
        let root = std::env::current_dir().unwrap();
        let worker = start(&root);
        worker
            .submit(|s| s.database.write_session_bundle(SESSION.into()))
            .unwrap()
            .recv()
            .unwrap()
            .unwrap();
        let mut journal = OperationJournal::open(&root.join("profile")).unwrap();
        let source = root.join("source");
        let stage = root.join(".explorer-test-partial");
        journal
            .record(
                "copy",
                0,
                "planned Copy",
                &[&source, &root.join("destination")],
            )
            .unwrap();
        journal
            .record("copy", 0, "staging", &[&source, &stage])
            .unwrap();
        fs::write(stage, b"partial").unwrap();
        // Skip worker shutdown and all journal destructors in the child.
        std::process::exit(73);
    }

    let temp = tempfile::tempdir().unwrap();
    let root = temp.path();
    fs::write(root.join("source"), b"original").unwrap();
    let child = Command::new(std::env::current_exe().unwrap())
        .current_dir(root)
        .env(CHILD, "1")
        .args([
            "--exact",
            "abrupt_exit_keeps_saved_windows_and_unresolved_journal_across_clean_restarts",
        ])
        .output()
        .unwrap();
    assert_eq!(child.status.code(), Some(73), "{child:?}");
    for unclean in [true, false, false] {
        let worker = start(root);
        let (report, session) = worker
            .submit(|s| Ok((s.recovery, s.database.read_session_bundle()?)))
            .unwrap()
            .recv()
            .unwrap()
            .unwrap();
        assert_eq!(report.unclean, unclean);
        assert_eq!(report.interrupted, Some(1));
        assert_eq!(session.as_deref(), Some(SESSION));
        worker.shutdown().unwrap();
        assert_eq!(fs::read(root.join("source")).unwrap(), b"original");
        assert_eq!(
            fs::read(root.join(".explorer-test-partial")).unwrap(),
            b"partial"
        );
        assert!(!root.join("destination").exists());
    }
}

#[test]
fn history_restores_a_v2_snapshot_and_drains_writes_before_shutdown() {
    let temp = tempfile::tempdir().unwrap();
    let data = temp.path().join("profile");
    std::fs::create_dir(&data).unwrap();
    let backup = data.join("last-good.sqlite3");
    let db = Database::open(&backup).unwrap();
    db.write_session_bundle(r#"{"main":{"tabs":["Before upgrade"]}}"#.into())
        .unwrap();
    drop(db);
    rusqlite::Connection::open(&backup).unwrap()
        .execute_batch("DROP TABLE activity_history; DELETE FROM schema_migrations WHERE version=3; PRAGMA user_version=2;").unwrap();
    let primary = data.join("state.sqlite3");
    std::fs::write(&primary, b"broken").unwrap();
    let start = || {
        StorageWorker::start(data.clone(), temp.path().join("cache"), Default::default()).unwrap()
    };
    let worker = start();
    let restored = worker
        .submit(|state| {
            assert!(state.recovery.restored_backup);
            assert!(
                state
                    .database
                    .read_session_bundle()?
                    .unwrap()
                    .contains("Before upgrade")
            );
            assert!(state.database.activity_history()?.is_empty());
            Ok(())
        })
        .unwrap();
    restored.recv().unwrap().unwrap();
    drop(
        worker
            .submit(|state| state.database.record_activity("{}"))
            .unwrap(),
    );
    worker.shutdown().unwrap();
    let worker = start();
    let events = worker
        .submit(|state| state.database.activity_history())
        .unwrap()
        .recv()
        .unwrap()
        .unwrap();
    assert_eq!(events, ["{}"]);
    assert_eq!(std::fs::read(primary).unwrap(), b"broken");
    worker.shutdown().unwrap();
}
