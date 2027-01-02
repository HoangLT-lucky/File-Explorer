use explorer_application::platform::*;
use explorer_platform::{
    NativePlatform, from_path,
    mock::{MockPlatform, Operation},
    to_path,
};
use std::path::PathBuf;

struct Fixture(PathBuf);
impl Fixture {
    fn new() -> Self {
        static NEXT: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
        let root = std::env::temp_dir().join(format!(
            "explorer-platform-test-{}-{}",
            std::process::id(),
            NEXT.fetch_add(1, std::sync::atomic::Ordering::Relaxed)
        ));
        std::fs::create_dir(&root).unwrap();
        Self(root)
    }
    fn file(&self) -> NativePath {
        let p = self.0.join("sample.txt");
        std::fs::write(&p, b"fixture").unwrap();
        from_path(&p)
    }
}
impl Drop for Fixture {
    fn drop(&mut self) {
        std::fs::remove_dir_all(&self.0).unwrap();
    }
}
fn fixture_mock() -> (MockPlatform, NativePath) {
    let p = NativePath::Unix(b"/fixture/file".to_vec());
    let m = MockPlatform::default();
    m.files.borrow_mut().insert(
        p.clone(),
        FileMetadata {
            is_directory: false,
            link: LinkKind::None,
            link_target: None,
            is_mount_point: Knowledge::No,
            size: 7,
            permissions: FilePermissions {
                read_only: false,
                unix_mode: Some(0o600),
                acl_present: Knowledge::No,
            },
            ownership: Ownership::Unix {
                user: 1000,
                group: 1000,
            },
        },
    );
    (m, p)
}
#[test]
fn every_mock_directory_is_independently_configurable() {
    let (mut m, p) = fixture_mock();
    for d in UserDirectory::ALL {
        m.directories.insert(d, p.clone());
        assert_eq!(m.directory(d).unwrap(), p);
    }
    m.failures
        .insert(Operation::Directory, PlatformErrorKind::PermissionDenied);
    assert_eq!(
        m.directory(UserDirectory::Home).unwrap_err().kind,
        PlatformErrorKind::PermissionDenied
    );
}
macro_rules! port_test {
    ($name:ident,$op:ident,$method:ident $(,$arg:expr)*) => {
        #[test] fn $name() {
            let (mut m,p)=fixture_mock(); let _=&p;
            assert!(m.$method($($arg),*).is_ok());
            m.failures.insert(Operation::$op,PlatformErrorKind::PermissionDenied);
            assert_eq!(m.$method($($arg),*).unwrap_err().kind,PlatformErrorKind::PermissionDenied);
        }
    };
}
port_test!(volume_fault_is_observable, Volumes, volumes);
port_test!(appearance_fault_is_observable, Appearance, appearance);
port_test!(
    clipboard_read_fault_is_observable,
    ClipboardRead,
    read_clipboard
);
#[test]
fn individual_file_ports_and_failures() {
    for op in [
        Operation::Capabilities,
        Operation::Metadata,
        Operation::Icon,
        Operation::Association,
        Operation::Open,
        Operation::Reveal,
        Operation::Trash,
    ] {
        let (mut m, p) = fixture_mock();
        let invoke = |m: &MockPlatform| -> PlatformResult<()> {
            match op {
                Operation::Capabilities => m.filesystem_capabilities(&p).map(|_| ()),
                Operation::Metadata => m.metadata(&p, FollowLinks::No).map(|_| ()),
                Operation::Icon => m.file_icon(&p).map(|_| ()),
                Operation::Association => m.association(&p).map(|_| ()),
                Operation::Open => m.open_file(&p),
                Operation::Reveal => m.reveal_file(&p),
                Operation::Trash => m.trash(&p).map(|_| ()),
                _ => unreachable!(),
            }
        };
        m.failures.insert(op, PlatformErrorKind::Unavailable);
        assert_eq!(
            invoke(&m).unwrap_err().kind,
            PlatformErrorKind::Unavailable,
            "{op:?}"
        );
        assert!(m.files.borrow().contains_key(&p));
        m.failures.clear();
        assert!(invoke(&m).is_ok(), "{op:?}");
        if op == Operation::Trash {
            assert!(!m.files.borrow().contains_key(&p));
        }
    }
}
#[test]
fn clipboard_failure_preserves_previous_mock_value() {
    let (mut m, p) = fixture_mock();
    let content = ClipboardContent::Files {
        paths: vec![p],
        intent: TransferIntent::Cut,
    };
    m.write_clipboard(&content).unwrap();
    assert_eq!(m.read_clipboard().unwrap(), content);
    m.failures
        .insert(Operation::ClipboardWrite, PlatformErrorKind::Busy);
    assert!(m.write_clipboard(&ClipboardContent::Empty).is_err());
    assert_eq!(m.read_clipboard().unwrap(), content);
    assert_eq!(m.keyboard_conventions().primary, PrimaryModifier::Control);
}
#[test]
fn native_metadata_permissions_and_ownership() {
    let f = Fixture::new();
    let p = f.file();
    let platform = NativePlatform::default();
    let m = platform.metadata(&p, FollowLinks::No).unwrap();
    assert_eq!(m.size, 7);
    assert_eq!(m.link, LinkKind::None);
    #[cfg(unix)]
    assert!(matches!(m.ownership, Ownership::Unix { .. }));
    #[cfg(windows)]
    assert!(matches!(m.ownership, Ownership::Windows { .. }));
    let path = to_path(&p).unwrap();
    let mut permissions = std::fs::metadata(&path).unwrap().permissions();
    permissions.set_readonly(true);
    std::fs::set_permissions(&path, permissions).unwrap();
    assert!(
        platform
            .metadata(&p, FollowLinks::No)
            .unwrap()
            .permissions
            .read_only
    );
    // Only this exclusively created fixture is made writable for cleanup.
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o600)).unwrap();
    }
    #[cfg(windows)]
    {
        let mut permissions = std::fs::metadata(&path).unwrap().permissions();
        #[allow(clippy::permissions_set_readonly_false)]
        // Windows-only: clears the native read-only attribute.
        permissions.set_readonly(false);
        std::fs::set_permissions(&path, permissions).unwrap();
    }
}
#[test]
fn native_missing_paths_fail_without_shell_side_effects() {
    let f = Fixture::new();
    let p = from_path(&f.0.join("missing"));
    let platform = NativePlatform::default();
    assert_eq!(
        platform.metadata(&p, FollowLinks::No).unwrap_err().kind,
        PlatformErrorKind::NotFound
    );
    assert_eq!(
        platform.open_file(&p).unwrap_err().kind,
        PlatformErrorKind::NotFound
    );
    assert_eq!(
        platform.reveal_file(&p).unwrap_err().kind,
        PlatformErrorKind::NotFound
    );
}
#[cfg(unix)]
#[test]
fn non_utf8_names_roundtrip_without_loss() {
    use std::{ffi::OsString, os::unix::ffi::OsStringExt};
    let f = Fixture::new();
    let path = f.0.join(OsString::from_vec(vec![0xff, b'x']));
    let created = std::fs::write(&path, b"raw");
    let p = from_path(&path);
    assert_eq!(to_path(&p).unwrap(), path);
    match created {
        Ok(()) => assert_eq!(
            NativePlatform::default()
                .metadata(&p, FollowLinks::No)
                .unwrap()
                .size,
            3
        ),
        Err(e) => {
            // APFS rejects ill-formed Unicode names; lossless transport still must hold.
            eprintln!("native raw-byte fixture unavailable: {:?}", e.kind());
            assert!(
                NativePlatform::default()
                    .metadata(&p, FollowLinks::No)
                    .is_err()
            );
        }
    }
}
#[cfg(unix)]
#[test]
fn symbolic_links_and_cycles_are_not_traversed_implicitly() {
    use std::os::unix::fs::symlink;
    let f = Fixture::new();
    let target = f.file();
    let link = f.0.join("link");
    symlink("sample.txt", &link).unwrap();
    let p = from_path(&link);
    let platform = NativePlatform::default();
    let m = platform.metadata(&p, FollowLinks::No).unwrap();
    assert_eq!(m.link, LinkKind::Symbolic);
    assert_eq!(
        m.link_target,
        Some(NativePath::Unix(b"sample.txt".to_vec()))
    );
    assert_eq!(platform.metadata(&p, FollowLinks::Yes).unwrap().size, 7);
    std::fs::remove_file(to_path(&target).unwrap()).unwrap();
    assert!(platform.metadata(&p, FollowLinks::No).is_ok());
    assert!(platform.metadata(&p, FollowLinks::Yes).is_err());
    let cycle = f.0.join("cycle");
    symlink("cycle", &cycle).unwrap();
    assert!(
        platform
            .metadata(&from_path(&cycle), FollowLinks::No)
            .is_ok()
    );
    assert!(
        platform
            .metadata(&from_path(&cycle), FollowLinks::Yes)
            .is_err()
    );
}
#[cfg(target_os = "macos")]
#[test]
fn ui_affinity_is_reported_instead_of_panicking() {
    let f = Fixture::new();
    let p = f.file();
    let platform = NativePlatform::default();
    assert_eq!(
        platform.file_icon(&p).unwrap_err().kind,
        PlatformErrorKind::WrongThread
    );
    assert_eq!(
        platform.read_clipboard().unwrap_err().kind,
        PlatformErrorKind::WrongThread
    );
}
#[test]
fn native_rejects_relative_and_foreign_encoding() {
    let p = from_path(std::path::Path::new("relative"));
    assert_eq!(
        NativePlatform::default()
            .metadata(&p, FollowLinks::No)
            .unwrap_err()
            .kind,
        PlatformErrorKind::InvalidPath
    );
    #[cfg(unix)]
    let foreign = NativePath::Windows(vec![65]);
    #[cfg(windows)]
    let foreign = NativePath::Unix(vec![65]);
    assert_eq!(
        to_path(&foreign).unwrap_err().kind,
        PlatformErrorKind::UnsupportedEncoding
    );
}

