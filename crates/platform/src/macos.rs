use crate::common::{absolute, from_path, io_error, validate_clipboard};
use explorer_application::platform::*;
use objc2::{MainThreadMarker, rc::Retained, runtime::ProtocolObject};
use objc2_app_kit::*;
use objc2_foundation::*;
use std::{
    ffi::{CStr, CString},
    os::unix::{ffi::OsStrExt, fs::MetadataExt},
    ptr::NonNull,
};

#[derive(Default)]
pub struct MacPlatform {
    clipboard_name: Option<String>,
}
impl MacPlatform {
    /// A private pasteboard for tests/tools; never reads or replaces the user's clipboard.
    pub fn isolated_clipboard() -> PlatformResult<Self> {
        main_thread("clipboard")?;
        Ok(Self {
            clipboard_name: Some(NSPasteboard::pasteboardWithUniqueName().name().to_string()),
        })
    }
    fn pasteboard(&self) -> Retained<NSPasteboard> {
        match &self.clipboard_name {
            Some(name) => NSPasteboard::pasteboardWithName(&NSString::from_str(name)),
            None => NSPasteboard::generalPasteboard(),
        }
    }
}
fn err(kind: PlatformErrorKind, op: &'static str) -> PlatformError {
    PlatformError::new(kind, op)
}
fn cocoa(e: Retained<NSError>, op: &'static str) -> PlatformError {
    // Preserve a numeric diagnostic only; localized descriptions can contain private paths.
    PlatformError {
        kind: PlatformErrorKind::OsError,
        operation: op,
        native_code: Some(e.code() as i64),
    }
}
fn file_url(path: &NativePath) -> PlatformResult<Retained<NSURL>> {
    let p = absolute(path)?;
    let bytes = CString::new(p.as_os_str().as_bytes())
        .map_err(|_| err(PlatformErrorKind::InvalidPath, "file_url"))?;
    // SAFETY: CString owns a valid NUL-terminated path throughout this synchronous copying call.
    Ok(unsafe {
        NSURL::fileURLWithFileSystemRepresentation_isDirectory_relativeToURL(
            NonNull::new(bytes.as_ptr().cast_mut()).expect("CString pointer"),
            false,
            None,
        )
    })
}
fn url_path(url: &NSURL) -> NativePath {
    // SAFETY: NSURL owns its NUL-terminated filesystem representation until this copy completes.
    NativePath::Unix(
        unsafe { CStr::from_ptr(url.fileSystemRepresentation().as_ptr()) }
            .to_bytes()
            .to_vec(),
    )
}
fn main_thread(op: &'static str) -> PlatformResult<()> {
    MainThreadMarker::new()
        .map(|_| ())
        .ok_or_else(|| err(PlatformErrorKind::WrongThread, op))
}
fn property(url: &NSURL, key: &NSString) -> Knowledge {
    let keys = NSArray::from_slice(&[key]);
    url.resourceValuesForKeys_error(&keys)
        .ok()
        .and_then(|d| d.objectForKey(key))
        .and_then(|v| {
            v.downcast_ref::<NSNumber>().map(|n| {
                if n.boolValue() {
                    Knowledge::Yes
                } else {
                    Knowledge::No
                }
            })
        })
        .unwrap_or(Knowledge::Unknown)
}
impl DirectoryProvider for MacPlatform {
    fn directory(&self, kind: UserDirectory) -> PlatformResult<NativePath> {
        let directory = match kind {
            UserDirectory::Home => {
                return Ok(NativePath::Unix(NSHomeDirectory().to_string().into_bytes()));
            }
            UserDirectory::Temporary => {
                return Ok(NativePath::Unix(
                    NSTemporaryDirectory().to_string().into_bytes(),
                ));
            }
            UserDirectory::Desktop => NSSearchPathDirectory::DesktopDirectory,
            UserDirectory::Documents => NSSearchPathDirectory::DocumentDirectory,
            UserDirectory::Downloads => NSSearchPathDirectory::DownloadsDirectory,
            UserDirectory::Pictures => NSSearchPathDirectory::PicturesDirectory,
            UserDirectory::Music => NSSearchPathDirectory::MusicDirectory,
            UserDirectory::Videos => NSSearchPathDirectory::MoviesDirectory,
            UserDirectory::ApplicationData | UserDirectory::LocalApplicationData => {
                NSSearchPathDirectory::ApplicationSupportDirectory
            }
            UserDirectory::Cache => NSSearchPathDirectory::CachesDirectory,
        };
        let urls = NSFileManager::defaultManager()
            .URLsForDirectory_inDomains(directory, NSSearchPathDomainMask::UserDomainMask);
        let url = urls
            .firstObject()
            .ok_or_else(|| err(PlatformErrorKind::Unavailable, "directory"))?;
        let mut path = crate::to_path(&url_path(&url))?;
        if matches!(
            kind,
            UserDirectory::ApplicationData
                | UserDirectory::LocalApplicationData
                | UserDirectory::Cache
        ) {
            path.push("dev.fileexplorer.desktop");
        }
        Ok(from_path(&path))
    }
}
impl VolumeProvider for MacPlatform {
    fn volume_space(&self, path: &NativePath) -> PlatformResult<VolumeSpace> {
        let path = absolute(path)?;
        let c = CString::new(path.as_os_str().as_bytes())
            .map_err(|_| err(PlatformErrorKind::InvalidPath, "volume_space"))?;
        let mut stats = std::mem::MaybeUninit::<libc::statfs>::uninit();
        // SAFETY: the NUL-terminated path and correctly sized writable output remain valid for this call.
        if unsafe { libc::statfs(c.as_ptr(), stats.as_mut_ptr()) } != 0 {
            return Err(io_error(std::io::Error::last_os_error(), "volume_space"));
        }
        // SAFETY: a successful statfs call initializes the complete statfs structure.
        let stats = unsafe { stats.assume_init() };
        let block = u64::from(stats.f_bsize);
        let bytes = |blocks: u64| {
            blocks
                .checked_mul(block)
                .ok_or_else(|| err(PlatformErrorKind::LimitExceeded, "volume_space"))
        };
        let filesystem: Vec<u8> = stats
            .f_fstypename
            .iter()
            .take_while(|&&v| v != 0)
            .map(|&v| v as u8)
            .collect();
        Ok(VolumeSpace {
            total: bytes(stats.f_blocks)?,
            free: bytes(stats.f_bfree)?,
            available: bytes(stats.f_bavail)?,
            filesystem: String::from_utf8_lossy(&filesystem).into_owned(),
        })
    }

