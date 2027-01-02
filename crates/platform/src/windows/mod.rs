use crate::common::{absolute, from_path, io_error};
use explorer_application::platform::*;
use std::{ffi::c_void, mem::size_of, os::windows::fs::MetadataExt, ptr};
use windows::Win32::UI::Accessibility::HIGHCONTRASTW;
use windows::{
    Win32::{
        Foundation::*,
        Security::{Authorization::*, *},
        Storage::FileSystem::*,
        System::{Com::*, IO::*, Ioctl::*, Registry::*},
        UI::{Shell::*, WindowsAndMessaging::*},
    },
    core::{PCWSTR, PWSTR, w},
};
mod clipboard;
mod shell;
pub(super) use shell::trash_available;
mod recycle;
#[derive(Default)]
pub struct WindowsPlatform {}
fn err(kind: PlatformErrorKind, op: &'static str) -> PlatformError {
    PlatformError::new(kind, op)
}
fn win(e: windows::core::Error, op: &'static str) -> PlatformError {
    let kind = match e.code().0 as u32 {
        0x80070002 | 0x80070003 => PlatformErrorKind::NotFound,
        0x80070005 => PlatformErrorKind::PermissionDenied,
        _ => PlatformErrorKind::OsError,
    };
    PlatformError {
        kind,
        operation: op,
        native_code: Some(i64::from(e.code().0)),
    }
}
fn wide(path: &NativePath) -> PlatformResult<Vec<u16>> {
    absolute(path)?;
    let NativePath::Windows(units) = path else {
        return Err(err(PlatformErrorKind::UnsupportedEncoding, "path"));
    };
    if units.len() >= 32767 {
        return Err(err(PlatformErrorKind::LimitExceeded, "path"));
    }
    if matches!(
        crate::paths::windows_path_kind(units),
        crate::paths::WindowsPathKind::Device
    ) {
        return Err(err(PlatformErrorKind::InvalidPath, "device_path"));
    }
    let mut value = units.clone();
    value.push(0);
    Ok(value)
}
fn native(buffer: &[u16]) -> NativePath {
    NativePath::Windows(buffer.iter().copied().take_while(|u| *u != 0).collect())
}
struct OwnedHandle(HANDLE);
impl Drop for OwnedHandle {
    fn drop(&mut self) {
        // SAFETY: owned Win32 file or token handle, closed once by this guard.
        unsafe {
            let _ = CloseHandle(self.0);
        }
    }
}
struct LocalAllocation(*mut c_void);
impl Drop for LocalAllocation {
    fn drop(&mut self) {
        // SAFETY: this pointer was allocated by a documented LocalAlloc-family API.
        unsafe {
            let _ = LocalFree(Some(HLOCAL(self.0)));
        }
    }
}
struct ComApartment;
impl ComApartment {
    fn enter() -> PlatformResult<Self> {
        // SAFETY: initialization is balanced by Drop on this same thread. RPC_E_CHANGED_MODE is rejected.
        unsafe {
            CoInitializeEx(None, COINIT_APARTMENTTHREADED)
                .ok()
                .map_err(|e| win(e, "com_init"))?;
        }
        Ok(Self)
    }
}
impl Drop for ComApartment {
    fn drop(&mut self) {
        // SAFETY: balances successful thread-local CoInitializeEx.
        unsafe {
            CoUninitialize();
        }
    }
}
fn volume_root(path: &NativePath) -> PlatformResult<Vec<u16>> {
    let p = wide(path)?;
    let mut buffer = vec![0u16; 32768];
    // SAFETY: p and output buffer are valid for the duration of this bounded call.
    unsafe {
        GetVolumePathNameW(PCWSTR(p.as_ptr()), &mut buffer).map_err(|e| win(e, "volume_root"))?;
    }
    buffer.truncate(
        buffer
            .iter()
            .position(|u| *u == 0)
            .unwrap_or(buffer.len() - 1)
            + 1,
    );
    Ok(buffer)
}
fn handle(path: &NativePath, follow: FollowLinks, access: u32) -> PlatformResult<OwnedHandle> {
    let p = wide(path)?;
    let flags = if follow == FollowLinks::No {
        FILE_FLAG_BACKUP_SEMANTICS | FILE_FLAG_OPEN_REPARSE_POINT | FILE_FLAG_OPEN_NO_RECALL
    } else {
        FILE_FLAG_BACKUP_SEMANTICS
    };
    // SAFETY: input path is NUL-terminated; no borrowed handles or security structures outlive this call.
    unsafe {
        CreateFileW(
            PCWSTR(p.as_ptr()),
            access,
            FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
            None,
            OPEN_EXISTING,
            flags,
            None,
        )
        .map(OwnedHandle)
        .map_err(|e| win(e, "open_metadata"))
    }
}
impl DirectoryProvider for WindowsPlatform {
    fn directory(&self, kind: UserDirectory) -> PlatformResult<NativePath> {
        if kind == UserDirectory::Temporary {
            return Ok(from_path(&std::env::temp_dir()));
        }
        let id = match kind {
            UserDirectory::Home => FOLDERID_Profile,
            UserDirectory::Desktop => FOLDERID_Desktop,
            UserDirectory::Documents => FOLDERID_Documents,
            UserDirectory::Downloads => FOLDERID_Downloads,
            UserDirectory::Pictures => FOLDERID_Pictures,
            UserDirectory::Music => FOLDERID_Music,
            UserDirectory::Videos => FOLDERID_Videos,
            UserDirectory::ApplicationData => FOLDERID_RoamingAppData,
            UserDirectory::LocalApplicationData | UserDirectory::Cache => FOLDERID_LocalAppData,
            UserDirectory::Temporary => unreachable!(),
        };
        // SAFETY: valid known-folder GUID; returned string is copied then freed with CoTaskMemFree.
        let mut path = unsafe {
            let raw = SHGetKnownFolderPath(&id, KF_FLAG_DONT_VERIFY, None)
                .map_err(|e| win(e, "directory"))?;
            let result = NativePath::Windows(raw.as_wide().to_vec());
            CoTaskMemFree(Some(raw.0.cast()));
            crate::to_path(&result)?
        };
        if matches!(
            kind,
            UserDirectory::ApplicationData
                | UserDirectory::LocalApplicationData
                | UserDirectory::Cache
        ) {
            path.push("FileExplorer");
            if kind == UserDirectory::Cache {
                path.push("Cache");
            }
        }
        Ok(from_path(&path))
    }
}
impl VolumeProvider for WindowsPlatform {
    fn volume_space(&self, path: &NativePath) -> PlatformResult<VolumeSpace> {
        let root = volume_root(path)?;
        let (mut available, mut total, mut free) = (0u64, 0u64, 0u64);
        let mut filesystem = [0u16; 256];
        // SAFETY: root is NUL-terminated and all outputs are valid, correctly sized native buffers.
        unsafe {
            GetDiskFreeSpaceExW(
                PCWSTR(root.as_ptr()),
                Some(&mut available),
                Some(&mut total),
                Some(&mut free),
            )
            .map_err(|e| win(e, "volume_space"))?;
            GetVolumeInformationW(
                PCWSTR(root.as_ptr()),
                None,
                None,
                None,
                None,
                Some(&mut filesystem),
            )
            .map_err(|e| win(e, "volume_space"))?;
        }
        let end = filesystem
            .iter()
            .position(|&c| c == 0)
            .unwrap_or(filesystem.len());
        Ok(VolumeSpace {
            total,
            free,
            available,
            filesystem: String::from_utf16_lossy(&filesystem[..end]),
        })
    }