#[cfg(windows)]
#[test]
fn extended_paths_and_unpaired_utf16_keep_their_identity() {
    let f = Fixture::new();
    let p = f.file();
    let extended = std::fs::canonicalize(to_path(&p).unwrap()).unwrap();
    assert_eq!(
        NativePlatform::default()
            .metadata(&from_path(&extended), FollowLinks::No)
            .unwrap()
            .size,
        7
    );
    let raw = NativePath::Windows(vec![67, 58, 92, 0xd800]);
    assert_eq!(from_path(&to_path(&raw).unwrap()), raw);
}

#[test]
fn native_volume_capacity_reports_filesystem_and_bounded_counters() {
    use explorer_application::platform::VolumeProvider;
    let path = explorer_platform::from_path(&std::env::temp_dir());
    let space = explorer_platform::NativePlatform::default()
        .volume_space(&path)
        .unwrap();
    assert!(space.total > 0);
    assert!(space.free <= space.total);
    assert!(!space.filesystem.is_empty());
}

#[cfg(windows)]
#[test]
fn long_ntfs_paths_preserve_identity_and_acl_observations() {
    use explorer_application::filesystem::FilesystemProvider;
    let f = Fixture::new();
    let root = f.0.canonicalize().unwrap();
    let mut directory = root.clone();
    for _ in 0..8 {
        directory.push("long-folder-name-with-unicode-Δ-1234567890");
    }
    std::fs::create_dir_all(&directory).unwrap();
    let item = directory.join("long-path.txt");
    std::fs::write(&item, b"test").unwrap();
    let path = from_path(&item);
    let native = NativePlatform::default();
    let stat = native.inspect(&path).unwrap();
    assert!(stat.object_id.is_some());
    assert_eq!(to_path(&path).unwrap(), item);
    let details = native.metadata(&path, FollowLinks::No).unwrap();
    assert!(matches!(details.ownership, Ownership::Windows { .. }));
    assert_eq!(details.permissions.acl_present, Knowledge::Yes);
    assert_eq!(details.size, 4);
}