    fn filesystem_capabilities(&self, path: &NativePath) -> PlatformResult<FilesystemCapabilities> {
        let p = absolute(path)?;
        std::fs::metadata(&p).map_err(|e| io_error(e, "capabilities"))?;
        let url = file_url(path)?;
        // SAFETY: these are immutable Foundation-exported NSString constants.
        let caps = unsafe {
            FilesystemCapabilities {
                case_sensitive: property(&url, NSURLVolumeSupportsCaseSensitiveNamesKey),
                case_preserving: property(&url, NSURLVolumeSupportsCasePreservedNamesKey),
                read_only: property(&url, NSURLVolumeIsReadOnlyKey),
                symbolic_links: property(&url, NSURLVolumeSupportsSymbolicLinksKey),
                hard_links: property(&url, NSURLVolumeSupportsHardLinksKey),
                persistent_permissions: property(&url, NSURLVolumeSupportsExtendedSecurityKey),
                max_component_units: None,
            }
        };
        let c = CString::new(p.as_os_str().as_bytes())
            .map_err(|_| err(PlatformErrorKind::InvalidPath, "capabilities"))?;
        // SAFETY: valid path string; pathconf only reads it and returns a scalar limit.
        let limit = unsafe { libc::pathconf(c.as_ptr(), libc::_PC_NAME_MAX) };
        Ok(FilesystemCapabilities {
            max_component_units: u32::try_from(limit).ok(),
            ..caps
        })
    }
    fn volumes(&self) -> PlatformResult<VolumeSnapshot> {
        let urls = NSFileManager::defaultManager()
            .mountedVolumeURLsIncludingResourceValuesForKeys_options(
                None,
                NSVolumeEnumerationOptions(0),
            )
            .ok_or_else(|| err(PlatformErrorKind::Unavailable, "volumes"))?;
        if urls.len() > 4096 {
            return Err(err(PlatformErrorKind::LimitExceeded, "volumes"));
        }
        let mut snapshot = VolumeSnapshot {
            volumes: Vec::new(),
            complete: true,
            unavailable_count: 0,
        };
        for i in 0..urls.len() {
            let url = urls.objectAtIndex(i);
            let path = url_path(&url);
            let caps = match self.filesystem_capabilities(&path) {
                Ok(v) => v,
                Err(_) => {
                    snapshot.complete = false;
                    snapshot.unavailable_count += 1;
                    continue;
                }
            };
            let kind = volume_kind(&url);
            snapshot.volumes.push(Volume {
                mount: path,
                label: url.lastPathComponent().map(|s| s.to_string()),
                kind,
                capabilities: caps,
            });
        }
        Ok(snapshot)
    }
}
impl MetadataProvider for MacPlatform {
    fn metadata(&self, path: &NativePath, follow: FollowLinks) -> PlatformResult<FileMetadata> {
        let p = absolute(path)?;
        let link_metadata = std::fs::symlink_metadata(&p).map_err(|e| io_error(e, "metadata"))?;
        let is_link = link_metadata.file_type().is_symlink();
        let m = if follow == FollowLinks::Yes {
            std::fs::metadata(&p).map_err(|e| io_error(e, "metadata"))?
        } else {
            link_metadata
        };
        let target = if is_link {
            Some(from_path(
                &std::fs::read_link(&p).map_err(|e| io_error(e, "read_link"))?,
            ))
        } else {
            None
        };
        let mount = if is_link {
            if follow == FollowLinks::No {
                Knowledge::No
            } else {
                Knowledge::Unknown
            }
        } else if !m.is_dir() {
            Knowledge::No
        } else {
            match p.parent() {
                None => Knowledge::Yes,
                Some(parent) => std::fs::metadata(parent)
                    .map(|v| {
                        if v.dev() != m.dev() {
                            Knowledge::Yes
                        } else {
                            Knowledge::No
                        }
                    })
                    .unwrap_or(Knowledge::Unknown),
            }
        };
        Ok(FileMetadata {
            is_directory: m.is_dir(),
            link: if is_link {
                LinkKind::Symbolic
            } else {
                LinkKind::None
            },
            link_target: target,
            is_mount_point: mount,
            size: m.len(),
            permissions: FilePermissions {
                read_only: m.mode() & 0o222 == 0,
                unix_mode: Some(m.mode() & 0o7777),
                acl_present: Knowledge::Unknown,
            },
            ownership: Ownership::Unix {
                user: m.uid(),
                group: m.gid(),
            },
        })
    }
}
impl ShellProvider for MacPlatform {
    fn file_icon(&self, path: &NativePath) -> PlatformResult<FileIcon> {
        main_thread("icon")?;
        let p = absolute(path)?;
        // The desktop broker checks identity on its worker before main-thread drawing.
        // AppKit's NSString-only icon API cannot faithfully accept every Unix byte path.
        let name = p
            .to_str()
            .ok_or_else(|| err(PlatformErrorKind::UnsupportedEncoding, "icon"))?;
        let icon = NSWorkspace::sharedWorkspace().iconForFile(&NSString::from_str(name));
        let mut rect = NSRect::new(NSPoint::new(0.0, 0.0), NSSize::new(64.0, 64.0));
        // SAFETY: the writable rectangle lives through the call; there are no untyped hints or borrowed contexts.
        let cg = unsafe { icon.CGImageForProposedRect_context_hints(&mut rect, None, None) }
            .ok_or_else(|| err(PlatformErrorKind::Unavailable, "icon"))?;
        use objc2::AnyThread;
        let rep = NSBitmapImageRep::initWithCGImage(NSBitmapImageRep::alloc(), &cg);
        if !(1..=1024).contains(&rep.pixelsWide()) || !(1..=1024).contains(&rep.pixelsHigh()) {
            return Err(err(PlatformErrorKind::LimitExceeded, "icon"));
        }
        // SAFETY: empty properties dictionary has no values of an incorrect property type.
        let png = unsafe {
            rep.representationUsingType_properties(NSBitmapImageFileType::PNG, &NSDictionary::new())
        }
        .ok_or_else(|| err(PlatformErrorKind::Unavailable, "icon"))?;
        if png.len() > 4 * 1024 * 1024 {
            return Err(err(PlatformErrorKind::LimitExceeded, "icon"));
        }
        Ok(FileIcon {
            encoding: IconEncoding::Png,
            bytes: png.to_vec(),
            width: rep.pixelsWide() as u32,
            height: rep.pixelsHigh() as u32,
        })
    }
    fn association(&self, path: &NativePath) -> PlatformResult<Option<FileAssociation>> {
        Ok(NSWorkspace::sharedWorkspace()
            .URLForApplicationToOpenURL(&*file_url(path)?)
            .map(|u| FileAssociation {
                application: url_path(&u),
            }))
    }
    fn open_file(&self, path: &NativePath) -> PlatformResult<()> {
        std::fs::metadata(absolute(path)?).map_err(|e| io_error(e, "open"))?;
        if NSWorkspace::sharedWorkspace().openURL(&*file_url(path)?) {
            Ok(())
        } else {
            Err(err(PlatformErrorKind::Unavailable, "open"))
        }
    }
    fn reveal_file(&self, path: &NativePath) -> PlatformResult<()> {
        std::fs::symlink_metadata(absolute(path)?).map_err(|e| io_error(e, "reveal"))?;
        NSWorkspace::sharedWorkspace()
            .activateFileViewerSelectingURLs(&NSArray::from_retained_slice(&[file_url(path)?]));
        Ok(()) // Native API acknowledges dispatch, not a subsequent Finder selection.
    }
    fn trash(&self, path: &NativePath) -> PlatformResult<TrashReceipt> {
        use explorer_application::operations::Native;
        let p = absolute(path)?;
        let parent = p
            .parent()
            .ok_or_else(|| err(PlatformErrorKind::InvalidPath, "trash"))?;
        let identity = |item: &std::path::Path| {
            std::fs::symlink_metadata(item)
                .and_then(|m| self.identity(item, &m))
                .map_err(|e| io_error(e, "trash"))
        };
        let receipt = self
            .trash_checked(&p, identity(parent)?, identity(&p)?)
            .map_err(|e| io_error(e, "trash"))?;
        Ok(TrashReceipt {
            original: path.clone(),
            trashed_location: receipt.as_deref().map(from_path),
        })
    }
}
impl ClipboardProvider for MacPlatform {
    fn read_clipboard(&self) -> PlatformResult<ClipboardContent> {
        main_thread("clipboard")?;
        let pb = self.pasteboard();
        let mut paths = Vec::new();
        if let Some(items) = pb.pasteboardItems() {
            if items.len() > 256 {
                return Err(err(PlatformErrorKind::LimitExceeded, "clipboard"));
            }
            for i in 0..items.len() {
                let item = items.objectAtIndex(i);
                // SAFETY: immutable AppKit type constant.
                if let Some(s) = item.stringForType(unsafe { NSPasteboardTypeFileURL }) {
                    if s.length() > 131072 {
                        return Err(err(PlatformErrorKind::LimitExceeded, "clipboard"));
                    }
                    let url = NSURL::URLWithString(&s)
                        .ok_or_else(|| err(PlatformErrorKind::InvalidPath, "clipboard"))?;
                    if !url.isFileURL() {
                        return Err(err(PlatformErrorKind::InvalidPath, "clipboard"));
                    }
                    paths.push(url_path(&url));
                }
            }
        }
        let content = if paths.is_empty() {
            // SAFETY: immutable AppKit type constant.
            match pb.stringForType(unsafe { NSPasteboardTypeString }) {
                Some(s) => {
                    if s.length() > 1_048_576 {
                        return Err(err(PlatformErrorKind::LimitExceeded, "clipboard"));
                    }
                    ClipboardContent::Text(s.to_string())
                }
                None if pb.types().is_some_and(|types| !types.is_empty()) => {
                    return Err(err(PlatformErrorKind::Unsupported, "clipboard_format"));
                }
                None => ClipboardContent::Empty,
            }
        } else {
            ClipboardContent::Files {
                paths,
                intent: TransferIntent::Copy,
            }
        };
        validate_clipboard(&content)?;
        Ok(content)
    }
    fn write_clipboard(&self, content: &ClipboardContent) -> PlatformResult<()> {
        main_thread("clipboard")?;
        validate_clipboard(content)?;
        let pb = self.pasteboard();
        let ok = match content {
            ClipboardContent::Empty => {
                pb.clearContents();
                true
            }
            ClipboardContent::Text(text) => {
                pb.clearContents();
                // SAFETY: immutable AppKit string type constant.
                pb.setString_forType(&NSString::from_str(text), unsafe { NSPasteboardTypeString })
            }
            ClipboardContent::Files {
                intent: TransferIntent::Cut,
                ..
            } => return Err(err(PlatformErrorKind::Unsupported, "clipboard_cut")),
            ClipboardContent::Files { paths, .. } => {
                let mut items = Vec::new();
                for p in paths {
                    let item = NSPasteboardItem::new();
                    let url = file_url(p)?
                        .absoluteString()
                        .ok_or_else(|| err(PlatformErrorKind::InvalidPath, "clipboard"))?;
                    // SAFETY: immutable AppKit file-URL type constant.
                    if !item.setString_forType(&url, unsafe { NSPasteboardTypeFileURL }) {
                        return Err(err(PlatformErrorKind::Unavailable, "clipboard"));
                    }
                    items.push(ProtocolObject::<dyn NSPasteboardWriting>::from_retained(
                        item,
                    ));
                }
                pb.clearContents();
                pb.writeObjects(&NSArray::from_retained_slice(&items))
            }
        };
        if ok {
            Ok(())
        } else {
            Err(err(PlatformErrorKind::Unavailable, "clipboard"))
        }
    }
}
impl DesktopProvider for MacPlatform {
    fn appearance(&self) -> PlatformResult<Appearance> {
        if NSWorkspace::sharedWorkspace().accessibilityDisplayShouldIncreaseContrast() {
            return Ok(Appearance::HighContrast);
        }
        let value = NSUserDefaults::standardUserDefaults()
            .stringForKey(&NSString::from_str("AppleInterfaceStyle"));
        Ok(if value.is_some_and(|s| s.to_string() == "Dark") {
            Appearance::Dark
        } else {
            Appearance::Light
        })
    }
    fn keyboard_conventions(&self) -> KeyboardConventions {
        KeyboardConventions {
            primary: PrimaryModifier::Command,
            open: "Command+O",
            rename: "Return",
            trash: "Command+Backspace",
            path_separator: '/',
        }
    }
}

