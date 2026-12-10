mod support;
use explorer_application::{filesystem::*, platform::*};
use explorer_platform::{NativePlatform, from_path};
use std::{
    sync::Arc,
    time::{Duration, Instant},
};
fn collect(h: &ScanHandle) -> SnapshotSummary {
    let deadline = Instant::now() + Duration::from_secs(15);
    loop {
        assert!(Instant::now() < deadline);
        match h.recv_timeout(Duration::from_millis(100)) {
            Ok(batch) => assert!(batch.len() <= 256),
            Err(std::sync::mpsc::RecvTimeoutError::Disconnected) => {
                return h.completion().unwrap().unwrap();
            }
            Err(_) => {}
        }
    }
}
#[test]
fn native_pages_are_frozen_and_file_identity_survives_rename() {
    let fixture = support::Fixture::new(&std::env::temp_dir()).unwrap();
    let root = fixture.files(100).unwrap();
    let platform = NativePlatform::default();
    let first = root.join("entry-000000.txt");
    let before = platform.inspect(&from_path(&first)).unwrap();
    assert!(before.modified.is_some());
    assert_eq!(before.logical_size, Some(10));
    std::fs::rename(&first, root.join("renamed.txt")).unwrap();
    let after = platform
        .inspect(&from_path(&root.join("renamed.txt")))
        .unwrap();
    assert_eq!(before.object_id, after.object_id);
    let engine = FilesystemEngine::new(Arc::new(platform), Default::default()).unwrap();
    let h = engine.start(from_path(&root), Default::default()).unwrap();
    let summary = collect(&h);
    assert_eq!(summary.entries, 100);
    assert_eq!(summary.root_metadata.logical_size, None);
    std::fs::write(root.join("new.txt"), b"new").unwrap();
    let mut page = engine.first_page(h.id, 13).unwrap();
    let mut ids = std::collections::HashSet::new();
    loop {
        for entry in page.entries {
            assert!(ids.insert(entry.id));
            assert_ne!(display_name(&entry.name), "new.txt");
        }
        let Some(cursor) = page.next else {
            break;
        };
        page = engine.page(cursor, 13).unwrap();
    }
    assert_eq!(ids.len(), 100);
}
#[test]
fn native_special_names_links_packages_permissions_and_deep_paths() {
    let fixture = support::Fixture::new(&std::env::temp_dir()).unwrap();
    let root = fixture.special().unwrap();
    let p = NativePlatform::default();
    assert_eq!(
        p.inspect(&from_path(&root.join("broken-link")))
            .unwrap()
            .kind,
        FileKind::SymbolicLink
    );
    assert!(
        p.read_directory(&from_path(&root.join("cycle-link")))
            .is_err()
    );
    let mut deep = root.join("deep");
    for i in 0..64 {
        deep = deep.join(format!("d{i:02}"));
    }
    assert_eq!(
        p.inspect(&from_path(&deep.join("leaf.txt")))
            .unwrap()
            .logical_size,
        Some(4)
    );
    let mut long = root.join("long");
    for _ in 0..7 {
        long = long.join("l".repeat(64));
    }
    assert!(p.inspect(&from_path(&long.join("leaf.txt"))).is_ok());
    #[cfg(target_os = "macos")]
    {
        assert!(p.inspect(&from_path(&root.join(".hidden"))).unwrap().hidden);
        let bundle = p.inspect(&from_path(&root.join("Fixture.app"))).unwrap();
        assert_eq!(bundle.package, Knowledge::Yes);
        assert_eq!(bundle.application_bundle, Knowledge::Yes);
    }
    let restricted = p.read_directory(&from_path(&root.join("restricted")));
    assert!(
        matches!(restricted,Err(e) if e.kind==PlatformErrorKind::PermissionDenied),
        "fixture must deny this non-privileged test process"
    );
    let engine = FilesystemEngine::new(Arc::new(p), Default::default()).unwrap();
    let h = engine.start(from_path(&root), Default::default()).unwrap();
    let summary = collect(&h);
    let page = engine.first_page(h.id, 256).unwrap();
    assert!(
        page.entries
            .iter()
            .any(|e| display_name(&e.name) == "旅行.txt")
    );
    assert!(
        !page
            .entries
            .iter()
            .any(|e| display_name(&e.name) == "leaf.txt")
    );
    assert_eq!(summary.entries, 12);
}
#[test]
fn sparse_allocation_is_not_logical_or_recursive_size() {
    let fixture = support::Fixture::new(&std::env::temp_dir()).unwrap();
    let path = fixture.root.join("sparse");
    let file = std::fs::File::create(&path).unwrap();
    file.set_len(16 * 1024 * 1024).unwrap();
    let meta = NativePlatform::default()
        .inspect(&from_path(&path))
        .unwrap();
    assert_eq!(meta.logical_size, Some(16 * 1024 * 1024));
    #[cfg(unix)]
    assert!(meta.allocated_size.unwrap() < meta.logical_size.unwrap());
    assert_eq!(
        NativePlatform::default()
            .inspect(&from_path(&fixture.root))
            .unwrap()
            .logical_size,
        None
    );
}

#[test]
fn native_hidden_attributes_do_not_depend_on_dot_prefixes() {
    let fixture = support::Fixture::new(&std::env::temp_dir()).unwrap();
    let file = fixture.root.join("hidden-attribute.txt");
    std::fs::write(&file, b"fixture").unwrap();
    #[cfg(target_os = "macos")]
    {
        use std::os::unix::ffi::OsStrExt;
        let name = std::ffi::CString::new(file.as_os_str().as_bytes()).unwrap();
        // SAFETY: valid NUL-terminated owned fixture path; only the reversible hidden bit is changed.
        assert_eq!(unsafe { libc::chflags(name.as_ptr(), libc::UF_HIDDEN) }, 0);
    }
    #[cfg(windows)]
    {
        use std::os::windows::ffi::OsStrExt;
        use windows::{
            Win32::Storage::FileSystem::{FILE_ATTRIBUTE_HIDDEN, SetFileAttributesW},
            core::PCWSTR,
        };
        let name: Vec<u16> = file
            .as_os_str()
            .encode_wide()
            .chain(std::iter::once(0))
            .collect();
        // SAFETY: terminated path remains valid; the target is an exclusively created test file.
        unsafe {
            SetFileAttributesW(PCWSTR(name.as_ptr()), FILE_ATTRIBUTE_HIDDEN).unwrap();
        }
    }
    let metadata = NativePlatform::default()
        .inspect(&from_path(&file))
        .unwrap();
    assert!(metadata.hidden);
    assert!(metadata.created.is_some());
    assert!(metadata.allocated_size.is_some());
}