#[cfg(target_os = "macos")]
#[test]
fn mac_application_bundles_are_identified_without_launching() {
    use explorer_application::filesystem::FilesystemProvider;
    let app = from_path(std::path::Path::new("/System/Applications/TextEdit.app"));
    let stat = NativePlatform::default().inspect(&app).unwrap();
    assert_eq!(stat.application_bundle, Knowledge::Yes);
    assert_eq!(stat.package, Knowledge::Yes);
}

#[test]
#[ignore = "requires an indexed checkout outside protected directories"]
fn native_index_returns_scoped_project_document() {
    use explorer_application::{filesystem::FilesystemProvider, search::Policy};
    use explorer_platform::search::{Scope, native};
    let docs = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../../docs")
        .canonicalize()
        .unwrap();
    let id = NativePlatform::default()
        .inspect(&from_path(&docs))
        .unwrap()
        .object_id
        .unwrap();
    let scope = Scope::new(&docs, id, Policy::new(vec![], false).unwrap()).unwrap();
    let mut found = false;
    // No application fallback. An unavailable or empty system index fails this test.
    native(&scope, "PHASE22_VALIDATION", &|| false, |hit| {
        found |= hit.entry.path == "PHASE22_VALIDATION.md";
        Ok(!found)
    })
    .unwrap();
    assert!(found, "The system index did not return the known file");
}

