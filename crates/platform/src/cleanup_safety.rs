//! Native vetoes for cleanup recommendations. Never request elevation, hydrate,
//! terminate an application, or try a permanent removal as a capability test.
#[cfg(target_os = "macos")]
use crate::macos as os;
#[cfg(windows)]
use crate::windows as os;
use crate::{NativePlatform, from_path};
use explorer_application::{
    filesystem::{FilesystemProvider, ProviderCapabilities},
    search::Result,
};
use std::path::Path;

const ACCESS: &str = "Cannot verify current ownership and removal permissions.";
const BUSY: &str = "File is in use or activity could not be checked. Close it and scan again.";
const STORAGE: &str =
    "Cleanup requires local storage with recoverable Trash and no active synchronization.";

pub(crate) fn check_storage(directory: &Path, target: &Path) -> Result<()> {
    let native = from_path(directory);
    let caps = NativePlatform::default()
        .provider_info(&native)
        .map_err(|_| STORAGE)?
        .capabilities;
    require_storage(&caps, os::location(&from_path(target), target).1.is_some())
}

fn require_storage(caps: &ProviderCapabilities, managed: bool) -> Result<()> {
    if !caps.offline_access || !caps.trash || !caps.list || managed {
        return Err(STORAGE);
    }
    Ok(())
}

pub(crate) fn check(path: &Path) -> Result<()> {
    let parent = path.parent().ok_or(ACCESS)?;
    check_storage(parent, path)?;
    check_access(path, parent)
}

#[cfg(target_os = "macos")]
fn check_access(path: &Path, parent: &Path) -> Result<()> {
    use std::{
        ffi::CString,
        os::unix::{ffi::OsStrExt, fs::MetadataExt},
    };
    let meta = path.symlink_metadata().map_err(|_| ACCESS)?;
    let path = CString::new(path.as_os_str().as_bytes()).map_err(|_| ACCESS)?;
    let parent = CString::new(parent.as_os_str().as_bytes()).map_err(|_| ACCESS)?;
    // SAFETY: both C strings are NUL terminated and live for these calls.
    let permitted = unsafe {
        meta.uid() == libc::geteuid()
            && libc::access(parent.as_ptr(), libc::W_OK | libc::X_OK) == 0
            && libc::access(path.as_ptr(), libc::R_OK | libc::W_OK) == 0
    };
    if !permitted {
        return Err(ACCESS);
    }
    unsafe extern "C" {
        fn proc_listpidspath(
            kind: u32,
            info: u32,
            path: *const libc::c_char,
            flags: u32,
            buffer: *mut libc::c_void,
            capacity: libc::c_int,
        ) -> libc::c_int;
    }
    // libproc.h: PROC_ALL_PIDS, no exclusions. One matching PID is enough.
    let mut pid: libc::pid_t = 0;
    // SAFETY: the live path and writable pid buffer match the SDK signature.
    let bytes = unsafe {
        proc_listpidspath(
            1,
            0,
            path.as_ptr(),
            0,
            std::ptr::from_mut(&mut pid).cast(),
            size_of_val(&pid) as i32,
        )
    };
    if bytes != 0 {
        return Err(BUSY);
    }
    Ok(())
}

#[cfg(windows)]
fn check_access(path: &Path, _parent: &Path) -> Result<()> {
    use explorer_application::platform::{FollowLinks, MetadataProvider, Ownership};
    use std::os::windows::fs::OpenOptionsExt;
    use windows::Win32::Storage::FileSystem::{
        DELETE, FILE_FLAG_OPEN_NO_RECALL, FILE_FLAG_OPEN_REPARSE_POINT,
    };
    let info = NativePlatform::default()
        .metadata(&from_path(path), FollowLinks::No)
        .map_err(|_| ACCESS)?;
    let Ownership::Windows { owner_sid, .. } = info.ownership else {
        return Err(ACCESS);
    };
    if os::current_user_sid().as_ref() != Some(&owner_sid) {
        return Err(ACCESS);
    }
    // Probe DELETE access and sharing conflicts without marking the file for deletion.
    std::fs::OpenOptions::new()
        .access_mode(DELETE.0)
        .share_mode(0)
        .custom_flags(FILE_FLAG_OPEN_REPARSE_POINT.0 | FILE_FLAG_OPEN_NO_RECALL.0)
        .open(path)
        .map_err(|_| BUSY)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn permanent_delete_capability_never_substitutes_for_recycling() {
        let mut caps = ProviderCapabilities {
            list: true,
            offline_access: true,
            delete: true,
            ..Default::default()
        };
        assert!(require_storage(&caps, false).is_err());
        caps.trash = true;
        assert!(require_storage(&caps, false).is_ok());
        assert!(require_storage(&caps, true).is_err());
        caps.offline_access = false;
        assert!(require_storage(&caps, false).is_err());
        caps.offline_access = true;
        caps.list = false;
        assert!(require_storage(&caps, false).is_err());
    }
}