pub(super) fn filesystem_metadata(
    path: &NativePath,
    local: &std::path::Path,
    m: &std::fs::Metadata,
) -> PlatformResult<explorer_application::filesystem::FsMetadata> {
    use explorer_application::filesystem::{FileKind, ObjectId};
    let mut info = crate::filesystem::base_metadata(local, m);
    info.link_count = Some(m.nlink());
    info.allocated_size = m.blocks().checked_mul(512);
    info.permissions.unix_mode = Some(m.mode() & 0o7777);
    info.object_id = Some(ObjectId {
        volume: m.dev(),
        file: u128::from(m.ino()),
    });
    info.volume_id = Some(m.dev());
    info.hidden |= std::os::macos::fs::MetadataExt::st_flags(m) & libc::UF_HIDDEN != 0;
    if info.kind == FileKind::File && managed(local).is_some() {
        objc2::rc::autoreleasepool(|_| {
            if let Ok(url) = file_url(path) {
                // SAFETY: metadata-only Foundation resource keys.
                unsafe {
                    use explorer_application::filesystem::CloudStatus;
                    let keys = NSArray::from_slice(&[
                        NSURLUbiquitousItemIsDownloadingKey,
                        NSURLUbiquitousItemIsUploadingKey,
                        NSURLUbiquitousItemDownloadingStatusKey,
                        NSURLUbiquitousItemIsUploadedKey,
                        NSURLUbiquitousItemHasUnresolvedConflictsKey,
                        NSURLIsUbiquitousItemKey,
                        NSURLUbiquitousItemDownloadingErrorKey,
                        NSURLUbiquitousItemUploadingErrorKey,
                    ]);
                    let Ok(values) = url.resourceValuesForKeys_error(&keys) else {
                        return;
                    };
                    let flag = |key: &NSString| {
                        values
                            .objectForKey(key)
                            .and_then(|v| v.downcast_ref::<NSNumber>().map(|n| n.boolValue()))
                    };
                    let downloading = flag(NSURLUbiquitousItemIsDownloadingKey);
                    let uploading = flag(NSURLUbiquitousItemIsUploadingKey);
                    info.syncing = downloading == Some(true) || uploading == Some(true);
                    let status = values
                        .objectForKey(NSURLUbiquitousItemDownloadingStatusKey)
                        .and_then(|v| v.downcast::<NSString>().ok());
                    if status.as_deref() == Some(NSURLUbiquitousItemDownloadingStatusNotDownloaded)
                    {
                        info.cloud_placeholder = Knowledge::Yes;
                    }
                    let conflict = flag(NSURLUbiquitousItemHasUnresolvedConflictsKey);
                    if conflict == Some(true)
                        || [
                            NSURLUbiquitousItemDownloadingErrorKey,
                            NSURLUbiquitousItemUploadingErrorKey,
                        ]
                        .iter()
                        .any(|k| {
                            values
                                .objectForKey(k)
                                .is_some_and(|v| v.downcast_ref::<NSError>().is_some())
                        })
                    {
                        info.cloud_status = Some(CloudStatus::Error);
                    } else if uploading == Some(false)
                        && downloading == Some(false)
                        && conflict == Some(false)
                        && flag(NSURLIsUbiquitousItemKey) == Some(true)
                        && flag(NSURLUbiquitousItemIsUploadedKey) == Some(true)
                        && status.as_deref() == Some(NSURLUbiquitousItemDownloadingStatusCurrent)
                        && info.resident()
                    {
                        info.cloud_status = Some(CloudStatus::ICloudCurrent);
                    }
                }
            }
        });
    }
    if info.kind == FileKind::Directory && info.resident() {
        // Keep Foundation autoreleased resource-query objects bounded during long worker scans.
        objc2::rc::autoreleasepool(|_| {
            if let Ok(url) = file_url(path) {
                // SAFETY: immutable Foundation resource keys, queried without following directory children.
                unsafe {
                    info.package = property(&url, NSURLIsPackageKey);
                    info.application_bundle = property(&url, NSURLIsApplicationKey);
                }
            }
        });
    } else {
        info.package = Knowledge::No;
        info.application_bundle = Knowledge::No;
    }
    Ok(info)
}