#[cfg(windows)]
#[test]
#[ignore = "requires EXPLORER_TEST_UNC pointing to an authorized test folder"]
fn unc_directory_matches_extended_spelling_without_recycling() {
    use explorer_application::filesystem::FilesystemProvider;
    use std::path::{Component, Prefix};
    let path = PathBuf::from(std::env::var_os("EXPLORER_TEST_UNC").expect("Set EXPLORER_TEST_UNC"));
    assert!(
        matches!(path.components().next(), Some(Component::Prefix(prefix))
        if matches!(prefix.kind(), Prefix::UNC(_, _)))
    );
    assert!(!path.components().any(|part| part == Component::ParentDir));
    let extended = path.canonicalize().unwrap();
    assert!(
        matches!(extended.components().next(), Some(Component::Prefix(prefix))
        if matches!(prefix.kind(), Prefix::VerbatimUNC(_, _)))
    );
    let platform = NativePlatform::default();
    let ordinary = from_path(&path);
    let verbatim = from_path(&extended);
    let caps = platform.provider_info(&ordinary).unwrap().capabilities;
    assert!(caps.list && !caps.trash);
    let first = platform.inspect(&ordinary).unwrap();
    let second = platform.inspect(&verbatim).unwrap();
    assert_eq!(first.object_id, second.object_id);
    assert!(platform.read_directory(&verbatim).is_ok());
}

#[cfg(target_os = "macos")]
#[test]
fn foundation_rejects_ambiguous_links_without_moving_either_name() {
    let fx = Fixture::new();
    let file = fx.file();
    let path = to_path(&file).unwrap();
    let alias = fx.0.join("alias");
    std::fs::hard_link(&path, &alias).unwrap();
    assert!(NativePlatform::default().trash(&file).is_err());
    assert_eq!(std::fs::read(path).unwrap(), b"fixture");
    assert_eq!(std::fs::read(alias).unwrap(), b"fixture");
}