    fn filesystem_capabilities(&self, path: &NativePath) -> PlatformResult<FilesystemCapabilities> {
        let root = volume_root(path)?;
        let mut flags = 0;
        let mut max = 0;
        // SAFETY: bounded native path and valid scalar outputs.
        unsafe {
            GetVolumeInformationW(
                PCWSTR(root.as_ptr()),
                None,
                None,
                Some(&mut max),
                Some(&mut flags),
                None,
            )
            .map_err(|e| win(e, "capabilities"))?;
        }
        let yes = |bit| {
            if flags & bit != 0 {
                Knowledge::Yes
            } else {
                Knowledge::No
            }
        };
        let p = absolute(path)?;
        let dir = if p.is_dir() {
            p.clone()
        } else {
            p.parent()
                .ok_or_else(|| err(PlatformErrorKind::InvalidPath, "capabilities"))?
                .to_owned()
        };
        let mut case = Knowledge::Unknown;
        if let Ok(h) = handle(&from_path(&dir), FollowLinks::Yes, FILE_READ_ATTRIBUTES.0) {
            let mut info = FILE_CASE_SENSITIVE_INFO::default();
            // SAFETY: output points to the exact structure required by FileCaseSensitiveInfo.
            if unsafe {
                GetFileInformationByHandleEx(
                    h.0,
                    FileCaseSensitiveInfo,
                    ptr::from_mut(&mut info).cast(),
                    size_of::<FILE_CASE_SENSITIVE_INFO>() as u32,
                )
            }
            .is_ok()
            {
                case = if info.Flags & 1 != 0 {
                    Knowledge::Yes
                } else {
                    Knowledge::No
                };
            }
        }
        Ok(FilesystemCapabilities {
            case_sensitive: case,
            case_preserving: yes(2),
            read_only: yes(0x80000),
            symbolic_links: yes(0x80),
            hard_links: yes(0x400000),
            persistent_permissions: yes(8),
            max_component_units: Some(max),
        })
    }
    fn volumes(&self) -> PlatformResult<VolumeSnapshot> {
        let mut roots = std::collections::BTreeSet::new();
        let mut unavailable = 0;
        let mut volume = vec![0u16; 1024];
        // SAFETY: output buffers and enumeration handle are valid; FindVolumeClose is always called.
        unsafe {
            let enumeration = FindFirstVolumeW(&mut volume).map_err(|e| win(e, "volumes"))?;
            loop {
                let mut mounts = vec![0u16; 32768];
                let mut required = 0;
                if GetVolumePathNamesForVolumeNameW(
                    PCWSTR(volume.as_ptr()),
                    Some(&mut mounts),
                    &mut required,
                )
                .is_ok()
                {
                    for part in mounts.split(|u| *u == 0).take_while(|p| !p.is_empty()) {
                        roots.insert(part.to_vec());
                    }
                } else {
                    unavailable += 1;
                }
                if roots.len() > 4096 {
                    let _ = FindVolumeClose(enumeration);
                    return Err(err(PlatformErrorKind::LimitExceeded, "volumes"));
                }
                if let Err(e) = FindNextVolumeW(enumeration, &mut volume) {
                    if e.code()
                        != windows::core::HRESULT::from_components(1, 7, ERROR_NO_MORE_FILES.0)
                    {
                        unavailable += 1;
                    }
                    break;
                }
            }
            let _ = FindVolumeClose(enumeration);
            let mut drives = vec![0u16; 32768];
            let n = GetLogicalDriveStringsW(Some(&mut drives));
            if n == 0 || n as usize >= drives.len() {
                unavailable += 1;
            } else {
                for part in drives[..n as usize]
                    .split(|u| *u == 0)
                    .filter(|p| !p.is_empty())
                {
                    roots.insert(part.to_vec());
                }
            }
        }
        let mut result = Vec::new();
        for units in roots {
            let path = NativePath::Windows(units);
            let caps = match self.filesystem_capabilities(&path) {
                Ok(v) => v,
                Err(_) => {
                    unavailable += 1;
                    continue;
                }
            };
            let raw = wide(&path)?;
            // SAFETY: valid root string, query has no side effects.
            let kind = match unsafe { GetDriveTypeW(PCWSTR(raw.as_ptr())) } {
                2 => VolumeKind::Removable,
                4 => VolumeKind::Network,
                3 => storage_kind(&path),
                _ => VolumeKind::Unknown,
            };
            result.push(Volume {
                mount: path,
                label: None,
                kind,
                capabilities: caps,
            });
        }
        Ok(VolumeSnapshot {
            volumes: result,
            complete: unavailable == 0,
            unavailable_count: unavailable,
        })
    }
}
// Query-only volume handle. Do not enable the journal or request elevation.
fn volume_query_handle(path: &NativePath) -> Option<OwnedHandle> {
    let root = volume_root(path).ok()?;
    let mut guid = [0u16; 1024];
    // SAFETY: root is NUL terminated, guid has a bounded native output buffer,
    // and the trailing separator is removed only from a complete volume name.
    unsafe {
        if GetDriveTypeW(PCWSTR(root.as_ptr())) != 3 {
            return None;
        }
        GetVolumeNameForVolumeMountPointW(PCWSTR(root.as_ptr()), &mut guid).ok()?;
        let n = guid.iter().position(|u| *u == 0)?;
        if n < 2 || guid[n - 1] != 92 {
            return None;
        }
        guid[n - 1] = 0;
        CreateFileW(
            PCWSTR(guid.as_ptr()),
            0,
            FILE_SHARE_READ | FILE_SHARE_WRITE,
            None,
            OPEN_EXISTING,
            FILE_FLAGS_AND_ATTRIBUTES(0),
            None,
        )
        .ok()
        .map(OwnedHandle)
    }
}

