//! Thumbnail helper isolation and verified source handles at the platform boundary.
use explorer_application::filesystem::ObjectId;
use std::io;
use std::{fs::File, path::Path};

#[cfg(target_os = "macos")]
fn object_id(metadata: &std::fs::Metadata) -> ObjectId {
    use std::os::unix::fs::MetadataExt;
    ObjectId {
        volume: metadata.dev(),
        file: metadata.ino().into(),
    }
}

#[cfg(target_os = "macos")]
pub(crate) fn open_verified(
    parent: &Path,
    leaf: &Path,
    root: ObjectId,
    expected: ObjectId,
) -> io::Result<File> {
    use std::{
        ffi::CString,
        os::{
            fd::{AsRawFd, FromRawFd},
            unix::{ffi::OsStrExt, fs::OpenOptionsExt},
        },
        path::Component,
    };
    let mut components = leaf.components();
    if !matches!(components.next(), Some(Component::Normal(_))) || components.next().is_some() {
        return Err(io::Error::other("Invalid thumbnail source"));
    }
    let directory = std::fs::OpenOptions::new()
        .read(true)
        .custom_flags(libc::O_DIRECTORY | libc::O_NOFOLLOW | libc::O_CLOEXEC)
        .open(parent)?;
    if object_id(&directory.metadata()?) != root {
        return Err(io::Error::other("Directory identity changed"));
    }
    let name = CString::new(leaf.as_os_str().as_bytes())?;
    // SAFETY: The verified directory and terminated single-component name stay live until openat returns.
    let fd = unsafe {
        libc::openat(
            directory.as_raw_fd(),
            name.as_ptr(),
            libc::O_RDONLY | libc::O_CLOEXEC | libc::O_NOFOLLOW | libc::O_NONBLOCK,
        )
    };
    if fd < 0 {
        return Err(io::Error::last_os_error());
    }
    // SAFETY: Successful openat transferred exclusive ownership of this descriptor.
    let file = unsafe { File::from_raw_fd(fd) };
    let metadata = file.metadata()?;
    if !metadata.is_file() || object_id(&metadata) != expected {
        return Err(io::Error::other("File identity changed"));
    }
    Ok(file)
}

#[cfg(target_os = "windows")]
use crate::windows::thumbnail::open_source as open_verified;

pub fn open_source(
    parent: &Path,
    leaf: &Path,
    root: ObjectId,
    expected: ObjectId,
) -> io::Result<File> {
    if leaf.file_name() != Some(leaf.as_os_str()) {
        return Err(io::ErrorKind::InvalidInput.into());
    }
    let path = parent.join(leaf);
    crate::providers::require_local(&path)?;
    let file = open_verified(parent, leaf, root, expected)?;
    if !crate::filesystem::base_metadata(&path, &file.metadata()?).resident() {
        return Err(io::ErrorKind::PermissionDenied.into());
    }
    Ok(file)
}

/// Derive the single permitted output from a broker-resolved photo name.
pub fn create_sidecar(parent: &Path, photo: &Path, root: ObjectId) -> io::Result<File> {
    if photo.file_name() != Some(photo.as_os_str()) || photo.extension().is_none() {
        return Err(io::ErrorKind::InvalidInput.into());
    }
    let leaf = photo.with_extension("xmp");
    #[cfg(target_os = "windows")]
    return crate::windows::thumbnail::create_sidecar(parent, &leaf, root);
    #[cfg(target_os = "macos")]
    {
        use std::{
            ffi::CString,
            os::{
                fd::{AsRawFd, FromRawFd},
                unix::{ffi::OsStrExt, fs::OpenOptionsExt},
            },
        };
        let directory = std::fs::OpenOptions::new()
            .read(true)
            .custom_flags(libc::O_DIRECTORY | libc::O_NOFOLLOW | libc::O_CLOEXEC)
            .open(parent)?;
        if object_id(&directory.metadata()?) != root {
            return Err(io::ErrorKind::InvalidInput.into());
        }
        let name = CString::new(leaf.as_os_str().as_bytes())?;
        // SAFETY: the verified directory and single NUL-terminated name remain live.
        let fd = unsafe {
            libc::openat(
                directory.as_raw_fd(),
                name.as_ptr(),
                libc::O_WRONLY | libc::O_CLOEXEC | libc::O_NOFOLLOW | libc::O_CREAT | libc::O_EXCL,
                0o600 as libc::c_int,
            )
        };
        if fd < 0 {
            return Err(io::Error::last_os_error());
        }
        // SAFETY: the successful exclusive open transferred ownership of this descriptor.
        Ok(unsafe { File::from_raw_fd(fd) })
    }
}

#[cfg(target_os = "macos")]
unsafe extern "C" {
    fn explorer_thumbnail_macos(side: u32, extension: *const std::ffi::c_char, mode: i32) -> i32;
    fn explorer_thumbnail_raster_bytes(bytes: *const u8, length: usize, side: u32) -> i32;
}

