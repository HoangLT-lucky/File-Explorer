use super::*;
use windows::Win32::Graphics::Gdi::*;
struct Icon(HICON);
impl Drop for Icon {
    fn drop(&mut self) {
        // SAFETY: SHGetFileInfoW transferred this icon's ownership.
        unsafe {
            let _ = DestroyIcon(self.0);
        }
    }
}
struct Dc(HDC);
impl Drop for Dc {
    fn drop(&mut self) {
        // SAFETY: owned memory DC is no longer used after Drop.
        unsafe {
            let _ = DeleteDC(self.0);
        }
    }
}
struct Bitmap(HBITMAP);
impl Drop for Bitmap {
    fn drop(&mut self) {
        // SAFETY: bitmap has been deselected before its guard is dropped.
        unsafe {
            let _ = DeleteObject(HGDIOBJ(self.0.0));
        }
    }
}
struct Selection(HDC, HGDIOBJ);
impl Drop for Selection {
    fn drop(&mut self) {
        // SAFETY: restore the live DC's original object before freeing the selected bitmap.
        unsafe {
            SelectObject(self.0, self.1);
        }
    }
}
pub(super) fn type_icon(extension: &str) -> PlatformResult<FileIcon> {
    let _com = ComApartment::enter()?;
    let name: Vec<u16> = format!("item.{extension}")
        .encode_utf16()
        .chain([0])
        .collect();
    icon(&name, SHGFI_USEFILEATTRIBUTES)
}

fn icon(p: &[u16], flags: SHGFI_FLAGS) -> PlatformResult<FileIcon> {
    // SAFETY: all input/output buffers have the exact native types; resources are owned by guards in dependency order.
    unsafe {
        let mut info = SHFILEINFOW::default();
        if SHGetFileInfoW(
            PCWSTR(p.as_ptr()),
            FILE_ATTRIBUTE_NORMAL,
            Some(&mut info),
            size_of::<SHFILEINFOW>() as u32,
            SHGFI_ICON | SHGFI_LARGEICON | flags,
        ) == 0
        {
            return Err(err(PlatformErrorKind::Unavailable, "icon"));
        }
        let icon = Icon(info.hIcon);
        let dc = Dc(CreateCompatibleDC(None));
        if dc.0.0.is_null() {
            return Err(err(PlatformErrorKind::Unavailable, "icon"));
        }
        let mut pixels = ptr::null_mut();
        let format = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: 32,
                biHeight: -32,
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB.0,
                ..Default::default()
            },
            ..Default::default()
        };
        let bitmap = Bitmap(
            CreateDIBSection(Some(dc.0), &format, DIB_RGB_COLORS, &mut pixels, None, 0)
                .map_err(|e| win(e, "icon"))?,
        );
        if pixels.is_null() {
            return Err(err(PlatformErrorKind::Unavailable, "icon"));
        }
        let old = SelectObject(dc.0, HGDIOBJ(bitmap.0.0));
        if old.0.is_null() || old.0 as isize == -1 {
            return Err(err(PlatformErrorKind::Unavailable, "icon"));
        }
        let _selection = Selection(dc.0, old);
        ptr::write_bytes(pixels, 0, 32 * 32 * 4);
        DrawIconEx(dc.0, 0, 0, icon.0, 32, 32, 0, None, DI_NORMAL).map_err(|e| win(e, "icon"))?;
        if !GdiFlush().as_bool() {
            return Err(err(PlatformErrorKind::Unavailable, "icon"));
        }
        let mut bytes = std::slice::from_raw_parts(pixels.cast::<u8>(), 32 * 32 * 4).to_vec();
        let legacy = bytes.as_chunks::<4>().0.iter().all(|p| p[3] == 0);
        for p in bytes.as_chunks_mut::<4>().0 {
            p.swap(0, 2);
            if legacy {
                p[3] = 255;
            } else if p[3] > 0 {
                let a = u32::from(p[3]);
                for c in &mut p[..3] {
                    *c = (u32::from(*c) * 255 / a).min(255) as u8;
                }
            }
        }
        Ok(FileIcon {
            encoding: IconEncoding::Rgba8,
            bytes,
            width: 32,
            height: 32,
        })
    }
}
fn shell_path(path: &NativePath) -> PlatformResult<NativePath> {
    let original = absolute(path)?;
    if let NativePath::Windows(units) = path
        && let Some(short) = crate::paths::shell_spelling(units)
    {
        let candidate = NativePath::Windows(short);
        if std::fs::canonicalize(absolute(&candidate)?)
            .is_ok_and(|p| p.as_os_str() == original.as_os_str())
        {
            return Ok(candidate);
        }
    }
    Ok(path.clone())
}
fn check_recycle_bin(path: &NativePath) -> PlatformResult<()> {
    let root = volume_root(path)?;
    // SAFETY: volume_root returns a terminated name, and the output size
    // matches the Shell structure. Never ask a network provider to recycle.
    unsafe {
        if GetDriveTypeW(PCWSTR(root.as_ptr())) != 3 {
            return Err(err(PlatformErrorKind::Unsupported, "recycle"));
        }
        let mut info = SHQUERYRBINFO {
            cbSize: size_of::<SHQUERYRBINFO>() as u32,
            ..Default::default()
        };
        SHQueryRecycleBinW(PCWSTR(root.as_ptr()), &mut info).map_err(|e| win(e, "recycle"))
    }
}