pub(crate) fn journal_checkpoint(
    path: &std::path::Path,
) -> Option<crate::monitoring::JournalCheckpoint> {
    let h = volume_query_handle(&from_path(path))?;
    let mut data = USN_JOURNAL_DATA_V0::default();
    let size = size_of::<USN_JOURNAL_DATA_V0>() as u32;
    let mut received = 0;
    // SAFETY: synchronous metadata query, no input or borrowed storage after return.
    unsafe {
        DeviceIoControl(
            h.0,
            FSCTL_QUERY_USN_JOURNAL,
            None,
            0,
            Some(ptr::from_mut(&mut data).cast()),
            size,
            Some(&mut received),
            None,
        )
        .ok()?;
    }
    if received != size {
        return None;
    }
    crate::monitoring::JournalCheckpoint::new(
        data.UsnJournalID,
        data.FirstUsn,
        data.LowestValidUsn,
        data.NextUsn,
    )
}

fn storage_kind(path: &NativePath) -> VolumeKind {
    let Some(h) = volume_query_handle(path) else {
        return VolumeKind::Unknown;
    };
    // SAFETY: query and byte buffer live through the synchronous operation.
    // Check the returned length before reading the unaligned descriptor.
    unsafe {
        let query = STORAGE_PROPERTY_QUERY {
            PropertyId: StorageDeviceProperty,
            QueryType: PropertyStandardQuery,
            ..Default::default()
        };
        let mut output = vec![0u8; 1024];
        let mut received = 0;
        if DeviceIoControl(
            h.0,
            IOCTL_STORAGE_QUERY_PROPERTY,
            Some(ptr::from_ref(&query).cast()),
            size_of::<STORAGE_PROPERTY_QUERY>() as u32,
            Some(output.as_mut_ptr().cast()),
            output.len() as u32,
            Some(&mut received),
            None,
        )
        .is_err()
            || received < size_of::<STORAGE_DEVICE_DESCRIPTOR>() as u32
        {
            return VolumeKind::Unknown;
        }
        let d = ptr::read_unaligned(output.as_ptr().cast::<STORAGE_DEVICE_DESCRIPTOR>());
        if d.RemovableMedia != 0 {
            return VolumeKind::Removable;
        }
        if [BusTypeUsb, BusType1394, BusTypeSd, BusTypeMmc].contains(&d.BusType) {
            VolumeKind::External
        } else if [BusTypeNvme, BusTypeSata, BusTypeAta, BusTypeUfs, BusTypeSCM]
            .contains(&d.BusType)
        {
            VolumeKind::Internal
        } else {
            VolumeKind::Unknown
        }
    }
}
fn sid_string(sid: PSID) -> PlatformResult<String> {
    if sid.0.is_null() {
        return Err(err(PlatformErrorKind::Unavailable, "ownership"));
    }
    // SAFETY: caller holds the security descriptor owning this SID; converted string is LocalFree-owned.
    unsafe {
        let mut s = PWSTR::null();
        ConvertSidToStringSidW(sid, &mut s).map_err(|e| win(e, "ownership"))?;
        let _guard = LocalAllocation(s.0.cast());
        s.to_string()
            .map_err(|_| err(PlatformErrorKind::OsError, "ownership"))
    }
}
impl MetadataProvider for WindowsPlatform {
    fn metadata(&self, path: &NativePath, follow: FollowLinks) -> PlatformResult<FileMetadata> {
        let p = absolute(path)?;
        let original = std::fs::symlink_metadata(&p).map_err(|e| io_error(e, "metadata"))?;
        let raw = handle(path, FollowLinks::No, READ_CONTROL.0)?;
        let mut tag = FILE_ATTRIBUTE_TAG_INFO::default();
        // SAFETY: exact size/type for FileAttributeTagInfo and owned open handle.
        unsafe {
            GetFileInformationByHandleEx(
                raw.0,
                FileAttributeTagInfo,
                ptr::from_mut(&mut tag).cast(),
                size_of::<FILE_ATTRIBUTE_TAG_INFO>() as u32,
            )
            .map_err(|e| win(e, "metadata"))?;
        }
        let link = match tag.ReparseTag {
            0xA000000C => LinkKind::Symbolic,
            0xA0000003 => LinkKind::Junction,
            _ if original.file_attributes() & 0x400 != 0 => LinkKind::OtherReparsePoint,
            _ => LinkKind::None,
        };
        let target = if matches!(link, LinkKind::Symbolic | LinkKind::Junction) {
            Some(from_path(
                &std::fs::read_link(&p).map_err(|e| io_error(e, "read_link"))?,
            ))
        } else {
            None
        };
        let m = if follow == FollowLinks::Yes {
            std::fs::metadata(&p).map_err(|e| io_error(e, "metadata"))?
        } else {
            original
        };
        let selected = if follow == FollowLinks::Yes {
            handle(path, follow, READ_CONTROL.0)?
        } else {
            raw
        };
        let mut owner = PSID::default();
        let mut group = PSID::default();
        let mut dacl = ptr::null_mut();
        let mut descriptor = PSECURITY_DESCRIPTOR::default();
        // SAFETY: valid owned file handle and output pointers; descriptor allocation lives until SID strings are copied.
        let (ownership, acl) = unsafe {
            GetSecurityInfo(
                selected.0,
                SE_FILE_OBJECT,
                OWNER_SECURITY_INFORMATION | GROUP_SECURITY_INFORMATION | DACL_SECURITY_INFORMATION,
                Some(&mut owner),
                Some(&mut group),
                Some(&mut dacl),
                None,
                Some(&mut descriptor),
            )
            .ok()
            .map_err(|e| win(e, "permissions"))?;
            let _allocation = LocalAllocation(descriptor.0);
            (
                Ownership::Windows {
                    owner_sid: sid_string(owner)?,
                    group_sid: if group.0.is_null() {
                        None
                    } else {
                        Some(sid_string(group)?)
                    },
                },
                if dacl.is_null() {
                    Knowledge::No
                } else {
                    Knowledge::Yes
                },
            )
        };
        let root = volume_root(path)?;
        let normalized = |v: &[u16]| v.iter().copied().filter(|u| *u != 0).collect::<Vec<_>>();
        let mut input = normalized(&wide(path)?);
        if input.last() != Some(&92) {
            input.push(92);
        }
        let mount = if input == normalized(&root) {
            Knowledge::Yes
        } else {
            Knowledge::No
        };
        Ok(FileMetadata {
            is_directory: m.is_dir(),
            link,
            link_target: target,
            is_mount_point: mount,
            size: m.len(),
            permissions: FilePermissions {
                read_only: m.permissions().readonly(),
                unix_mode: None,
                acl_present: acl,
            },
            ownership,
        })
    }
}
impl DesktopProvider for WindowsPlatform {
    fn appearance(&self) -> PlatformResult<Appearance> {
        // SAFETY: structure size and DWORD buffers match the documented native APIs.
        unsafe {
            let mut contrast = HIGHCONTRASTW {
                cbSize: size_of::<HIGHCONTRASTW>() as u32,
                ..Default::default()
            };
            if SystemParametersInfoW(
                SPI_GETHIGHCONTRAST,
                contrast.cbSize,
                Some(ptr::from_mut(&mut contrast).cast()),
                SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS(0),
            )
            .is_ok()
                && contrast.dwFlags.0 & 1 != 0
            {
                return Ok(Appearance::HighContrast);
            }
            let mut value = 0u32;
            let mut size = 4u32;
            let status = RegGetValueW(
                HKEY_CURRENT_USER,
                w!("Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize"),
                w!("AppsUseLightTheme"),
                RRF_RT_REG_DWORD,
                None,
                Some(ptr::from_mut(&mut value).cast()),
                Some(&mut size),
            );
            Ok(if status.is_ok() {
                if value == 0 {
                    Appearance::Dark
                } else {
                    Appearance::Light
                }
            } else {
                Appearance::Unknown
            })
        }
    }
    fn keyboard_conventions(&self) -> KeyboardConventions {
        KeyboardConventions {
            primary: PrimaryModifier::Control,
            open: "Enter",
            rename: "F2",
            trash: "Delete",
            path_separator: char::from(92),
        }
    }
}