#[test]
fn native_ram_counters_fit_individually_within_physical_memory() {
    use explorer_application::system_inventory::MonitorProvider;

    let sample = NativePlatform::default().resources();
    let total = sample
        .memory_total
        .expect("physical memory on the test host");
    assert!(total > 0);
    #[cfg(target_os = "windows")]
    {
        assert!(sample.memory_available.expect("available RAM") <= total);
        assert!(sample.memory_system_cache.expect("system cache") <= total);
        assert!(sample.swap_used.is_none() && sample.swap_total.is_none());
        assert!(sample.memory_pressure.is_none());
    }
    #[cfg(target_os = "macos")]
    {
        assert!(sample.memory_file_backed.expect("file-backed pages") <= total);
        assert!(sample.memory_purgeable.expect("purgeable pages") <= total);
        assert!(sample.memory_system_cache.is_none());
    }
}

#[test]
fn native_disk_observations_keep_physical_and_aggregate_scopes_distinct() {
    use explorer_application::system_inventory::{MAX_DISKS, MonitorProvider};

    let sample = NativePlatform::default().resources();
    let Some(devices) = sample.disk_devices else {
        // A restricted host may deny the driver or performance query.
        return;
    };
    assert!(devices.len() <= MAX_DISKS);
    let mut seen = std::collections::HashSet::new();
    for disk in devices {
        assert!(!disk.id.is_empty() && seen.insert(disk.id));
        #[cfg(target_os = "macos")]
        {
            assert!(!disk.aggregate);
            assert!(disk.capacity_bytes.is_none_or(|bytes| bytes > 0));
        }
        #[cfg(target_os = "windows")]
        {
            assert!(disk.aggregate);
            assert!(disk.capacity_bytes.is_none());
            assert!(disk.read_bytes_per_second.is_some() || disk.write_bytes_per_second.is_some());
        }
    }
}

#[test]
fn native_hardware_reports_supported_readings_or_an_explicit_gap() {
    use explorer_application::system_inventory::{MAX_INTERFACES, MonitorProvider};
    let sample = NativePlatform::default().resources();
    assert_ne!(sample.gpu_percent.is_some(), sample.gpu_issue.is_some());
    assert!(
        sample
            .network_interface_count
            .is_none_or(|n| n <= MAX_INTERFACES)
    );
    if sample.network_interface_count.unwrap_or_default() == 0 {
        assert_eq!(sample.network_receive_bytes_per_second, None);
        assert_eq!(sample.network_send_bytes_per_second, None);
    }
    if sample.battery_present != Some(true) {
        assert_eq!(sample.battery_percent, None);
        assert_eq!(sample.battery_charging, None);
    }
    #[cfg(target_os = "macos")]
    {
        assert_eq!(sample.thermal_supported, Some(true));
        assert!(sample.power_saver.is_some());
    }
    #[cfg(windows)]
    {
        assert_eq!(sample.thermal_supported, Some(false));
        assert_eq!(
            sample.gpu_issue,
            Some(explorer_application::system_inventory::GpuIssue::Unsupported)
        );
    }
}

#[cfg(target_os = "macos")]
#[test]
fn protected_process_samples_expose_no_lookup_keys() {
    use explorer_application::{
        process_safety::MonitorOnlyReason as Reason,
        system_inventory::{MonitorQuery, Snapshot},
    };
    let start = std::time::Instant::now();
    let Snapshot::Processes(data) = MonitorQuery::Processes
        .sample(&NativePlatform::default())
        .unwrap()
    else {
        panic!("expected a process inventory");
    };
    assert!(data.supported);
    let mut counts = [0usize; 3];
    for row in &data.processes {
        if row.pid == std::process::id() {
            assert!(row.quit_key.is_none());
        }
        let index = match row.monitor_only_reason {
            Reason::System => 0,
            Reason::Critical => 1,
            Reason::SecurityService => 2,
            _ => continue,
        };
        counts[index] += 1;
        assert!(row.file_key.is_none() && row.quit_key.is_none());
    }
    // Accessible roles vary with session type and permissions. Never log names or keys.
    assert!(!data.processes.is_empty());
    eprintln!(
        "{} visible rows, {} system, {} critical, {} security in {:?}",
        data.processes.len(),
        counts[0],
        counts[1],
        counts[2],
        start.elapsed()
    );
}