pub(crate) fn trash_available(path: &NativePath) -> bool {
    let Ok(_com) = ComApartment::enter() else {
        return false;
    };
    shell_path(path).and_then(|p| check_recycle_bin(&p)).is_ok()
}

impl ShellProvider for WindowsPlatform {
    fn file_icon(&self, path: &NativePath) -> PlatformResult<FileIcon> {
        let _com = ComApartment::enter()?;
        let p = wide(&shell_path(path)?)?;
        std::fs::symlink_metadata(absolute(path)?).map_err(|e| io_error(e, "icon"))?;
        if p.len() > 260 {
            let local = absolute(path)?;
            let ext = local
                .extension()
                .and_then(|s| s.to_str())
                .filter(|s| s.len() <= 32 && s.bytes().all(|b| b.is_ascii_alphanumeric()))
                .ok_or_else(|| err(PlatformErrorKind::Unsupported, "icon"))?;
            return type_icon(ext);
        }
        icon(&p, SHGFI_FLAGS(0))
    }
    fn association(&self, path: &NativePath) -> PlatformResult<Option<FileAssociation>> {
        use std::os::windows::ffi::OsStrExt;
        let p = absolute(path)?;
        let Some(ext) = p.extension() else {
            return Ok(None);
        };
        let extension: Vec<u16> = std::iter::once(46)
            .chain(ext.encode_wide())
            .chain(std::iter::once(0))
            .collect();
        let mut size = 0;
        // SAFETY: first call asks for the required count; second uses a bounded UTF-16 output buffer.
        unsafe {
            let hr = AssocQueryStringW(
                ASSOCF_NONE,
                ASSOCSTR_EXECUTABLE,
                PCWSTR(extension.as_ptr()),
                PCWSTR::null(),
                None,
                &mut size,
            );
            if size == 0 {
                if hr.is_ok()
                    || hr == windows::core::HRESULT::from_components(1, 7, ERROR_NO_ASSOCIATION.0)
                    || hr == windows::core::HRESULT::from_components(1, 7, ERROR_FILE_NOT_FOUND.0)
                {
                    return Ok(None);
                }
                return Err(win(hr.into(), "association"));
            }
            if size > 32768 {
                return Err(err(PlatformErrorKind::LimitExceeded, "association"));
            }
            let mut output = vec![0u16; size as usize];
            AssocQueryStringW(
                ASSOCF_NONE,
                ASSOCSTR_EXECUTABLE,
                PCWSTR(extension.as_ptr()),
                PCWSTR::null(),
                Some(PWSTR(output.as_mut_ptr())),
                &mut size,
            )
            .ok()
            .map_err(|e| win(e, "association"))?;
            Ok(Some(FileAssociation {
                application: native(&output),
            }))
        }
    }
    fn open_file(&self, path: &NativePath) -> PlatformResult<()> {
        let _com = ComApartment::enter()?;
        let p = wide(&shell_path(path)?)?;
        std::fs::metadata(absolute(path)?).map_err(|e| io_error(e, "open"))?;
        // SAFETY: struct and referenced path/verb remain valid for the entire synchronous ShellExecuteExW call.
        unsafe {
            let mut info = SHELLEXECUTEINFOW {
                cbSize: size_of::<SHELLEXECUTEINFOW>() as u32,
                fMask: SEE_MASK_FLAG_NO_UI | SEE_MASK_NOASYNC,
                lpVerb: w!("open"),
                lpFile: PCWSTR(p.as_ptr()),
                nShow: SW_SHOWNORMAL.0,
                ..Default::default()
            };
            ShellExecuteExW(&mut info).map_err(|e| win(e, "open"))
        }
    }
    fn reveal_file(&self, path: &NativePath) -> PlatformResult<()> {
        let _com = ComApartment::enter()?;
        let p = wide(&shell_path(path)?)?;
        std::fs::symlink_metadata(absolute(path)?).map_err(|e| io_error(e, "reveal"))?;
        // SAFETY: parse allocates a PIDL freed after the shell has copied the selection request.
        unsafe {
            let mut pidl = ptr::null_mut();
            SHParseDisplayName(PCWSTR(p.as_ptr()), None, &mut pidl, 0, None)
                .map_err(|e| win(e, "reveal"))?;
            let result = SHOpenFolderAndSelectItems(pidl, None, 0);
            CoTaskMemFree(Some(pidl.cast()));
            result.map_err(|e| win(e, "reveal"))
        }
    }
    fn trash(&self, path: &NativePath) -> PlatformResult<TrashReceipt> {
        use explorer_application::operations::Native;
        let local = absolute(path)?;
        let expected = std::fs::symlink_metadata(&local)
            .and_then(|m| self.identity(&local, &m))
            .map_err(|_| err(PlatformErrorKind::InvalidPath, "trash"))?;
        self.recycle_checked(path, expected)
    }
}
impl WindowsPlatform {
    pub(super) fn recycle_checked(
        &self,
        path: &NativePath,
        expected: explorer_application::filesystem::ObjectId,
    ) -> PlatformResult<TrashReceipt> {
        let _com = ComApartment::enter()?;
        let p = wide(&shell_path(path)?)?;
        let local = absolute(path)?;
        if local.parent().is_none() {
            return Err(err(PlatformErrorKind::InvalidPath, "trash"));
        }
        check_recycle_bin(&native(&p))?;
        let guard =
            windows_core::ComObject::new(recycle::RecycleGuard::new(local.clone(), expected));
        let sink = guard.to_interface::<IFileOperationProgressSink>();
        // SAFETY: the terminated path and progress sink stay live through synchronous execution.
        unsafe {
            let item: IShellItem = SHCreateItemFromParsingName(PCWSTR(p.as_ptr()), None)
                .map_err(|e| win(e, "recycle"))?;
            let operation: IFileOperation =
                CoCreateInstance(&FileOperation, None, CLSCTX_INPROC_SERVER)
                    .map_err(|e| win(e, "recycle"))?;
            operation
                .SetOperationFlags(
                    FOFX_RECYCLEONDELETE
                        | FOFX_EARLYFAILURE
                        | FOF_NOERRORUI
                        | FOF_WANTNUKEWARNING
                        | FOF_NOCONFIRMATION
                        | FOF_SILENT,
                )
                .map_err(|e| win(e, "recycle"))?;
            operation
                .DeleteItem(&item, &sink)
                .map_err(|e| win(e, "recycle"))?;
            operation
                .PerformOperations()
                .map_err(|e| win(e, "recycle"))?;
            if operation
                .GetAnyOperationsAborted()
                .map_err(|e| win(e, "recycle"))?
                .as_bool()
            {
                return Err(err(PlatformErrorKind::Cancelled, "recycle"));
            }
        }
        if !guard.get().received() {
            return Err(err(PlatformErrorKind::OsError, "recycle_receipt"));
        }
        match std::fs::symlink_metadata(&local) {
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(TrashReceipt {
                original: path.clone(),
                trashed_location: None,
            }),
            _ => Err(err(PlatformErrorKind::OsError, "recycle")),
        }
    }
}
