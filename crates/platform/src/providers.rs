//! OS-mounted storage. Discovery is advisory, never used to authorize content access.
use crate::{
    NativePlatform,
    common::{absolute, io_error},
    from_path,
};
use explorer_application::{filesystem::*, platform::*};
use std::{
    io,
    path::{Path, PathBuf},
};

#[cfg(target_os = "macos")]
use crate::macos as os;
#[cfg(windows)]
use crate::windows as os;

pub fn prevent_implicit_downloads() -> io::Result<()> {
    #[cfg(target_os = "macos")]
    os::materialization_policy(false)?;
    Ok(())
}

pub(crate) fn roots() -> Vec<ManagedRoot> {
    let mut roots = Vec::new();
    let mut add = |path: PathBuf, label: Option<&str>| {
        if !path.is_absolute()
            || roots.len() >= 128
            || !path.symlink_metadata().is_ok_and(|m| m.is_dir())
        {
            return;
        }
        let name = label.map(str::to_owned).unwrap_or_else(|| {
            path.file_name()
                .unwrap_or_default()
                .to_string_lossy()
                .chars()
                .take(256)
                .collect()
        });
        let path = from_path(&path);
        if !roots.iter().any(|r: &ManagedRoot| r.path == path) {
            roots.push(ManagedRoot { label: name, path });
        }
    };
    #[cfg(target_os = "macos")]
    if let Some(home) = std::env::home_dir() {
        let library = home.join("Library");
        add(
            library.join("Mobile Documents/com~apple~CloudDocs"),
            Some("iCloud Drive"),
        );
        if let Ok(entries) = std::fs::read_dir(library.join("CloudStorage")) {
            for item in entries.take(128).flatten() {
                add(item.path(), None);
            }
        }
    }
    #[cfg(windows)]
    {
        for key in ["OneDrive", "OneDriveCommercial", "OneDriveConsumer"] {
            if let Some(path) = std::env::var_os(key) {
                add(path.into(), None);
            }
        }
        for path in os::sync_roots() {
            add(path, None);
        }
    }
    roots.sort_by(|a, b| a.label.cmp(&b.label));
    roots
}

pub(crate) fn info(native: &NativePlatform, path: &NativePath) -> PlatformResult<ProviderInfo> {
    let local = absolute(path)?;
    let metadata = native.inspect(path)?;
    let space = native.volume_space(path).ok();
    let read_only = native
        .filesystem_capabilities(path)
        .map(|c| c.read_only)
        .unwrap_or(Knowledge::Unknown);
    let (kind, managed) = os::location(path, &local);
    let fs = space
        .as_ref()
        .map(|s| s.filesystem.as_str())
        .unwrap_or_default();
    let label = match (kind, fs.to_ascii_lowercase().as_str()) {
        (_, "smbfs" | "smb" | "cifs") => "SMB share".to_owned(),
        (_, "nfs" | "nfs4") => "NFS share".to_owned(),
        (VolumeKind::Network, _) => "Network share".to_owned(),
        _ => managed.unwrap_or_else(|| {
            match kind {
                VolumeKind::Internal => "Internal volume",
                VolumeKind::External => "External volume",
                VolumeKind::Removable => "Removable media",
                _ => "Mounted volume",
            }
            .into()
        }),
    };
    let writable = read_only != Knowledge::Yes;
    let identified = metadata.object_id.is_some();
    Ok(ProviderInfo {
        label,
        capabilities: ProviderCapabilities {
            read: true,
            write: writable && identified,
            rename: writable && identified,
            delete: writable && identified,
            trash: read_only == Knowledge::No
                && identified
                && metadata.resident()
                && os::trash_available(path),
            list: metadata.kind == FileKind::Directory && metadata.resident(),
            watch: true,
            search: identified && local.parent().is_some(),
            preview: identified,
            available_space: space.is_some(),
            offline_access: matches!(
                kind,
                VolumeKind::Internal | VolumeKind::External | VolumeKind::Removable
            ) && !matches!(
                fs.to_ascii_lowercase().as_str(),
                "smbfs" | "smb" | "cifs" | "nfs" | "nfs4"
            ),
        },
        available: space.map(|s| s.available),
    })
}

/// Recheck before every content open, including stale snapshot and nested copy paths.
pub(crate) fn require_local(path: &Path) -> io::Result<()> {
    let m = NativePlatform::default()
        .inspect(&from_path(path))
        .map_err(io::Error::other)?;
    if m.kind != FileKind::File || !m.resident() {
        return Err(io::Error::other(
            "Download cloud-only files in Explorer or wait for synchronization, then refresh.",
        ));
    }
    Ok(())
}

pub(crate) fn download(
    native: &NativePlatform,
    root: &NativePath,
    parent: ObjectId,
    entry: &DirectoryEntry,
) -> PlatformResult<()> {
    let changed = || PlatformError::new(PlatformErrorKind::Unavailable, "download");
    let expected = entry.metadata.as_ref().map_err(|_| changed())?;
    if expected.kind != FileKind::File
        || expected.cloud_placeholder != Knowledge::Yes
        || expected.syncing
        || expected.cloud_status == Some(CloudStatus::Error)
    {
        return Err(PlatformError::new(
            PlatformErrorKind::Unsupported,
            "download",
        ));
    }
    let id = expected.object_id.ok_or_else(changed)?;
    let directory = native.inspect(root)?;
    let path = absolute(root)?;
    let leaf = crate::to_path(&entry.name)?;
    if directory.kind != FileKind::Directory
        || directory.object_id != Some(parent)
        || !directory.resident()
        || leaf.file_name() != Some(leaf.as_os_str())
    {
        return Err(changed());
    }
    let item = from_path(&path.join(&leaf));
    let current = native.inspect(&item)?;
    if current.kind != FileKind::File
        || current.object_id != Some(id)
        || current.modified != expected.modified
        || current.logical_size != expected.logical_size
        || current.cloud_placeholder != Knowledge::Yes
        || current.syncing
        || current.cloud_status == Some(CloudStatus::Error)
    {
        return Err(changed());
    }
    os::download(&path, &leaf, parent, id).map_err(|e| io_error(e, "download"))?;
    let after = native.inspect(&item)?;
    if after.object_id != Some(id) {
        return Err(changed());
    }
    if !after.resident() {
        return Err(PlatformError::new(PlatformErrorKind::Syncing, "download"));
    }
    Ok(())
}

/// Migration never targets managed sync roots or an unidentified drive.
pub fn migration_folder(path: &Path, destination: bool) -> io::Result<u64> {
    let native = NativePlatform::default();
    let key = from_path(path);
    let info = info(&native, &key).map_err(io::Error::other)?;
    let caps = info.capabilities;
    if !caps.offline_access
        || !caps.list
        || !caps.read
        || os::location(&key, path).1.is_some()
        || (destination
            && (!caps.write
                || native
                    .filesystem_capabilities(&key)
                    .map_err(io::Error::other)?
                    .read_only
                    != Knowledge::No))
    {
        return Err(io::ErrorKind::PermissionDenied.into());
    }
    info.available.ok_or(io::ErrorKind::Unsupported.into())
}

pub fn migration_removal(path: &Path) -> io::Result<()> {
    let name = path
        .file_name()
        .and_then(|s| s.to_str())
        .ok_or(io::ErrorKind::InvalidInput)?;
    if explorer_application::search::Policy::protected(name) {
        return Err(io::ErrorKind::PermissionDenied.into());
    }
    explorer_application::cleanup_safety::component(name).map_err(io::Error::other)?;
    crate::cleanup_safety::check(path).map_err(io::Error::other)
}
