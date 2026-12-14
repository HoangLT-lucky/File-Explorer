use super::*;
use explorer_application::{
    cleanup::{COPIES, EMPTY},
    operations::Native,
};
use explorer_platform::NativePlatform;
use std::{fs, path::Path};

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
    let folder = Folder::new(scope(root).unwrap());
    let analysis = analyze(&folder, &|| false, &|_| {}).unwrap();
    Review {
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
        (8, 9, 0, 13)
    );
    for c in page.categories.iter().skip(1).filter(|c| c.name != COPIES) {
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
    assert!(analyze(&s.folder, &|| true, &|_| {}).is_err());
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
