use super::*;
use tempfile::TempDir;
fn limits() -> Limits {
    Limits {
        entries: 1000,
        depth: 16,
        member: 128 * MIB,
        total: 256 * MIB,
        ratio: 200,
        seconds: 180,
    }
}
fn job<'a>(dir: &TempDir, password: &'a str) -> Job<'a> {
    Job::new(
        dir.path(),
        inspect(dir.path()).unwrap().object_id.unwrap(),
        limits(),
        password,
        &|| false,
        &|_| {},
    )
    .unwrap()
}
fn input(dir: &TempDir, name: &str) -> Input {
    Input {
        name: name.into(),
        meta: inspect(&dir.path().join(name)).unwrap(),
    }
}
#[test]
fn roundtrip() {
    for format in [
        Format::Tar,
        Format::TarGz,
        Format::Zip,
        Format::Seven,
        Format::Gzip,
    ] {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        fs::create_dir_all(root.join("folder/empty")).unwrap();
        fs::write(root.join("folder/ü.txt"), "one").unwrap();
        fs::write(root.join("two"), "two").unwrap();
        let mut files = vec![input(&dir, "two")];
        let gzip = format == Format::Gzip;
        if !gzip {
            files.push(input(&dir, "folder"))
        }
        let j = job(&dir, "");
        let dest = j.create(files, "round", format, 1, false).unwrap();
        let archive = input(&dir, &dest);
        let tree = j.browse(&archive).unwrap();
        let mut text = String::new();
        j.preview(&archive, &tree, "two")
            .unwrap()
            .read_to_string(&mut text)
            .unwrap();
        assert_eq!(text, "two");
        j.extract(&archive, &tree, Some(&["two".into()]), "chosen", false)
            .unwrap();
        assert!(!root.join("chosen/folder").exists());
        assert_eq!(fs::read(root.join("chosen/two")).unwrap(), b"two");
        assert!(j.extract(&archive, &tree, None, "chosen", false).is_err());
        let all = j.extract(&archive, &tree, None, "chosen", true).unwrap();
        assert_eq!(all, "chosen (2)");
        if !gzip {
            assert!(root.join(&all).join("folder/empty").is_dir());
            assert_eq!(
                fs::read(root.join(all).join("folder/ü.txt")).unwrap(),
                b"one"
            );
        }
        let mut bytes = fs::read(root.join(&dest)).unwrap();
        bytes.truncate(bytes.len() / 2);
        fs::write(root.join(&dest), bytes).unwrap();
        assert!(j.browse(&input(&dir, &dest)).is_err(), "{format:?}");
    }
}
#[test]
fn encrypted() {
    for format in [Format::Zip, Format::Seven] {
        let d = tempfile::tempdir().unwrap();
        fs::write(d.path().join("file"), "secret data").unwrap();
        let j = job(&d, "páss");
        let dest = j
            .create(vec![input(&d, "file")], "secret", format, 1, false)
            .unwrap();
        let archive = input(&d, &dest);
        let tree = j.browse(&archive).unwrap();
        for pw in ["", "wrong"] {
            assert!(
                job(&d, pw)
                    .extract(&archive, &tree, None, "fail", false)
                    .is_err()
            );
            assert!(!d.path().join("fail").exists())
        }
        j.extract(&archive, &tree, None, "ok", false).unwrap();
        assert_eq!(fs::read(d.path().join("ok/file")).unwrap(), b"secret data");
    }
}
fn zip_fixture(d: &TempDir, names: &[&str]) {
    let mut w = zip::ZipWriter::new(File::create(d.path().join("evil.zip")).unwrap());
    for name in names {
        let opt = zip::write::SimpleFileOptions::default()
            .compression_method(zip::CompressionMethod::Stored);
        if *name == "link" {
            w.add_symlink("link", "../target", opt).unwrap()
        } else {
            w.start_file(name, opt).unwrap();
            w.write_all(b"fixture").unwrap()
        }
    }
    w.finish().unwrap();
}
#[test]
fn hostile_zip() {
    let d = tempfile::tempdir().unwrap();
    for names in [
        &["../outside"][..],
        &["/absolute"],
        &["C:/a"],
        &["x\\..\\y"],
        &["A", "a"],
        &["dir", "dir/file"],
        &["link"],
        &["aux.txt"],
        &["x:stream"],
    ] {
        zip_fixture(&d, names);
        assert!(
            job(&d, "").browse(&input(&d, "evil.zip")).is_err(),
            "{names:?}"
        );
    }
    zip_fixture(&d, &["good", "second"]);
    let j = job(&d, "");
    let t = j.browse(&input(&d, "evil.zip")).unwrap();
    let mut bytes = fs::read(d.path().join("evil.zip")).unwrap();
    let i = bytes.windows(7).rposition(|w| w == b"fixture").unwrap();
    bytes[i] ^= 1;
    fs::write(d.path().join("evil.zip"), bytes).unwrap();
    assert!(
        j.extract(&input(&d, "evil.zip"), &t, None, "publish", false)
            .is_err()
    );
    assert_eq!(fs::read_dir(d.path()).unwrap().count(), 1);
}
#[test]
fn tar_links_and_oversize() {
    let d = tempfile::tempdir().unwrap();
    for kind in [
        tar::EntryType::Symlink,
        tar::EntryType::Link,
        tar::EntryType::Fifo,
        tar::EntryType::Regular,
    ] {
        let mut h = tar::Header::new_gnu();
        h.set_path("target").unwrap();
        h.set_entry_type(kind);
        h.set_size(if kind.is_file() { u64::MAX } else { 0 });
        h.set_cksum();
        let mut bytes = h.as_bytes().to_vec();
        bytes.resize(1536, 0);
        fs::write(d.path().join("bad.tar"), bytes).unwrap();
        assert!(job(&d, "").browse(&input(&d, "bad.tar")).is_err());
    }
}
#[test]
fn bombs_limits_and_cancellation() {
    let d = tempfile::tempdir().unwrap();
    fs::write(d.path().join("zeros"), vec![0; MIB as usize]).unwrap();
    let mut j = job(&d, "");
    for format in [Format::Zip, Format::TarGz, Format::Gzip, Format::Seven] {
        let dest = j
            .create(vec![input(&d, "zeros")], "bomb", format, 5, false)
            .unwrap();
        assert_eq!(j.browse(&input(&d, &dest)), Err(LIMIT));
    }
    zip_fixture(&d, &["nested/child", "two"]);
    let src = input(&d, "evil.zip");
    let tree = j.browse(&src).unwrap();
    for l in [
        Limits {
            entries: 1,
            ..limits()
        },
        Limits {
            depth: 1,
            ..limits()
        },
        Limits {
            member: 4,
            ..limits()
        },
        Limits {
            total: 12,
            member: 12,
            ..limits()
        },
    ] {
        j.limits = l;
        assert!(j.extract(&src, &tree, None, "bad", false).is_err());
        assert!(!d.path().join("bad").exists());
    }
    let stop = Cell::new(false);
    let cancel = || stop.get();
    let progress = |_: &str| stop.set(true);
    let task = Job::new(d.path(), j.id, limits(), "", &cancel, &progress).unwrap();
    assert_eq!(
        task.extract(&src, &tree, None, "cancelled", false),
        Err(CANCELLED)
    );
    assert!(!d.path().join("cancelled").exists());
}
#[cfg(unix)]
#[test]
fn reject_symlinks_and_existing_output() {
    let d = tempfile::tempdir().unwrap();
    let other = tempfile::tempdir().unwrap();
    std::os::unix::fs::symlink(other.path(), d.path().join("link")).unwrap();
    let j = job(&d, "");
    zip_fixture(&d, &["a/b"]);
    let src = input(&d, "evil.zip");
    let tree = j.browse(&src).unwrap();
    assert!(j.extract(&src, &tree, None, "link", false).is_err());
    let stage = Stage::new(&j).unwrap();
    std::os::unix::fs::symlink(other.path(), stage.dir.path().join("a")).unwrap();
    assert!(stage.output("a/b", false).is_err());
    assert_eq!(fs::read_dir(other.path()).unwrap().count(), 0);
}