pub(super) fn validate_filesystem_path(path: &NativePath) -> PlatformResult<()> {
    wide(path).map(|_| ())
}
pub(super) fn filesystem_metadata(
    path: &NativePath,
    local: &std::path::Path,
    m: &std::fs::Metadata,
) -> PlatformResult<explorer_application::filesystem::FsMetadata> {
    use explorer_application::filesystem::{FileKind, ObjectId};
    let mut info = crate::filesystem::base_metadata(local, m);
    // Dot prefixes are not the native Windows hidden attribute.
    info.hidden = m.file_attributes() & FILE_ATTRIBUTE_HIDDEN.0 != 0;
    info.package = Knowledge::No;
    info.application_bundle = Knowledge::No;
    let ordinary_kind = info.kind;
    if m.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT.0 != 0 {
        info.kind = FileKind::Other;
    }
    // Optional facts may be unavailable even when ordinary stat metadata is readable.
    if let Ok(h) = handle(path, FollowLinks::No, FILE_READ_ATTRIBUTES.0) {
        let mut standard = FILE_STANDARD_INFO::default();
        let mut id = FILE_ID_INFO::default();
        let mut tag = FILE_ATTRIBUTE_TAG_INFO::default();
        // SAFETY: owned no-follow handle and exact buffer sizes/types for the requested information classes.
        unsafe {
            if GetFileInformationByHandleEx(
                h.0,
                FileStandardInfo,
                ptr::from_mut(&mut standard).cast(),
                size_of::<FILE_STANDARD_INFO>() as u32,
            )
            .is_ok()
            {
                info.allocated_size = u64::try_from(standard.AllocationSize).ok();
                info.link_count = Some(u64::from(standard.NumberOfLinks));
            }
            if GetFileInformationByHandleEx(
                h.0,
                FileIdInfo,
                ptr::from_mut(&mut id).cast(),
                size_of::<FILE_ID_INFO>() as u32,
            )
            .is_ok()
            {
                info.volume_id = Some(id.VolumeSerialNumber);
                let file = u128::from_le_bytes(id.FileId.Identifier);
                if file != 0 {
                    info.object_id = Some(ObjectId {
                        volume: id.VolumeSerialNumber,
                        file,
                    });
                }
            } else {
                // Some mapped shares only provide the older volume and file index pair.
                let mut basic = BY_HANDLE_FILE_INFORMATION::default();
                if GetFileInformationByHandle(h.0, &mut basic).is_ok() {
                    let volume = u64::from(basic.dwVolumeSerialNumber);
                    let file =
                        (u128::from(basic.nFileIndexHigh) << 32) | u128::from(basic.nFileIndexLow);
                    info.volume_id = Some(volume);
                    info.link_count = Some(u64::from(basic.nNumberOfLinks));
                    if file != 0 {
                        info.object_id = Some(ObjectId { volume, file });
                    }
                }
            }
            if m.file_attributes() & (FILE_ATTRIBUTE_SPARSE_FILE.0 | FILE_ATTRIBUTE_COMPRESSED.0)
                != 0
            {
                let mut compression = FILE_COMPRESSION_INFO::default();
                if GetFileInformationByHandleEx(
                    h.0,
                    FileCompressionInfo,
                    ptr::from_mut(&mut compression).cast(),
                    size_of::<FILE_COMPRESSION_INFO>() as u32,
                )
                .is_ok()
                {
                    info.allocated_size = u64::try_from(compression.CompressedFileSize).ok();
                }
            }
            if GetFileInformationByHandleEx(
                h.0,
                FileAttributeTagInfo,
                ptr::from_mut(&mut tag).cast(),
                size_of::<FILE_ATTRIBUTE_TAG_INFO>() as u32,
            )
            .is_ok()
            {
                use windows::Win32::Storage::CloudFilters::*;
                let state =
                    CfGetPlaceholderStateFromAttributeTag(tag.FileAttributes, tag.ReparseTag);
                if state != CF_PLACEHOLDER_STATE_INVALID
                    && (state & (CF_PLACEHOLDER_STATE_PLACEHOLDER | CF_PLACEHOLDER_STATE_SYNC_ROOT))
                        .0
                        != 0
                {
                    // Cloud reparse points are not junctions. Never follow name surrogates.
                    if tag.ReparseTag & 0x20000000 == 0 {
                        info.kind = ordinary_kind;
                        if info.kind == FileKind::Directory {
                            // Listing names can populate directory metadata without recalling file payloads.
                            info.cloud_placeholder = Knowledge::No;
                        } else if info.kind == FileKind::File {
                            if (state
                                & (CF_PLACEHOLDER_STATE_PARTIAL
                                    | CF_PLACEHOLDER_STATE_PARTIALLY_ON_DISK))
                                .0
                                != 0
                            {
                                info.cloud_placeholder = Knowledge::Yes;
                            }
                            info.syncing = info.cloud_placeholder == Knowledge::No
                                && !state.contains(CF_PLACEHOLDER_STATE_IN_SYNC);
                            use explorer_application::filesystem::CloudStatus;
                            if tag.FileAttributes & FILE_ATTRIBUTE_PINNED.0 != 0 {
                                info.cloud_status = Some(CloudStatus::Pinned);
                            } else if state.contains(CF_PLACEHOLDER_STATE_PLACEHOLDER)
                                && state.contains(CF_PLACEHOLDER_STATE_IN_SYNC)
                                && info.resident()
                            {
                                info.cloud_status = Some(CloudStatus::WindowsCurrent);
                            }
                        }
                    }
                }
                info.kind = match tag.ReparseTag {
                    0xA000000C => FileKind::SymbolicLink,
                    0xA0000003 => FileKind::Junction,
                    _ => info.kind,
                };
            }
        }
    }
    Ok(info)
}

