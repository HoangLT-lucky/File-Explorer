//! Lexical policy only. Never use normalized display/search keys as filesystem identity.
use explorer_application::platform::*;
use unicode_normalization::UnicodeNormalization;
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum WindowsPathKind {
    Relative,
    Rooted,
    DriveRelative,
    DriveAbsolute,
    Unc,
    ExtendedDrive,
    ExtendedUnc,
    Device,
}
pub fn windows_path_kind(path: &[u16]) -> WindowsPathKind {
    let sep = |u| u == 92 || u == 47;
    let ascii = |s: &str| path.starts_with(&s.encode_utf16().collect::<Vec<_>>());
    if ascii("\\\\.\\") || ascii("\\??\\") {
        return WindowsPathKind::Device;
    }
    if ascii("\\\\?\\UNC\\") || ascii("\\\\?\\unc\\") {
        return WindowsPathKind::ExtendedUnc;
    }
    if ascii("\\\\?\\") {
        return if path.len() >= 7
            && ((65..=90).contains(&path[4]) || (97..=122).contains(&path[4]))
            && path[5] == 58
            && sep(path[6])
        {
            WindowsPathKind::ExtendedDrive
        } else {
            WindowsPathKind::Device
        };
    }
    if path.len() >= 2 && sep(path[0]) && sep(path[1]) {
        return WindowsPathKind::Unc;
    }
    if path.len() >= 2
        && ((65..=90).contains(&path[0]) || (97..=122).contains(&path[0]))
        && path[1] == 58
    {
        return if path.get(2).is_some_and(|u| sep(*u)) {
            WindowsPathKind::DriveAbsolute
        } else {
            WindowsPathKind::DriveRelative
        };
    }
    if path.first().is_some_and(|u| sep(*u)) {
        WindowsPathKind::Rooted
    } else {
        WindowsPathKind::Relative
    }
}
pub fn validate_windows_filename(name: &[u16], max_units: usize) -> PlatformResult<()> {
    let bad = || PlatformError::new(PlatformErrorKind::InvalidPath, "filename");
    if name.is_empty()
        || name.len() > max_units
        || name
            .iter()
            .any(|u| *u < 32 || [34, 60, 62, 58, 47, 92, 124, 63, 42].contains(u))
        || matches!(name.last(), Some(32 | 46))
    {
        return Err(bad());
    }
    let stem: Vec<u16> = name
        .iter()
        .copied()
        .take_while(|u| *u != 46)
        .map(|u| if (97..=122).contains(&u) { u - 32 } else { u })
        .collect();
    let base = String::from_utf16_lossy(&stem);
    if ["CON", "PRN", "AUX", "NUL", "CONIN$", "CONOUT$"].contains(&base.as_str())
        || ((base.starts_with("COM") || base.starts_with("LPT"))
            && stem.len() == 4
            && ((49..=57).contains(&stem[3]) || [0xb9, 0xb2, 0xb3].contains(&stem[3])))
    {
        return Err(bad());
    }
    Ok(())
}
pub fn validate_unix_filename(name: &[u8], max_bytes: usize) -> PlatformResult<()> {
    if name.is_empty()
        || name.len() > max_bytes
        || name.contains(&0)
        || name.contains(&b'/')
        || name == b"."
        || name == b".."
    {
        return Err(PlatformError::new(
            PlatformErrorKind::InvalidPath,
            "filename",
        ));
    }
    Ok(())
}
/// For optional human search only; never determines path equality or overwrite decisions.
pub fn search_key(display: &str, case_sensitive: bool) -> String {
    let nfc: String = display.nfc().collect();
    if case_sensitive {
        nfc
    } else {
        nfc.to_lowercase()
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn windows_prefixes_remain_distinct() {
        for (s, k) in [
            (r"C:\data", WindowsPathKind::DriveAbsolute),
            (r"C:data", WindowsPathKind::DriveRelative),
            (r"\data", WindowsPathKind::Rooted),
            (r"\\server\share\a", WindowsPathKind::Unc),
            (r"\\?\C:\data", WindowsPathKind::ExtendedDrive),
            (r"\\?\UNC\server\share\a", WindowsPathKind::ExtendedUnc),
            (r"\\.\PhysicalDrive0", WindowsPathKind::Device),
        ] {
            assert_eq!(
                windows_path_kind(&s.encode_utf16().collect::<Vec<_>>()),
                k,
                "{s}"
            );
        }
    }
    #[test]
    fn rejects_reserved_names_but_preserves_non_unicode_units() {
        for s in [
            "CON",
            "con.txt",
            "NUL",
            "LPT1.log",
            "COM².txt",
            "a.",
            "a ",
            "a:b",
            "..",
        ] {
            assert!(
                validate_windows_filename(&s.encode_utf16().collect::<Vec<_>>(), 255).is_err(),
                "{s}"
            );
        }
        assert!(validate_windows_filename(&[0xd800, 97], 255).is_ok());
        assert!(validate_unix_filename(&[0xff, 97], 255).is_ok());
    }
    #[test]
    fn normalization_is_only_a_search_projection() {
        assert_eq!(search_key("e\u{301}", true), search_key("é", true));
        assert_ne!(
            NativePath::Unix("e\u{301}".as_bytes().to_vec()),
            NativePath::Unix("é".as_bytes().to_vec())
        );
        assert_ne!(search_key("A", true), search_key("a", true));
    }
}