fn operation_path(p: &std::path::Path) -> std::io::Result<CString> {
    Ok(CString::new(p.as_os_str().as_bytes())?)
}
impl explorer_application::operations::Native for MacPlatform {
    fn check_residency(
        &self,
        path: &std::path::Path,
        metadata: &std::fs::Metadata,
    ) -> std::io::Result<()> {
        if !filesystem_metadata(&from_path(path), path, metadata)
            .map_err(std::io::Error::other)?
            .resident()
        {
            return Err(std::io::Error::other(
                "Download cloud-only items in Explorer or wait for sync, then refresh.",
            ));
        }
        Ok(())
    }
    fn open_read(&self, p: &std::path::Path) -> std::io::Result<std::fs::File> {
        use std::os::unix::fs::OpenOptionsExt;
        crate::providers::require_local(p)?;
        std::fs::OpenOptions::new()
            .read(true)
            .custom_flags(libc::O_NOFOLLOW | libc::O_NONBLOCK)
            .open(p)
    }
    fn remove_checked(
        &self,
        path: &std::path::Path,
        expected_parent: explorer_application::filesystem::ObjectId,
        expected: explorer_application::filesystem::ObjectId,
        folder: bool,
    ) -> std::io::Result<()> {
        use std::{
            io::{Error, ErrorKind},
            os::{
                fd::AsRawFd,
                unix::{ffi::OsStrExt, fs::OpenOptionsExt},
            },
        };
        let parent = path.parent().ok_or(ErrorKind::InvalidInput)?;
        let leaf =
            std::ffi::CString::new(path.file_name().ok_or(ErrorKind::InvalidInput)?.as_bytes())?;
        let dir = std::fs::File::options()
            .read(true)
            .custom_flags(libc::O_DIRECTORY | libc::O_NOFOLLOW)
            .open(parent)?;
        if self.identity(parent, &dir.metadata()?)? != expected_parent {
            return Err(ErrorKind::InvalidData.into());
        }
        let mut stat = std::mem::MaybeUninit::<libc::stat>::uninit();
        let fd = dir.as_raw_fd();
        // SAFETY: fd and terminated single component live through both calls.
        // fstatat initializes stat on success and never follows the final link.
        if unsafe {
            libc::fstatat(
                fd,
                leaf.as_ptr(),
                stat.as_mut_ptr(),
                libc::AT_SYMLINK_NOFOLLOW,
            )
        } != 0
        {
            return Err(Error::last_os_error());
        }
        // SAFETY: fstatat succeeded above.
        let stat = unsafe { stat.assume_init() };
        if stat.st_dev as u64 != expected.volume || u128::from(stat.st_ino) != expected.file {
            return Err(ErrorKind::InvalidData.into());
        }
        let flags = if folder { libc::AT_REMOVEDIR } else { 0 };
        // SAFETY: unlinkat uses the same owned directory descriptor and leaf.
        if unsafe { libc::unlinkat(fd, leaf.as_ptr(), flags) } != 0 {
            return Err(Error::last_os_error());
        }
        Ok(())
    }
    fn create_staging_dir(&self, path: &std::path::Path) -> std::io::Result<()> {
        use std::os::unix::fs::DirBuilderExt;
        std::fs::DirBuilder::new().mode(0o700).create(path)
    }
    fn copy(
        &self,
        from: &std::path::Path,
        to: &std::path::Path,
        bytes: u64,
        c: &explorer_application::operations::Control,
    ) -> std::io::Result<()> {
        use std::os::unix::fs::OpenOptionsExt;
        let input = self.open_read(from)?;
        let output = std::fs::OpenOptions::new()
            .create_new(true)
            .write(true)
            .mode(0o600)
            .open(to)?;
        explorer_application::operations::stream(input, output, bytes, c)
    }
    fn identity(
        &self,
        _: &std::path::Path,
        m: &std::fs::Metadata,
    ) -> std::io::Result<explorer_application::filesystem::ObjectId> {
        Ok(explorer_application::filesystem::ObjectId {
            volume: m.dev(),
            file: m.ino().into(),
        })
    }
    fn exclusive(&self, from: &std::path::Path, to: &std::path::Path) -> std::io::Result<()> {
        let (a, b) = (operation_path(from)?, operation_path(to)?);
        // SAFETY: Both terminated paths live through the synchronous exclusive rename.
        if unsafe { libc::renamex_np(a.as_ptr(), b.as_ptr(), libc::RENAME_EXCL) } != 0 {
            return Err(std::io::Error::last_os_error());
        }
        Ok(())
    }
    fn metadata(&self, from: &std::path::Path, to: &std::path::Path) -> std::io::Result<()> {
        let (a, b) = (operation_path(from)?, operation_path(to)?);
        // SAFETY: copyfile borrows both terminated strings, uses default state and follows neither link.
        if unsafe {
            libc::copyfile(
                a.as_ptr(),
                b.as_ptr(),
                std::ptr::null_mut(),
                libc::COPYFILE_METADATA | libc::COPYFILE_NOFOLLOW,
            )
        } != 0
        {
            return Err(std::io::Error::last_os_error());
        }
        Ok(())
    }
    fn link(
        &self,
        target: &std::path::Path,
        path: &std::path::Path,
        _: bool,
    ) -> std::io::Result<()> {
        std::os::unix::fs::symlink(target, path)
    }
    fn trash_checked(
        &self,
        path: &std::path::Path,
        expected_parent: explorer_application::filesystem::ObjectId,
        expected: explorer_application::filesystem::ObjectId,
    ) -> std::io::Result<Option<std::path::PathBuf>> {
        use std::{fs, io::Error, os::unix::fs::OpenOptionsExt};
        let changed = || Error::other("Cannot establish a stable Trash target. Refresh and retry.");
        let parent = path.parent().ok_or_else(changed)?;
        if !trash_available(&from_path(parent)) {
            return Err(Error::new(
                std::io::ErrorKind::Unsupported,
                "Recoverable Trash unavailable",
            ));
        }
        let dir = fs::File::options()
            .read(true)
            .custom_flags(libc::O_DIRECTORY | libc::O_NOFOLLOW)
            .open(parent)?;
        if self.identity(parent, &dir.metadata()?)? != expected_parent {
            return Err(changed());
        }
        // A file reference follows an object instead of a replacement at its old name.
        // Refuse ambiguous hard links, symlinks and volumes without file references.
        let meta = fs::symlink_metadata(path)?;
        if meta.is_symlink()
            || (meta.is_file() && meta.nlink() != 1)
            || self.identity(path, &meta)? != expected
        {
            return Err(changed());
        }
        let url = file_url(&from_path(path)).map_err(Error::other)?;
        let reference = url.fileReferenceURL().ok_or_else(changed)?;
        let resolved = crate::to_path(&url_path(&*reference.filePathURL().ok_or_else(changed)?))
            .map_err(Error::other)?;
        let current = fs::symlink_metadata(path)?;
        if resolved.file_name() != path.file_name()
            || self.identity(&resolved, &fs::symlink_metadata(&resolved)?)? != expected
            || self.identity(
                parent,
                &fs::symlink_metadata(resolved.parent().ok_or_else(changed)?)?,
            )? != expected_parent
            || self.identity(parent, &fs::symlink_metadata(parent)?)? != expected_parent
            || self.identity(path, &current)? != expected
            || current.is_symlink()
            || (current.is_file() && current.nlink() != 1)
        {
            return Err(changed());
        }
        let mut result = None;
        NSFileManager::defaultManager()
            .trashItemAtURL_resultingItemURL_error(&reference, Some(&mut result))
            .map_err(|e| Error::other(cocoa(e, "trash")))?;
        result
            .as_deref()
            .map(|url| crate::to_path(&url_path(url)).map_err(Error::other))
            .transpose()
    }
}