mod operations;

pub(crate) mod thumbnail;

pub(super) fn sync_roots() -> Vec<std::path::PathBuf> {
    use std::os::windows::ffi::OsStringExt;
    use windows::Storage::Provider::StorageProviderSyncRootManager;
    let _com = ComApartment::enter().ok();
    let Ok(items) = StorageProviderSyncRootManager::GetCurrentSyncRoots() else {
        return vec![];
    };
    (0..items.Size().unwrap_or(0).min(128))
        .filter_map(|i| {
            let path = items.GetAt(i).ok()?.Path().ok()?.Path().ok()?;
            Some(std::ffi::OsString::from_wide(&path).into())
        })
        .collect()
}

pub(super) fn location(path: &NativePath, local: &std::path::Path) -> (VolumeKind, Option<String>) {
    let kind = volume_root(path)
        .map(|root| {
            // SAFETY: volume_root supplies a terminated native root.
            match unsafe { GetDriveTypeW(PCWSTR(root.as_ptr())) } {
                2 => VolumeKind::Removable,
                3 => storage_kind(path),
                4 => VolumeKind::Network,
                _ => VolumeKind::Unknown,
            }
        })
        .unwrap_or(VolumeKind::Unknown);
    let managed = sync_roots()
        .into_iter()
        .chain(
            ["OneDrive", "OneDriveCommercial", "OneDriveConsumer"]
                .into_iter()
                .filter_map(std::env::var_os)
                .map(std::path::PathBuf::from),
        )
        .find(|root| local.starts_with(root))
        .and_then(|root| root.file_name().map(|s| s.to_string_lossy().into_owned()));
    (kind, managed)
}

