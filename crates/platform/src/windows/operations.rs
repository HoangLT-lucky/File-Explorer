use super::*;
use explorer_application::{
    filesystem::ObjectId,
    operations::{Control, Native},
};
use std::{
    io::{Error, Result},
    os::windows::fs,
    path::Path,
};
fn path(p: &Path) -> Result<Vec<u16>> {
    wide(&from_path(p)).map_err(Error::other)
}
struct Transfer<'a> {
    control: &'a Control,
    total: u64,
    reported: std::sync::atomic::AtomicU64,
}
impl Transfer<'_> {
    fn report(&self, bytes: u64) {
        let current = bytes.min(self.total);
        let prior = self
            .reported
            .fetch_max(current, std::sync::atomic::Ordering::Relaxed);
        self.control.advance(current.saturating_sub(prior), 0);
    }
}
unsafe extern "system" fn progress(
    _: i64,
    bytes: i64,
    _: i64,
    _: i64,
    _: u32,
    _: LPPROGRESS_ROUTINE_CALLBACK_REASON,
    _: HANDLE,
    _: HANDLE,
    data: *const c_void,
) -> COPYPROGRESSROUTINE_PROGRESS {
    // SAFETY: CopyFileExW receives this aligned borrowed context only for the synchronous transfer.
    let transfer = unsafe { &*data.cast::<Transfer<'_>>() };
    if transfer.control.checkpoint().is_err() {
        return PROGRESS_CANCEL;
    }
    transfer.report(bytes.max(0) as u64);
    PROGRESS_CONTINUE
}
impl Native for WindowsPlatform {
    fn identity(&self, p: &Path, m: &std::fs::Metadata) -> Result<ObjectId> {
        if m.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT.0 != 0 && !m.is_symlink() {
            return Err(Error::other("Unsupported reparse point"));
        }
        filesystem_metadata(&from_path(p), p, m)
            .map_err(Error::other)?
            .object_id
            .ok_or_else(|| Error::other("File identity unavailable"))
    }
    fn directory_link(&self, kind: std::fs::FileType) -> bool {
        use std::os::windows::fs::FileTypeExt;
        kind.is_symlink_dir()
    }
    fn exclusive(&self, from: &Path, to: &Path) -> Result<()> {
        let (a, b) = (path(from)?, path(to)?);
        // SAFETY: terminated paths remain valid, no overwrite or cross-volume flags.
        unsafe {
            MoveFileExW(
                PCWSTR(a.as_ptr()),
                PCWSTR(b.as_ptr()),
                MOVEFILE_WRITE_THROUGH,
            )
        }
        .map_err(|e| Error::from_raw_os_error(e.code().0 & 0xffff))
    }
    fn metadata(&self, from: &Path, to: &Path) -> Result<()> {
        let m = std::fs::symlink_metadata(from)?;
        if m.is_dir() {
            use std::os::windows::fs::OpenOptionsExt;
            let dir = std::fs::OpenOptions::new()
                .access_mode(FILE_WRITE_ATTRIBUTES.0)
                .custom_flags(FILE_FLAG_BACKUP_SEMANTICS.0)
                .open(to)?;
            dir.set_times(
                std::fs::FileTimes::new()
                    .set_modified(m.modified()?)
                    .set_accessed(m.accessed()?),
            )?;
            std::fs::set_permissions(to, m.permissions())?;
        }
        Ok(())
    }
    fn copy(&self, from: &Path, to: &Path, bytes: u64, c: &Control) -> Result<()> {
        let (a, b) = (path(from)?, path(to)?);
        let transfer = Transfer {
            control: c,
            total: bytes,
            reported: 0.into(),
        };
        let flags = COPY_FILE_FAIL_IF_EXISTS | COPY_FILE_COPY_SYMLINK;
        let copy = |flags| {
            // SAFETY: terminated paths and callback state outlive this synchronous call.
            unsafe {
                CopyFileExW(
                    PCWSTR(a.as_ptr()),
                    PCWSTR(b.as_ptr()),
                    Some(progress),
                    Some(ptr::from_ref(&transfer).cast()),
                    None,
                    flags,
                )
            }
        };
        let mut result = copy(flags | COPY_FILE_ENABLE_SPARSE_COPY);
        if result
            .as_ref()
            .is_err_and(|e| e.code() == ERROR_INVALID_PARAMETER.to_hresult())
        {
            result = copy(flags);
        }
        c.checkpoint()?;
        result.map_err(|e| Error::from_raw_os_error(e.code().0 & 0xffff))?;
        transfer.report(bytes);
        c.checkpoint()
    }
    fn link(&self, target: &Path, p: &Path, dir: bool) -> Result<()> {
        if dir {
            fs::symlink_dir(target, p)
        } else {
            fs::symlink_file(target, p)
        }
    }
    fn trash(&self, path: &std::path::Path) -> std::io::Result<Option<std::path::PathBuf>> {
        let receipt =
            ShellProvider::trash(self, &from_path(path)).map_err(std::io::Error::other)?;
        receipt
            .trashed_location
            .map(|p| crate::to_path(&p).map_err(std::io::Error::other))
            .transpose()
    }
}