/// Request packed scan-only attributes without opening a data fork. Unsupported
/// fields are omitted by the kernel, so advance only for returned attributes.
pub(super) fn allocation_facts(
    path: &std::path::Path,
    info: &mut explorer_application::filesystem::FsMetadata,
) {
    use libc::{ATTR_CMNEXT_CLONEID, ATTR_CMNEXT_EXT_FLAGS, ATTR_CMNEXT_PRIVATESIZE};
    let Ok(path) = operation_path(path) else {
        return;
    };
    let mut attrs = libc::attrlist {
        bitmapcount: libc::ATTR_BIT_MAP_COUNT,
        reserved: 0,
        commonattr: libc::ATTR_CMN_RETURNED_ATTRS,
        volattr: 0,
        dirattr: 0,
        fileattr: 0,
        forkattr: ATTR_CMNEXT_PRIVATESIZE | ATTR_CMNEXT_CLONEID | ATTR_CMNEXT_EXT_FLAGS,
    };
    // u32 length, attribute_set_t (5 u32s), up to three 64-bit values.
    let mut data = [0u8; 48];
    // SAFETY: NUL-terminated path and live, writable buffers with exact lengths.
    if unsafe {
        libc::getattrlist(
            path.as_ptr(),
            std::ptr::from_mut(&mut attrs).cast(),
            data.as_mut_ptr().cast(),
            data.len(),
            libc::FSOPT_NOFOLLOW | libc::FSOPT_ATTR_CMN_EXTENDED,
        )
    } != 0
    {
        return;
    }
    let len = u32::from_ne_bytes(data[..4].try_into().unwrap()) as usize;
    let mask = u32::from_ne_bytes(data[20..24].try_into().unwrap());
    let Some(values) = data.get(24..len) else {
        return;
    };
    let mut fields = values.as_chunks::<8>().0.iter();
    let mut read = |bit| {
        if mask & bit == 0 {
            return None;
        }
        Some(u64::from_ne_bytes(*fields.next()?))
    };
    info.private_size = read(ATTR_CMNEXT_PRIVATESIZE).filter(|n| *n <= i64::MAX as u64);
    let id = read(ATTR_CMNEXT_CLONEID);
    // EF_SHARES_ALL_BLOCKS (sys/stat.h). Possible sharing alone is insufficient.
    if read(ATTR_CMNEXT_EXT_FLAGS).is_some_and(|flags| flags & 0x40 != 0) {
        info.clone_id = id.filter(|v| *v != 0);
    }
}

