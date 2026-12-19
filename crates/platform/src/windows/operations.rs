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
        let info = filesystem_metadata(&from_path(p), p, m).map_err(Error::other)?;
        use explorer_application::filesystem::FileKind;
        if matches!(info.kind, FileKind::Other | FileKind::Junction) {
            return Err(Error::other("Unsupported reparse point"));
        }
        info.object_id
            .ok_or_else(|| Error::other("File identity unavailable"))
    }
    fn remove_checked(
        &self,
        path: &Path,
        expected_parent: ObjectId,
        expected: ObjectId,
        folder: bool,
    ) -> Result<()> {
        let _parent = super::thumbnail::pin_directory(
            path.parent().ok_or(std::io::ErrorKind::InvalidInput)?,
            expected_parent,
        )?;
        use std::os::windows::{fs::OpenOptionsExt, io::AsRawHandle};
        let file = std::fs::OpenOptions::new()
            .access_mode(DELETE.0 | FILE_READ_ATTRIBUTES.0)
            .share_mode(FILE_SHARE_READ.0)
            .custom_flags(FILE_FLAG_BACKUP_SEMANTICS.0 | FILE_FLAG_OPEN_REPARSE_POINT.0)
            .open(path)?;
        if super::thumbnail::opened_id(&file)? != expected || file.metadata()?.is_dir() != folder {
            return Err(std::io::ErrorKind::InvalidData.into());
        }
        let disposition = FILE_DISPOSITION_INFO {
            DeleteFile: true.into(),
        };
        // SAFETY: the checked handle stays open and the input is the declared fixed-size struct.
        unsafe {
            SetFileInformationByHandle(
                HANDLE(file.as_raw_handle()),
                FileDispositionInfo,
                std::ptr::from_ref(&disposition).cast(),
                size_of::<FILE_DISPOSITION_INFO>() as u32,
            )
        }
        .map_err(Error::other)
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
    fn open_read(&self, p: &Path) -> Result<std::fs::File> {
        use std::os::windows::fs::OpenOptionsExt;
        crate::providers::require_local(p)?;
        std::fs::OpenOptions::new()
            .read(true)
            .custom_flags(FILE_FLAG_OPEN_NO_RECALL.0 | FILE_FLAG_OPEN_REPARSE_POINT.0)
            .open(p)
    }
    fn copy(&self, from: &Path, to: &Path, bytes: u64, c: &Control) -> Result<()> {
        crate::providers::require_local(from)?;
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
    fn trash_checked(
        &self,
        path: &std::path::Path,
        expected_parent: explorer_application::filesystem::ObjectId,
        expected: explorer_application::filesystem::ObjectId,
    ) -> std::io::Result<Option<std::path::PathBuf>> {
        let parent = path.parent().ok_or(std::io::ErrorKind::InvalidInput)?;
        let _pin = super::thumbnail::pin_directory(parent, expected_parent)?;
        if self.identity(path, &std::fs::symlink_metadata(path)?)? != expected {
            return Err(std::io::ErrorKind::InvalidData.into());
        }
        let receipt = self
            .recycle_checked(&from_path(path), expected)
            .map_err(Error::other)?;
        receipt
            .trashed_location
            .map(|p| crate::to_path(&p).map_err(std::io::Error::other))
            .transpose()
    }
}
