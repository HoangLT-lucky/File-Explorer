use super::*;
use explorer_application::operations::Native;
use explorer_platform::NativePlatform;
use std::{fs, path::Path};

pub(super) fn quiet_activity() -> explorer_application::cleanup::activity::Activity {
    explorer_application::cleanup::activity::Activity {
        processes: Some(1),
        disk_bytes_per_second: Some(0),
        ..Default::default()
    }
}
fn session(path: &Path) -> Session {
    let id = NativePlatform::default()
        .identity(path, &fs::symlink_metadata(path).unwrap())
        .unwrap();
    let scope = Scope::new(path, id, Policy::new(vec!["skip".into()], false).unwrap()).unwrap();
    let folder = Folder::new(scope);
    let (files, skipped) = folder.list(&|| false).unwrap();
    let mut report = engine::scan(
        &folder,
        files,
        Some(6),
        &Rules::default(),
        &|| false,
        &|_| {},
    )
    .unwrap();
    report.skipped += skipped;
    Session {
        activity: quiet_activity,
        owner: "main".into(),
        snapshot: 1,
        id: token(),
        folder,
        report,
        proposal: None,
    }
}
fn temp() -> tempfile::TempDir {
    tempfile::Builder::new()
        .prefix("duplicates-fixture")
        .tempdir_in(std::env::current_dir().unwrap())
        .unwrap()
}
fn page(s: &mut Session, index: usize) -> DuplicatePage {
    s.page(
        index,
        0,
        1,
        View {
            resources: &ThumbnailResources::default(),
            cancel: &|| false,
            preview: true,
        },
    )
    .unwrap()
}
#[test]
fn real_links_names_and_exclusions_never_offer_trash() {
    let dir = temp();
    let root = dir.path();
    for name in ["one", "two", "skip"] {
        fs::create_dir(root.join(name)).unwrap();
    }
    fs::write(root.join("one/data.txt"), b"alpha").unwrap();
    fs::hard_link(root.join("one/data.txt"), root.join("link")).unwrap();
    fs::write(root.join("two/DATA.txt"), b"bravo").unwrap();
    fs::write(root.join("skip/other.txt"), b"alpha").unwrap();
    #[cfg(unix)]
    std::os::unix::fs::symlink(root, root.join("cycle")).unwrap();
    let mut s = session(root);
    let p = page(&mut s, 0);
    assert_eq!(
        (p.exact, p.similar, p.name, p.links, p.visited),
        (0, 0, 1, 1, 3)
    );
    assert!(p.skipped >= 1 && p.proposal.is_none());
    assert!(p.pair.iter().any(|i| i.excerpt.as_deref() == Some("alpha")));
    assert!(page(&mut s, 1).proposal.is_none());
    assert!(s.report.pair(0, 1, 1).is_err());
    assert!(s.report.pair(0, 0, 4).is_err());
}
#[test]
fn stale_replaced_disconnected_and_unconfirmed_copies_are_preserved() {
    let dir = temp();
    let root = dir.path().join("volume");
    fs::create_dir(&root).unwrap();
    for name in ["a", "b"] {
        fs::write(root.join(name), b"same").unwrap();
    }
    let ops = Operations::new(dir.path().join("journal"));
    let mut s = session(&root);
    let proposal = page(&mut s, 0).proposal.unwrap();
    assert!(s.trash(&proposal, "", &ops, &|| false).is_err());
    assert!(s.trash(&proposal, "TRASH", &ops, &|| false).is_err());
    let p = page(&mut s, 0);
    let target = root.join(&p.pair[1].path);
    fs::write(&target, b"edit").unwrap();
    assert!(
        s.trash(&p.proposal.unwrap(), "TRASH", &ops, &|| false)
            .is_err()
    );
    assert_eq!(fs::read(&target).unwrap(), b"edit");
    fs::write(&target, b"same").unwrap();
    let mut s = session(&root);
    let proposal = page(&mut s, 0).proposal.unwrap();
    fs::rename(&target, dir.path().join("held")).unwrap();
    fs::write(&target, b"same").unwrap();
    assert!(s.trash(&proposal, "TRASH", &ops, &|| false).is_err());
    let mut s = session(&root);
    let proposal = page(&mut s, 0).proposal.unwrap();
    fs::rename(&root, dir.path().join("offline")).unwrap();
    assert!(s.trash(&proposal, "TRASH", &ops, &|| false).is_err());
    assert!(s.folder.list(&|| false).is_err());
    for name in ["a", "b"] {
        assert_eq!(
            fs::read(dir.path().join("offline").join(name)).unwrap(),
            b"same"
        );
    }
}
#[test]
fn modified_keeper_blocks_journaled_trash() {
    let dir = temp();
    let root = dir.path();
    for name in ["a", "b"] {
        fs::write(root.join(name), b"same").unwrap();
    }
    let mut s = session(root);
    let p = page(&mut s, 0);
    fs::write(root.join(&p.pair[0].path), b"edit").unwrap();
    let journal = temp();
    let ops = Operations::new(journal.path().into());
    assert!(
        s.trash(&p.proposal.unwrap(), "TRASH", &ops, &|| false)
            .is_err()
    );
    assert_eq!(fs::read(root.join(&p.pair[1].path)).unwrap(), b"same");
}

