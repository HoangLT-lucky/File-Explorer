//! Optional native UI. The caller owns admission, snapshot validation and user intent.
use crate::{NativePlatform, common::absolute};
use explorer_application::platform::*;

#[cfg(target_os = "macos")]
unsafe extern "C" {
    fn explorer_has_quick_look() -> bool;
    fn explorer_quick_look(path: *const std::ffi::c_char) -> bool;
    fn explorer_confirm_open(description: *const std::ffi::c_char, destructive: bool) -> bool;
}

pub fn preview_available(path: &NativePath) -> bool {
    if absolute(path).is_err() {
        return false;
    }
    #[cfg(target_os = "macos")]
    // SAFETY: class lookup has no parameters or ownership transfer.
    unsafe {
        explorer_has_quick_look()
    }
    #[cfg(windows)]
    {
        use std::os::windows::ffi::OsStrExt;
        use windows::{
            Win32::UI::Shell::*,
            core::{PCWSTR, PWSTR, w},
        };
        let Ok(p) = absolute(path) else { return false };
        let Some(ext) = p.extension() else {
            return false;
        };
        let extension: Vec<_> = std::iter::once(46)
            .chain(ext.encode_wide())
            .chain([0])
            .collect();
        let mut class = [0u16; 64];
        let mut size = class.len() as u32;
        // SAFETY: both strings are terminated. The buffer outlives the call. Query the
        // IPreviewHandler registration only, never load arbitrary shell extensions here.
        unsafe {
            AssocQueryStringW(
                ASSOCF_NONE,
                ASSOCSTR_SHELLEXTENSION,
                PCWSTR(extension.as_ptr()),
                w!("{8895b1c6-b41f-4c1c-a562-0d564250836f}"),
                Some(PWSTR(class.as_mut_ptr())),
                &mut size,
            )
            .0 == 0
                && class[0] != 0
        }
    }
}

pub fn preview(path: &NativePath) -> PlatformResult<()> {
    #[cfg(target_os = "macos")]
    {
        use std::os::unix::ffi::OsStrExt;
        let error = || PlatformError::new(PlatformErrorKind::Unsupported, "quick_look");
        let path =
            std::ffi::CString::new(absolute(path)?.as_os_str().as_bytes()).map_err(|_| error())?;
        // SAFETY: native view copies the NUL-terminated path into an NSURL synchronously.
        if unsafe { explorer_quick_look(path.as_ptr()) } {
            Ok(())
        } else {
            Err(error())
        }
    }
    #[cfg(windows)]
    NativePlatform::default().reveal_file(path)
}

pub fn confirm_open(description: &str) -> bool {
    confirm(description, false)
}
pub fn confirm_destructive(description: &str) -> bool {
    confirm(description, true)
}
fn confirm(description: &str, destructive: bool) -> bool {
    #[cfg(target_os = "macos")]
    {
        let Ok(text) = std::ffi::CString::new(description) else {
            return false;
        };
        // SAFETY: valid UTF-8 text remains alive until the synchronous alert returns.
        unsafe { explorer_confirm_open(text.as_ptr(), destructive) }
    }
    #[cfg(windows)]
    {
        use windows::{
            Win32::UI::WindowsAndMessaging::*,
            core::{HSTRING, w},
        };
        // SAFETY: strings outlive the dialog. No is the default button.
        unsafe {
            MessageBoxW(
                None,
                &HSTRING::from(description),
                if destructive {
                    w!("Confirm permanent changes")
                } else {
                    w!("Open outside File Explorer?")
                },
                MB_YESNO | MB_ICONWARNING | MB_DEFBUTTON2,
            ) == IDYES
        }
    }
}

pub fn icon_png(path: &NativePath) -> PlatformResult<Vec<u8>> {
    let icon = NativePlatform::default().file_icon(path)?;
    if icon.encoding == IconEncoding::Png {
        return Ok(icon.bytes);
    }
    let mut bytes = Vec::new();
    let mut encoder = png::Encoder::new(&mut bytes, icon.width, icon.height);
    encoder.set_color(png::ColorType::Rgba);
    encoder.set_depth(png::BitDepth::Eight);
    encoder
        .write_header()
        .and_then(|mut w| w.write_image_data(&icon.bytes))
        .map_err(|_| PlatformError::new(PlatformErrorKind::Unavailable, "icon"))?;
    Ok(bytes)
}