// Darwin sys/resource.h. Default deny applies to all workers and their decoders.
// Only an isolated, short-lived download thread opts in. Never reuse it for a scan.
pub(super) fn materialization_policy(authorized_thread: bool) -> std::io::Result<()> {
    unsafe extern "C" {
        fn setiopolicy_np(iotype: i32, scope: i32, policy: i32) -> i32;
    }
    let (scope, policy) = if authorized_thread { (1, 2) } else { (0, 1) };
    // SAFETY: integer constants for VFS_MATERIALIZE_DATALESS_FILES and process/thread policy.
    if unsafe { setiopolicy_np(3, scope, policy) } != 0 {
        return Err(std::io::Error::last_os_error());
    }
    Ok(())
}

pub(super) fn download(
    parent: &std::path::Path,
    leaf: &std::path::Path,
    root: explorer_application::filesystem::ObjectId,
    id: explorer_application::filesystem::ObjectId,
) -> std::io::Result<()> {
    std::thread::scope(|scope| {
        std::thread::Builder::new()
            .name("authorized-download".into())
            .spawn_scoped(scope, || {
                materialization_policy(true)?;
                let mut file = crate::thumbnail::open_verified(parent, leaf, root, id)?;
                std::io::copy(&mut file, &mut std::io::sink())?;
                Ok(())
            })?
            .join()
            .map_err(|_| std::io::Error::other("Download worker stopped"))?
    })
}