#[test]
#[ignore = "local filesystem and BLAKE3 benchmark"]
fn duplicate_benchmark() {
    let dir = temp();
    let mut data = vec![0u8; 128 * 1024];
    for n in 0..1024u32 {
        let key = if n < 512 { n / 2 } else { n };
        data[..4].copy_from_slice(&key.to_le_bytes());
        fs::write(dir.path().join(format!("{n}.bin")), &data).unwrap();
    }
    let start = Instant::now();
    let s = session(dir.path());
    let elapsed = start.elapsed();
    assert_eq!(s.report.groups.len(), 256);
    assert_eq!((s.report.sampled, s.report.hashed), (1024, 512));
    #[cfg(target_os = "macos")]
    println!(
        "Peak process RSS {} bytes",
        explorer_platform::thumbnail::process_usage()
            .unwrap()
            .parent_peak_rss
    );
    println!("1024 files, 128 MiB, 256 duplicate pairs, elapsed {elapsed:?}");
}

#[cfg(target_os = "macos")]
#[test]
fn decoded_bitmaps_match_at_different_resolutions_but_not_reversed_gradients() {
    let dir = temp();
    for (name, scale, reverse) in [
        ("original.bmp", 2u32, false),
        ("small.bmp", 1, false),
        ("different.bmp", 1, true),
    ] {
        let (w, h) = (36 * scale, 32 * scale);
        let mut bmp = b"BM".to_vec();
        bmp.extend((54 + w * h * 3).to_le_bytes());
        bmp.extend([0; 4]);
        bmp.extend(54u32.to_le_bytes());
        bmp.extend(40u32.to_le_bytes());
        bmp.extend(w.to_le_bytes());
        bmp.extend(h.to_le_bytes());
        bmp.extend(1u16.to_le_bytes());
        bmp.extend(24u16.to_le_bytes());
        bmp.resize(54, 0);
        for n in 0..w * h {
            let intensity = ((n % w) * 240 / w) as u8;
            bmp.extend([if reverse { 240 - intensity } else { intensity }; 3]);
        }
        fs::write(dir.path().join(name), bmp).unwrap();
    }
    let mut s = session(dir.path());
    let p = page(&mut s, 0);
    assert_eq!((p.exact, p.similar, p.name, p.skipped), (0, 1, 0, 0));
    assert_eq!(p.distance, Some(0));
    assert!(p.proposal.is_none());
    assert!(
        p.pair
            .iter()
            .all(|i| i.picture.is_some() && i.path != "different.bmp")
    );
}

#[test]
fn protected_exact_copies_cannot_bypass_cleanup_through_comparison_or_executor() {
    let dir = temp();
    for name in ["one.sqlite", "two.sqlite"] {
        fs::write(dir.path().join(name), b"private").unwrap();
    }
    let mut s = session(dir.path());
    let p = page(&mut s, 0);
    assert_eq!(p.exact, 1);
    assert!(p.proposal.is_none());
    let journal = temp();
    let ops = Operations::new(journal.path().into());
    let result = ops.trash_verified("main", &s.folder.scope, &s.report.files[0], "dup", &|| {
        panic!("protected item reached content verification")
    });
    assert!(result.is_err());
    assert!(!journal.path().join("operations.sqlite3").exists());
    assert!(dir.path().join("one.sqlite").exists() && dir.path().join("two.sqlite").exists());
}

#[test]
fn protected_pairs_are_advisory_in_both_directions_and_nested_scopes() {
    for parent in ["Backups", "vendor", "deps"] {
        let dir = temp();
        let root = dir.path();
        let folder = root.join(parent);
        fs::create_dir(&folder).unwrap();
        fs::write(root.join("original.txt"), b"same").unwrap();
        fs::write(folder.join("copy.txt"), b"same").unwrap();
        let mut s = session(root);
        let result = page(&mut s, 0);
        assert_eq!(result.exact, 1);
        assert_eq!(result.pair[0].path, "original.txt");
        assert!(result.proposal.is_none() && result.blocked_reason.is_some());
        let swapped = s
            .page(
                0,
                1,
                0,
                View {
                    resources: &ThumbnailResources::default(),
                    cancel: &|| false,
                    preview: false,
                },
            )
            .unwrap();
        assert!(swapped.proposal.is_none() && swapped.blocked_reason.is_some());
        assert!(s.proposal.is_none());
        fs::write(folder.join("another.txt"), b"same").unwrap();
        let mut nested = session(&folder);
        let p = page(&mut nested, 0);
        assert!(p.proposal.is_none() && p.blocked_reason.is_some());
        assert_eq!(fs::read(root.join("original.txt")).unwrap(), b"same");
    }
}

#[test]
fn comparison_remains_readable_but_unknown_activity_vetoes_trash() {
    let dir = temp();
    for name in ["a", "b"] {
        fs::write(dir.path().join(name), b"same").unwrap();
    }
    let mut s = session(dir.path());
    let proposal = page(&mut s, 0).proposal.unwrap();
    s.activity = Default::default;
    let journal = temp();
    let ops = Operations::new(journal.path().into());
    assert!(s.trash(&proposal, "TRASH", &ops, &|| false).is_err());
    let blocked = page(&mut s, 0);
    assert_eq!(blocked.pair.len(), 2);
    assert!(blocked.blocked_reason.unwrap().contains("unknown"));
    assert!(blocked.proposal.is_none());
}
