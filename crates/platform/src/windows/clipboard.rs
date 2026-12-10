use super::*;
use crate::common::validate_clipboard;
use windows::Win32::System::{
    DataExchange::*,
    Memory::*,
    Ole::{CF_HDROP, CF_UNICODETEXT},
};
struct Clipboard {
    window: HWND,
}
impl Clipboard {
    fn open() -> PlatformResult<Self> {
        // SAFETY: STATIC is a system-registered class; the message-only window belongs to this thread.
        unsafe {
            let window = CreateWindowExW(
                WINDOW_EX_STYLE(0),
                w!("STATIC"),
                w!("FileExplorerClipboard"),
                WINDOW_STYLE(0),
                0,
                0,
                0,
                0,
                Some(HWND_MESSAGE),
                None,
                None,
                None,
            )
            .map_err(|e| win(e, "clipboard"))?;
            if let Err(e) = OpenClipboard(Some(window)) {
                let _ = DestroyWindow(window);
                return Err(PlatformError {
                    kind: PlatformErrorKind::Busy,
                    operation: "clipboard_open",
                    native_code: Some(i64::from(e.code().0)),
                });
            }
            Ok(Self { window })
        }
    }
}
impl Drop for Clipboard {
    fn drop(&mut self) {
        // SAFETY: balances the same-thread open and owned message-window lifetime.
        unsafe {
            let _ = CloseClipboard();
            let _ = DestroyWindow(self.window);
        }
    }
}
struct Memory(HGLOBAL);
impl Drop for Memory {
    fn drop(&mut self) {
        // SAFETY: memory not transferred to the clipboard is still exclusively owned here.
        unsafe {
            let _ = GlobalFree(Some(self.0));
        }
    }
}
fn allocate(bytes: &[u8]) -> PlatformResult<Memory> {
    // SAFETY: GlobalAlloc returns at least the requested bytes; copy is bounded and lock is balanced.
    unsafe {
        let memory =
            Memory(GlobalAlloc(GMEM_MOVEABLE, bytes.len()).map_err(|e| win(e, "clipboard"))?);
        let output = GlobalLock(memory.0);
        if output.is_null() {
            return Err(err(PlatformErrorKind::Unavailable, "clipboard"));
        }
        ptr::copy_nonoverlapping(bytes.as_ptr(), output.cast(), bytes.len());
        let _ = GlobalUnlock(memory.0);
        Ok(memory)
    }
}
fn publish(format: u32, memory: Memory) -> PlatformResult<()> {
    // SAFETY: on success ownership passes to the OS; on failure the local guard frees it.
    unsafe {
        SetClipboardData(format, Some(HANDLE(memory.0.0))).map_err(|e| win(e, "clipboard"))?;
    }
    std::mem::forget(memory);
    Ok(())
}
fn read(format: u32) -> PlatformResult<Vec<u8>> {
    // SAFETY: clipboard is held open by caller; copy completes before unlocking the global allocation.
    unsafe {
        let h = GetClipboardData(format).map_err(|e| win(e, "clipboard"))?;
        let h = HGLOBAL(h.0);
        let n = GlobalSize(h);
        if n > 4 * 1024 * 1024 {
            return Err(err(PlatformErrorKind::LimitExceeded, "clipboard"));
        }
        let p = GlobalLock(h);
        if p.is_null() {
            return Err(err(PlatformErrorKind::Unavailable, "clipboard"));
        }
        let bytes = std::slice::from_raw_parts(p.cast::<u8>(), n).to_vec();
        let _ = GlobalUnlock(h);
        Ok(bytes)
    }
}
fn encoded(units: &[u16]) -> Vec<u8> {
    units.iter().flat_map(|u| u.to_le_bytes()).collect()
}
impl ClipboardProvider for WindowsPlatform {
    fn read_clipboard(&self) -> PlatformResult<ClipboardContent> {
        let _clipboard = Clipboard::open()?;
        // SAFETY: format queries are non-mutating and clipboard is open on this thread.
        let content = unsafe {
            if IsClipboardFormatAvailable(CF_HDROP.0 as u32).is_ok() {
                let bytes = read(CF_HDROP.0 as u32)?;
                if bytes.len() < size_of::<DROPFILES>() {
                    return Err(err(PlatformErrorKind::InvalidPath, "clipboard"));
                }
                let header = ptr::read_unaligned(bytes.as_ptr().cast::<DROPFILES>());
                let offset = header.pFiles as usize;
                if !header.fWide.as_bool()
                    || offset < size_of::<DROPFILES>()
                    || offset >= bytes.len()
                    || !(bytes.len() - offset).is_multiple_of(2)
                {
                    return Err(err(PlatformErrorKind::UnsupportedEncoding, "clipboard"));
                }
                let units: Vec<u16> = bytes[offset..]
                    .as_chunks::<2>()
                    .0
                    .iter()
                    .map(|b| u16::from_le_bytes([b[0], b[1]]))
                    .collect();
                if !units.windows(2).any(|w| w == [0, 0]) {
                    return Err(err(PlatformErrorKind::InvalidPath, "clipboard"));
                }
                let paths: Vec<NativePath> = units
                    .split(|u| *u == 0)
                    .take_while(|p| !p.is_empty())
                    .take(257) // One beyond the limit lets validation reject without unbounded path allocations.
                    .map(|p| NativePath::Windows(p.to_vec()))
                    .collect();
                let format = RegisterClipboardFormatW(w!("Preferred DropEffect"));
                let cut = if format != 0 && IsClipboardFormatAvailable(format).is_ok() {
                    let bytes = read(format)?;
                    bytes
                        .get(..4)
                        .is_some_and(|b| u32::from_le_bytes([b[0], b[1], b[2], b[3]]) & 2 != 0)
                } else {
                    false
                };
                ClipboardContent::Files {
                    paths,
                    intent: if cut {
                        TransferIntent::Cut
                    } else {
                        TransferIntent::Copy
                    },
                }
            } else if IsClipboardFormatAvailable(CF_UNICODETEXT.0 as u32).is_ok() {
                let bytes = read(CF_UNICODETEXT.0 as u32)?;
                if !bytes.len().is_multiple_of(2) || !bytes.as_chunks::<2>().0.contains(&[0, 0]) {
                    return Err(err(
                        PlatformErrorKind::UnsupportedEncoding,
                        "clipboard_text",
                    ));
                }
                let units: Vec<u16> = bytes
                    .as_chunks::<2>()
                    .0
                    .iter()
                    .map(|b| u16::from_le_bytes([b[0], b[1]]))
                    .take_while(|u| *u != 0)
                    .collect();
                ClipboardContent::Text(
                    String::from_utf16(&units)
                        .map_err(|_| err(PlatformErrorKind::UnsupportedEncoding, "clipboard"))?,
                )
            } else if CountClipboardFormats() == 0 {
                ClipboardContent::Empty
            } else {
                return Err(err(PlatformErrorKind::Unsupported, "clipboard_format"));
            }
        };
        validate_clipboard(&content)?;
        Ok(content)
    }
    fn write_clipboard(&self, content: &ClipboardContent) -> PlatformResult<()> {
        validate_clipboard(content)?;
        let mut prepared = Vec::new();
        match content {
            ClipboardContent::Empty => {}
            ClipboardContent::Text(text) => {
                let units: Vec<u16> = text.encode_utf16().chain(std::iter::once(0)).collect();
                prepared.push((CF_UNICODETEXT.0 as u32, allocate(&encoded(&units))?));
            }
            ClipboardContent::Files { paths, intent } => {
                let mut units = Vec::new();
                for p in paths {
                    units.extend(wide(p)?);
                }
                units.push(0);
                let mut bytes = vec![0u8; size_of::<DROPFILES>()];
                // SAFETY: destination fits DROPFILES exactly; write_unaligned handles Vec<u8> alignment.
                unsafe {
                    ptr::write_unaligned(
                        bytes.as_mut_ptr().cast::<DROPFILES>(),
                        DROPFILES {
                            pFiles: size_of::<DROPFILES>() as u32,
                            fWide: true.into(),
                            ..Default::default()
                        },
                    );
                }
                bytes.extend(encoded(&units));
                prepared.push((CF_HDROP.0 as u32, allocate(&bytes)?));
                // SAFETY: immutable terminated registered-format name.
                let format = unsafe { RegisterClipboardFormatW(w!("Preferred DropEffect")) };
                if format == 0 {
                    return Err(err(PlatformErrorKind::Unavailable, "clipboard"));
                }
                prepared.push((
                    format,
                    allocate(
                        &(if *intent == TransferIntent::Cut {
                            2u32
                        } else {
                            1u32
                        })
                        .to_le_bytes(),
                    )?,
                ));
            }
        }
        let _clipboard = Clipboard::open()?;
        // SAFETY: this thread owns the opened clipboard; buffers were prepared before destructive replacement.
        unsafe {
            EmptyClipboard().map_err(|e| win(e, "clipboard"))?;
        }
        for (format, memory) in prepared {
            publish(format, memory)?;
        }
        Ok(())
    }
}