pub fn worker_main() -> Option<i32> {
    let mut args = std::env::args_os().skip(1);
    if args.next()?.to_str() != Some("--thumbnail-worker") {
        return None;
    }
    Some(
        (|| {
            let side: u32 = args.next()?.to_str()?.parse().ok()?;
            let mode: i32 = args.next()?.to_str()?.parse().ok()?;
            let ext = args.next()?;
            let pdf = cfg!(windows) && side == 1536 && mode == 6;
            let viewer = cfg!(windows) && side == 1536 && mode == 8;
            if !(pdf
                || viewer
                || matches!(side, 128 | 256 | 512) && (0..=3).contains(&mode)
                || side == 1536 && matches!(mode, 0 | 1))
                || args.next().is_some()
            {
                return None;
            }
            let ext = ext.to_str()?;
            if ext.len() > 24
                || !ext
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || (viewer && b == b'-'))
            {
                return None;
            }
            #[cfg(target_os = "macos")]
            {
                if mode == 3 {
                    use std::os::fd::AsFd;
                    let file = File::from(std::io::stdin().as_fd().try_clone_to_owned().ok()?);
                    let bytes = crate::thumbnail_archive::embedded(file)?;
                    // SAFETY: The bounded embedded image stays live through the synchronous encoder.
                    return Some(unsafe {
                        explorer_thumbnail_raster_bytes(bytes.as_ptr(), bytes.len(), side)
                    });
                }
                let ext = std::ffi::CString::new(ext).ok()?;
                // SAFETY: Validated scalar arguments and a live NUL-terminated extension.
                Some(unsafe { explorer_thumbnail_macos(side, ext.as_ptr(), mode) })
            }
            #[cfg(target_os = "windows")]
            {
                Some(if crate::windows::thumbnail::run(side, mode, ext).is_ok() {
                    0
                } else {
                    1
                })
            }
        })()
        .unwrap_or(1),
    )
}

#[cfg(target_os = "macos")]
pub fn decoder_over_memory_limit(pid: u32, max: u64) -> bool {
    // SAFETY: proc_pid_rusage initializes the exact RUSAGE_INFO_V2 layout on success.
    unsafe {
        let mut info = std::mem::MaybeUninit::<libc::rusage_info_v2>::uninit();
        libc::proc_pid_rusage(pid as i32, libc::RUSAGE_INFO_V2, info.as_mut_ptr().cast()) == 0
            && info.assume_init().ri_phys_footprint > max
    }
}

#[cfg(target_os = "windows")]
pub fn decoder_over_memory_limit(_: u32, _: u64) -> bool {
    false
}

/// The higher-risk media providers are only linked into the separately signed
/// App Sandbox executable. There is no in-process or unsandboxed fallback.
#[cfg(target_os = "macos")]
pub fn media_helper() -> io::Result<(tempfile::TempDir, std::path::PathBuf)> {
    use std::{io::Write, os::unix::fs::PermissionsExt};
    let dir = tempfile::Builder::new()
        .prefix("explorer-thumbnail-")
        .permissions(std::fs::Permissions::from_mode(0o700))
        .tempdir()?;
    let path = dir.path().join("media-helper");
    let mut file = std::fs::OpenOptions::new()
        .create_new(true)
        .write(true)
        .open(&path)?;
    file.write_all(include_bytes!(concat!(
        env!("OUT_DIR"),
        "/explorer-media-helper"
    )))?;
    file.set_permissions(std::fs::Permissions::from_mode(0o500))?;
    Ok((dir, path))
}

#[cfg(target_os = "windows")]
pub fn media_helper() -> io::Result<((), std::path::PathBuf)> {
    Err(io::Error::new(
        io::ErrorKind::Unsupported,
        "Sandboxed media provider unavailable",
    ))
}

#[cfg(target_os = "macos")]
pub struct ProcessUsage {
    pub cpu_seconds: f64,
    pub parent_peak_rss: i64,
    pub child_peak_rss: i64,
}

#[cfg(target_os = "macos")]
pub fn process_usage() -> io::Result<ProcessUsage> {
    fn usage(who: i32) -> io::Result<libc::rusage> {
        // SAFETY: getrusage writes the documented struct on success.
        unsafe {
            let mut stats = std::mem::MaybeUninit::uninit();
            if libc::getrusage(who, stats.as_mut_ptr()) == 0 {
                Ok(stats.assume_init())
            } else {
                Err(io::Error::last_os_error())
            }
        }
    }
    let parent = usage(libc::RUSAGE_SELF)?;
    let child = usage(libc::RUSAGE_CHILDREN)?;
    let cpu = |time: libc::timeval| time.tv_sec as f64 + f64::from(time.tv_usec) / 1_000_000.0;
    Ok(ProcessUsage {
        cpu_seconds: cpu(parent.ru_utime)
            + cpu(parent.ru_stime)
            + cpu(child.ru_utime)
            + cpu(child.ru_stime),
        parent_peak_rss: parent.ru_maxrss,
        child_peak_rss: child.ru_maxrss,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::NativePlatform;
    use explorer_application::filesystem::FilesystemProvider;

    #[test]
    fn authorized_source_uses_file_and_root_identity() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("photo");
        let leaf = std::path::Path::new("photo");
        let platform = NativePlatform::default();
        let id = |p: &std::path::Path| {
            platform
                .inspect(&crate::from_path(p))
                .unwrap()
                .object_id
                .unwrap()
        };
        std::fs::write(&path, b"input").unwrap();
        let parent = id(dir.path());
        let expected = id(&path);
        assert!(open_source(dir.path(), leaf, parent, expected).is_ok());
        assert!(open_source(dir.path(), leaf, expected, expected).is_err());
        std::fs::rename(&path, dir.path().join("moved")).unwrap();
        std::fs::write(&path, b"different object").unwrap();
        assert!(open_source(dir.path(), leaf, parent, expected).is_err());
        assert!(
            open_source(
                dir.path(),
                std::path::Path::new("../photo"),
                parent,
                expected
            )
            .is_err()
        );
    }
}