#[test]
#[ignore = "disposable archive benchmark"]
fn archive_benchmark() {
    use std::time::Instant;
    let d = tempfile::tempdir().unwrap();
    let folder = d.path().join("data");
    fs::create_dir(&folder).unwrap();
    let mut seed = 1u32;
    let mut bytes = [0; 65536];
    for i in 0..512 {
        for chunk in bytes.as_chunks_mut::<4>().0 {
            seed ^= seed << 13;
            seed ^= seed >> 17;
            seed ^= seed << 5;
            chunk.copy_from_slice(&seed.to_le_bytes());
        }
        fs::write(folder.join(i.to_string()), bytes).unwrap();
    }
    let j = job(&d, "");
    let start = Instant::now();
    let dest = j
        .create(vec![input(&d, "data")], "bench", Format::Zip, 6, false)
        .unwrap();
    let create = start.elapsed();
    let source = input(&d, &dest);
    let start = Instant::now();
    let tree = j.browse(&source).unwrap();
    let browse = start.elapsed();
    let start = Instant::now();
    j.extract(&source, &tree, None, "result", false).unwrap();
    eprintln!(
        "32 MiB / 512 files. ZIP create {create:?}, browse {browse:?}, extract {:?}",
        start.elapsed()
    );
    assert_eq!(fs::read(d.path().join("result/data/511")).unwrap(), bytes);
    #[cfg(target_os = "macos")]
    eprintln!(
        "Peak RSS in bytes {}",
        crate::thumbnail::process_usage().unwrap().parent_peak_rss
    );
}

