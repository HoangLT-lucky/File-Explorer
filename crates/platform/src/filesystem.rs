//! Lazy native adapter. All calls are synchronous and belong on the engine's blocking workers.
use crate::{
    NativePlatform,
    common::{absolute, from_path, io_error},
};
use explorer_application::{filesystem::*, platform::*};
use std::{
    fs::Metadata,
    path::Path,
    time::{SystemTime, UNIX_EPOCH},
};
fn timestamp(time: std::io::Result<SystemTime>) -> Option<Timestamp> {
    let time = time.ok()?;
    match time.duration_since(UNIX_EPOCH) {
        Ok(d) => Some(Timestamp {
            seconds: i64::try_from(d.as_secs()).ok()?,
            nanos: d.subsec_nanos(),
        }),
        Err(e) => {
            let d = e.duration();
            let seconds = i64::try_from(d.as_secs()).ok()?;
            if d.subsec_nanos() == 0 {
                Some(Timestamp {
                    seconds: -seconds,
                    nanos: 0,
                })
            } else {
                Some(Timestamp {
                    seconds: seconds.checked_neg()?.checked_sub(1)?,
                    nanos: 1_000_000_000 - d.subsec_nanos(),
                })
            }
        }
    }
}
fn cloud_placeholder(metadata: &Metadata) -> Knowledge {
    #[cfg(target_os = "macos")]
    {
        use std::os::macos::fs::MetadataExt;
        // SF_DATALESS from the macOS SDK sys/stat.h. Reading metadata does not hydrate content.
        if metadata.st_flags() & 0x4000_0000 != 0 {
            Knowledge::Yes
        } else {
            Knowledge::No
        }
    }
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::fs::MetadataExt;
        if metadata.file_attributes() & (0x1000 | 0x40000 | 0x400000) != 0 {
            Knowledge::Yes
        } else {
            Knowledge::No
        }
    }
}
pub(crate) fn base_metadata(path: &Path, m: &Metadata) -> FsMetadata {
    let kind = if m.file_type().is_symlink() {
        FileKind::SymbolicLink
    } else if m.is_dir() {
        FileKind::Directory
    } else if m.is_file() {
        FileKind::File
    } else {
        FileKind::Other
    };
    FsMetadata {
        kind,
        logical_size: if m.is_dir() { None } else { Some(m.len()) },
        allocated_size: None,
        link_count: None,
        clone_id: None,
        private_size: None,
        created: timestamp(m.created()),
        modified: timestamp(m.modified()),
        accessed: timestamp(m.accessed()),
        syncing: false,
        cloud_status: None,
        cloud_placeholder: cloud_placeholder(m),
        permissions: FilePermissions {
            read_only: m.permissions().readonly(),
            unix_mode: None,
            acl_present: Knowledge::Unknown,
        },
        hidden: path
            .file_name()
            .is_some_and(|s| s.as_encoded_bytes().first() == Some(&b'.')),
        package: Knowledge::Unknown,
        application_bundle: Knowledge::Unknown,
        object_id: None,
        volume_id: None,
    }
}
impl FilesystemProvider for NativePlatform {
    fn provider_info(&self, root: &NativePath) -> PlatformResult<ProviderInfo> {
        crate::providers::info(self, root)
    }
    fn managed_roots(&self) -> Vec<ManagedRoot> {
        crate::providers::roots()
    }
    fn download(
        &self,
        root: &NativePath,
        parent: ObjectId,
        entry: &DirectoryEntry,
    ) -> PlatformResult<()> {
        crate::providers::download(self, root, parent, entry)
    }
    fn read_directory(&self, root: &NativePath) -> PlatformResult<DirectoryStream> {
        let path = absolute(root)?;
        let directory = self.inspect(root)?;
        if !directory.resident() {
            return Err(PlatformError::new(
                PlatformErrorKind::Syncing,
                "read_directory",
            ));
        }
        if directory.kind != FileKind::Directory {
            return Err(PlatformError::new(
                PlatformErrorKind::InvalidPath,
                "read_directory",
            ));
        }
        let directory = std::fs::read_dir(&path).map_err(|e| io_error(e, "read_directory"))?;
        Ok(Box::new(directory.map(|item| {
            let item = item.map_err(|e| io_error(e, "directory_entry"))?;
            let name = from_path(Path::new(&item.file_name()));
            // DirEntry metadata is no-follow on macOS. Avoid reconstructing and
            // validating a second absolute path buffer for every entry.
            #[cfg(target_os = "macos")]
            let metadata = item
                .metadata()
                .map_err(|e| io_error(e, "inspect"))
                .and_then(|m| {
                    let local = item.path();
                    super::macos::filesystem_metadata(&from_path(&local), &local, &m)
                });
            #[cfg(windows)]
            let metadata = NativePlatform::default().inspect(&from_path(&item.path()));
            Ok(Observation { name, metadata })
        })))
    }
    #[cfg(target_os = "macos")]
    fn usage_directory(&self, root: &NativePath) -> PlatformResult<DirectoryStream> {
        let directory = self.read_directory(root)?;
        let base = absolute(root)?;
        Ok(Box::new(directory.map(move |item| {
            let mut entry = item?;
            if let Ok(m) = &mut entry.metadata
                && m.kind == FileKind::File
                && m.resident()
                && let Ok(name) = crate::to_path(&entry.name)
            {
                super::macos::allocation_facts(&base.join(name), m);
            }
            Ok(entry)
        })))
    }
    fn inspect(&self, path: &NativePath) -> PlatformResult<FsMetadata> {
        let local = absolute(path)?;
        #[cfg(windows)]
        {
            super::windows::validate_filesystem_path(path)?;
        }
        let m = std::fs::symlink_metadata(&local).map_err(|e| io_error(e, "inspect"))?;
        #[cfg(target_os = "macos")]
        {
            super::macos::filesystem_metadata(path, &local, &m)
        }
        #[cfg(target_os = "windows")]
        {
            super::windows::filesystem_metadata(path, &local, &m)
        }
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn pre_epoch_times_preserve_subseconds() {
        assert_eq!(
            timestamp(Ok(UNIX_EPOCH - std::time::Duration::from_millis(1500))),
            Some(Timestamp {
                seconds: -2,
                nanos: 500_000_000
            })
        );
    }
}