fn managed(path: &std::path::Path) -> Option<String> {
    static LIBRARY: std::sync::OnceLock<std::path::PathBuf> = std::sync::OnceLock::new();
    let library = LIBRARY.get_or_init(|| std::env::home_dir().unwrap_or_default().join("Library"));
    let rel = path.strip_prefix(library).ok()?;
    if rel.starts_with("Mobile Documents") {
        return Some("iCloud Drive".into());
    }
    Some(
        rel.strip_prefix("CloudStorage")
            .ok()?
            .components()
            .next()?
            .as_os_str()
            .to_string_lossy()
            .into_owned(),
    )
}

pub(super) fn location(path: &NativePath, local: &std::path::Path) -> (VolumeKind, Option<String>) {
    let managed = managed(local);
    let Ok(url) = file_url(path) else {
        return (VolumeKind::Unknown, managed);
    };
    (volume_kind(&url), managed)
}

pub(super) fn trash_available(path: &NativePath) -> bool {
    // Do not create a Trash directory or probe by moving a file. Foundation
    // still decides per-item access and volume support at the actual move.
    file_url(path).is_ok_and(|url| {
        // SAFETY: these are immutable Foundation resource-key constants.
        unsafe {
            property(&url, NSURLVolumeIsLocalKey) == Knowledge::Yes
                && property(&url, NSURLVolumeIsReadOnlyKey) == Knowledge::No
                && property(&url, NSURLVolumeSupportsPersistentIDsKey) == Knowledge::Yes
                && url
                    .fileReferenceURL()
                    .and_then(|reference| reference.filePathURL())
                    .is_some()
        }
    })
}

fn volume_kind(url: &NSURL) -> VolumeKind {
    // SAFETY: immutable Foundation resource-key constants.
    unsafe {
        if property(url, NSURLVolumeIsLocalKey) == Knowledge::No {
            VolumeKind::Network
        } else if property(url, NSURLVolumeIsRemovableKey) == Knowledge::Yes {
            VolumeKind::Removable
        } else {
            match property(url, NSURLVolumeIsInternalKey) {
                Knowledge::Yes => VolumeKind::Internal,
                Knowledge::No => VolumeKind::External,
                _ => VolumeKind::Unknown,
            }
        }
    }
}