#[test]
fn selection_is_scoped_and_changed_content_never_publishes() {
    let d = tempfile::tempdir().unwrap();
    zip_fixture(&d, &["a/one", "a/two", "ab/other"]);
    let j = job(&d, "");
    let src = input(&d, "evil.zip");
    let tree = j.browse(&src).unwrap();
    for selection in [
        vec![],
        vec!["../a".to_string()],
        vec!["missing".to_string()],
    ] {
        assert!(
            j.extract(&src, &tree, Some(&selection), "out", false)
                .is_err()
        );
    }
    j.extract(&src, &tree, Some(&["a".into()]), "out", false)
        .unwrap();
    assert!(d.path().join("out/a/one").is_file());
    assert!(d.path().join("out/a/two").is_file());
    assert!(!d.path().join("out/ab").exists());
    let mut w = zip::ZipWriter::new(File::create(d.path().join("evil.zip")).unwrap());
    for name in ["a/one", "a/two", "ab/other"] {
        w.start_file(name, zip::write::SimpleFileOptions::default())
            .unwrap();
        w.write_all(b"changed").unwrap();
    }
    w.finish().unwrap();
    assert_eq!(
        j.extract(&input(&d, "evil.zip"), &tree, None, "stale", false),
        Err(CHANGED)
    );
    assert!(!d.path().join("stale").exists());
}
#[test]
fn nested_archives_are_inert_and_cannot_replace_the_original() {
    let d = tempfile::tempdir().unwrap();
    zip_fixture(&d, &["../not-opened"]);
    let original = fs::read(d.path().join("evil.zip")).unwrap();
    let j = job(&d, "");
    let build = |both| j.create(vec![input(&d, "evil.zip")], "evil", Format::Zip, 0, both);
    assert!(build(false).is_err());
    let dest = build(true).unwrap();
    assert_eq!(dest, "evil (2).zip");
    let outer = input(&d, &dest);
    let tree = j.browse(&outer).unwrap();
    j.extract(&outer, &tree, None, "out", false).unwrap();
    assert_eq!(fs::read(d.path().join("out/evil.zip")).unwrap(), original);
    assert_eq!(fs::read(d.path().join("evil.zip")).unwrap(), original);
    assert!(!d.path().join("not-opened").exists());
}
#[test]
fn gzip_name_and_tar_extensions_are_untrusted() {
    let d = tempfile::tempdir().unwrap();
    let mut g = flate2::GzBuilder::new()
        .filename("../escape")
        .write(Vec::new(), flate2::Compression::fast());
    g.write_all(b"x").unwrap();
    fs::write(d.path().join("bad.gz"), g.finish().unwrap()).unwrap();
    let j = job(&d, "");
    assert_eq!(j.browse(&input(&d, "bad.gz")), Err(UNSAFE));
    let mut t = tar::Builder::new(Vec::new());
    t.append_pax_extensions([("path", b"../escape".as_slice())])
        .unwrap();
    let mut h = tar::Header::new_gnu();
    h.set_size(1);
    t.append_data(&mut h, "safe", &b"x"[..]).unwrap();
    fs::write(d.path().join("bad.tar"), t.into_inner().unwrap()).unwrap();
    assert_eq!(j.browse(&input(&d, "bad.tar")), Err(UNSAFE));
}

#[test]
fn failed_creation_and_expired_deadlines_leave_no_output() {
    let d = tempfile::tempdir().unwrap();
    fs::write(d.path().join("item"), b"test").unwrap();
    let stopped = Cell::new(false);
    let cancel = || stopped.get();
    let notify = |_: &str| stopped.set(true);
    let mut task = job(&d, "");
    task.cancel = &cancel;
    task.progress = &notify;
    assert_eq!(
        task.create(vec![input(&d, "item")], "out", Format::Zip, 5, false),
        Err(CANCELLED)
    );
    stopped.set(false);
    task.start -= std::time::Duration::from_secs(181);
    assert_eq!(
        task.create(vec![input(&d, "item")], "out", Format::Tar, 5, false),
        Err(LIMIT)
    );
    assert_eq!(fs::read_dir(d.path()).unwrap().count(), 1);
    assert!(
        Limits {
            entries: usize::MAX,
            ..limits()
        }
        .check()
        .is_err()
    );
    assert!(
        Limits {
            ratio: 0,
            ..limits()
        }
        .check()
        .is_err()
    );
    assert!(
        Limits {
            total: u64::MAX,
            ..limits()
        }
        .check()
        .is_err()
    );
    assert!(
        Limits {
            depth: 65,
            ..limits()
        }
        .check()
        .is_err()
    );
}

#[test]
fn stage_refuses_untracked_children_and_preserves_replaced_roots() {
    let dir = tempfile::tempdir().unwrap();
    let j = job(&dir, "");
    for swap in [true, false] {
        let stage = Stage::new(&j).unwrap();
        let path = stage.dir.path().to_owned();
        if swap {
            fs::rename(&path, dir.path().join("retained")).unwrap();
            fs::create_dir(&path).unwrap();
        }
        let extra = path.join("unowned");
        fs::write(&extra, b"keep").unwrap();
        assert!(stage.publish(&j, None, "out", "", false).is_err());
        assert_eq!(fs::read(extra).unwrap(), b"keep");
        assert!(!dir.path().join("out").exists());
    }
}
