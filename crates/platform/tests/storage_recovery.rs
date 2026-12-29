//! Disposable mount simulation. Never touch a real volume, share or sync account.
use explorer_application::{
    filesystem::*,
    platform::{Knowledge, PlatformErrorKind},
};
use explorer_platform::{
    NativePlatform, from_path,
    monitoring::{Change, Watch},
    thumbnail::open_source,
};
use std::{fs, path::Path};

#[test]
fn disconnect_replace_and_reconnect_invalidates_stale_handles() {
    let tmp = tempfile::tempdir().unwrap();
    let root = tmp.path().join("mount");
    let offline = tmp.path().join("offline");
    let leaf = Path::new("item.txt");
    let native = NativePlatform::default();
    fs::create_dir(&root).unwrap();
    fs::write(root.join(leaf), b"original").unwrap();
    let path = from_path(&root);
    let parent = native.inspect(&path).unwrap().object_id.unwrap();
    let id = native
        .inspect(&from_path(&root.join(leaf)))
        .unwrap()
        .object_id
        .unwrap();
    let info = native.provider_info(&path).unwrap();
    assert!(info.capabilities.list && info.capabilities.read && info.capabilities.preview);
    assert!(info.capabilities.write && info.capabilities.rename && info.capabilities.delete);
    #[cfg(target_os = "macos")]
    assert!(info.capabilities.trash);
    assert_eq!(info.available.is_some(), info.capabilities.available_space);
    let mut watch = Watch::new(root.clone());
    fs::rename(&root, &offline).unwrap();
    assert_eq!(watch.reconcile(false), vec![Change::Rescan]);
    assert_eq!(
        native.provider_info(&path).unwrap_err().kind,
        PlatformErrorKind::NotFound
    );
    assert!(native.read_directory(&path).is_err());
    assert!(open_source(&root, leaf, parent, id).is_err());
    fs::create_dir(&root).unwrap();
    fs::write(root.join(leaf), b"replacement").unwrap();
    assert_eq!(watch.reconcile(false), vec![Change::Rescan]);
    assert!(open_source(&root, leaf, parent, id).is_err());
    fs::rename(&root, tmp.path().join("replacement")).unwrap();
    fs::rename(&offline, &root).unwrap();
    assert_eq!(watch.reconcile(false), vec![Change::Rescan]);
    assert!(open_source(&root, leaf, parent, id).is_ok());
    assert_eq!(native.read_directory(&path).unwrap().count(), 1);
}

#[test]
fn download_rejects_stale_placeholder_and_path_substitution() {
    let tmp = tempfile::tempdir().unwrap();
    let root = from_path(tmp.path());
    let native = NativePlatform::default();
    let parent = native.inspect(&root).unwrap().object_id.unwrap();
    let leaf = tmp.path().join("local.txt");
    fs::write(&leaf, b"local").unwrap();
    let mut entry = DirectoryEntry {
        id: EntryId {
            snapshot: 9,
            ordinal: 0,
        },
        name: from_path(Path::new("local.txt")),
        metadata: native.inspect(&from_path(&leaf)),
        filesystem_boundary: Knowledge::No,
    };
    assert_eq!(
        native.download(&root, parent, &entry).unwrap_err().kind,
        PlatformErrorKind::Unsupported
    );
    entry.metadata.as_mut().unwrap().cloud_placeholder = Knowledge::Yes;
    assert_eq!(
        native.download(&root, parent, &entry).unwrap_err().kind,
        PlatformErrorKind::Unavailable
    );
    entry.name = from_path(Path::new("../outside"));
    assert!(native.download(&root, parent, &entry).is_err());
}

// Both trees are disposable. Revalidation must stop before the native Trash API.
#[test]
fn cleanup_rejects_redirected_ancestors_and_replaced_roots() {
    use explorer_application::search::Policy;
    use explorer_platform::search::Scope;

    let fixture = tempfile::Builder::new()
        .prefix("cleanup-boundary")
        .tempdir_in(std::env::current_dir().unwrap())
        .unwrap();
    let root = fixture.path().join("review");
    let outside = fixture.path().join("outside");
    let original = fixture.path().join("original");
    let offline = fixture.path().join("offline");
    let relative = "items/work.tmp";
    fs::create_dir_all(root.join("items")).unwrap();
    fs::create_dir(&outside).unwrap();
    fs::write(root.join(relative), b"reviewed").unwrap();
    fs::write(outside.join("work.tmp"), b"external").unwrap();
    fs::File::options()
        .write(true)
        .open(root.join(relative))
        .unwrap()
        .set_modified(std::time::UNIX_EPOCH + std::time::Duration::from_secs(1_600_000_000))
        .unwrap();

    let id = NativePlatform::default()
        .inspect(&from_path(&root))
        .unwrap()
        .object_id
        .unwrap();
    let scope = Scope::for_cleanup(&root, id, Policy::new(vec![], false).unwrap()).unwrap();
    let reviewed = scope.resolve(relative).unwrap().snapshot().unwrap();
    scope.check_removal(&reviewed).unwrap();

    fs::rename(root.join("items"), &original).unwrap();
    #[cfg(unix)]
    std::os::unix::fs::symlink(&outside, root.join("items")).unwrap();
    #[cfg(windows)]
    {
        // A directory junction needs no symbolic-link privilege. Use fixed names only.
        let output = std::process::Command::new("cmd.exe")
            .current_dir(&root)
            .args(["/d", "/c", "mklink", "/J", "items", r"..\outside"])
            .output()
            .unwrap();
        assert!(
            output.status.success(),
            "Junction creation failed: {output:?}"
        );
    }
    assert_eq!(fs::read(root.join(relative)).unwrap(), b"external");
    assert!(scope.resolve(relative).is_err());
    assert!(scope.check_removal(&reviewed).is_err());

    fs::rename(&root, &offline).unwrap();
    assert!(scope.check().is_err());
    fs::create_dir_all(root.join("items")).unwrap();
    fs::write(root.join(relative), b"new root").unwrap();
    assert!(scope.check().is_err());
    assert!(scope.check_removal(&reviewed).is_err());
    assert_eq!(fs::read(original.join("work.tmp")).unwrap(), b"reviewed");
    assert_eq!(fs::read(outside.join("work.tmp")).unwrap(), b"external");
    assert_eq!(fs::read(root.join(relative)).unwrap(), b"new root");
}
