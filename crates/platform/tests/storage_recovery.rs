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