pub(super) fn download(
    parent: &std::path::Path,
    leaf: &std::path::Path,
    root: explorer_application::filesystem::ObjectId,
    id: explorer_application::filesystem::ObjectId,
) -> std::io::Result<()> {
    use std::os::windows::io::AsRawHandle;
    use windows::Win32::Storage::CloudFilters::{CF_HYDRATE_FLAG_NONE, CfHydratePlaceholder};
    let file = thumbnail::open_verified(parent, leaf, root, id, true)?;
    // SAFETY: the validated file stays open for the synchronous full-range request.
    unsafe {
        CfHydratePlaceholder(
            HANDLE(file.as_raw_handle()),
            0,
            -1,
            CF_HYDRATE_FLAG_NONE,
            None,
        )
    }
    .map_err(|e| std::io::Error::from_raw_os_error(e.code().0 & 0xffff))
}

pub(super) fn current_user_sid() -> Option<String> {
    use windows::Win32::System::Threading::{GetCurrentProcess, OpenProcessToken};
    let mut token = HANDLE::default();
    // SAFETY: the process pseudo-handle stays valid, and the token is owned by the guard.
    unsafe { OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &mut token) }.ok()?;
    let token = OwnedHandle(token);
    let mut buffer = [0usize; 128];
    let mut length = 0;
    // SAFETY: aligned writable storage with the exact byte capacity. An oversized
    // result fails closed. The SID is copied before its backing buffer drops.
    unsafe {
        GetTokenInformation(
            token.0,
            TokenUser,
            Some(buffer.as_mut_ptr().cast()),
            size_of_val(&buffer) as u32,
            &mut length,
        )
        .ok()?;
        let user = &*buffer.as_ptr().cast::<TOKEN_USER>();
        sid_string(user.User.Sid).ok()
    }
}

/// OS-managed inventory and uninstall. Never execute registry uninstall strings.
pub(crate) fn installed_apps() -> bool {
    open_settings(w!("ms-settings:appsfeatures"))
}

pub(crate) fn open_maintenance(
    tool: explorer_application::system_inventory::MaintenanceTool,
) -> bool {
    use explorer_application::system_inventory::MaintenanceTool;
    open_settings(match tool {
        MaintenanceTool::Startup => w!("ms-settings:startupapps"),
        MaintenanceTool::Storage => w!("ms-settings:storagesense"),
        MaintenanceTool::Snapshots => w!("ms-settings:about"),
        MaintenanceTool::Backup => w!("ms-settings:sync"),
    })
}

// Only this module supplies static, documented Settings URIs.
fn open_settings(destination: PCWSTR) -> bool {
    let Ok(_com) = ComApartment::enter() else {
        return false;
    };
    let mut info = SHELLEXECUTEINFOW {
        cbSize: size_of::<SHELLEXECUTEINFOW>() as u32,
        fMask: SEE_MASK_FLAG_NO_UI | SEE_MASK_NOASYNC,
        lpVerb: w!("open"),
        lpFile: destination,
        nShow: SW_SHOWNORMAL.0,
        ..Default::default()
    };
    // SAFETY: fixed static strings and a live struct for synchronous ShellExecuteExW.
    unsafe { ShellExecuteExW(&mut info).is_ok() }
}
