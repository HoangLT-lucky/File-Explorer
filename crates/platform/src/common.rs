use explorer_application::platform::*;
use std::path::{Path, PathBuf};
pub fn from_path(path: &Path) -> NativePath {
    #[cfg(unix)]
    {
        use std::os::unix::ffi::OsStrExt;
        NativePath::Unix(path.as_os_str().as_bytes().to_vec())
    }
    #[cfg(windows)]
    {
        use std::os::windows::ffi::OsStrExt;
        NativePath::Windows(path.as_os_str().encode_wide().collect())
    }
}
pub fn to_path(path: &NativePath) -> PlatformResult<PathBuf> {
    let invalid = || PlatformError::new(PlatformErrorKind::InvalidPath, "path");
    match path {
        #[cfg(unix)]
        NativePath::Unix(bytes) => {
            use std::os::unix::ffi::OsStringExt;
            if bytes.contains(&0) || bytes.is_empty() {
                return Err(invalid());
            }
            Ok(PathBuf::from(std::ffi::OsString::from_vec(bytes.clone())))
        }
        #[cfg(windows)]
        NativePath::Windows(units) => {
            use std::os::windows::ffi::OsStringExt;
            if units.contains(&0) || units.is_empty() {
                return Err(invalid());
            }
            Ok(PathBuf::from(std::ffi::OsString::from_wide(units)))
        }
        _ => Err(PlatformError::new(
            PlatformErrorKind::UnsupportedEncoding,
            "path",
        )),
    }
}
pub(crate) fn absolute(path: &NativePath) -> PlatformResult<PathBuf> {
    let p = to_path(path)?;
    if !p.is_absolute() {
        return Err(PlatformError::new(
            PlatformErrorKind::InvalidPath,
            "absolute_path",
        ));
    }
    Ok(p)
}
pub(crate) fn io_error(error: std::io::Error, operation: &'static str) -> PlatformError {
    let kind = match error.kind() {
        #[cfg(windows)]
        _ if matches!(error.raw_os_error(), Some(86 | 1219 | 1244 | 1326 | 1909)) => {
            PlatformErrorKind::AuthenticationRequired
        }
        #[cfg(windows)]
        _ if matches!(
            error.raw_os_error(),
            Some(21 | 53 | 55 | 64 | 67 | 1167 | 1201 | 2250)
        ) =>
        {
            PlatformErrorKind::Unavailable
        }
        #[cfg(windows)]
        _ if matches!(error.raw_os_error(), Some(121 | 1460)) => PlatformErrorKind::TimedOut,
        #[cfg(target_os = "macos")]
        _ if matches!(error.raw_os_error(), Some(libc::EAUTH | libc::ENEEDAUTH)) => {
            PlatformErrorKind::AuthenticationRequired
        }
        std::io::ErrorKind::TimedOut => PlatformErrorKind::TimedOut,
        std::io::ErrorKind::ReadOnlyFilesystem => PlatformErrorKind::ReadOnly,
        std::io::ErrorKind::Unsupported => PlatformErrorKind::Unsupported,
        std::io::ErrorKind::NetworkDown
        | std::io::ErrorKind::NetworkUnreachable
        | std::io::ErrorKind::NotConnected
        | std::io::ErrorKind::ConnectionReset
        | std::io::ErrorKind::HostUnreachable
        | std::io::ErrorKind::StaleNetworkFileHandle => PlatformErrorKind::Unavailable,
        std::io::ErrorKind::NotFound => PlatformErrorKind::NotFound,
        std::io::ErrorKind::PermissionDenied => PlatformErrorKind::PermissionDenied,
        _ => PlatformErrorKind::OsError,
    };
    PlatformError {
        kind,
        operation,
        native_code: error.raw_os_error().map(i64::from),
    }
}
pub(crate) fn validate_clipboard(content: &ClipboardContent) -> PlatformResult<()> {
    let too_large = match content {
        ClipboardContent::Text(s) => s.len() > 1_048_576 || s.contains('\0'),
        ClipboardContent::Files { paths, .. } => {
            paths.is_empty()
                || paths.len() > 256
                || paths
                    .iter()
                    .map(|p| match p {
                        NativePath::Unix(v) => v.len() + 1,
                        NativePath::Windows(v) => (v.len() + 1) * 2,
                    })
                    .sum::<usize>()
                    > 4 * 1024 * 1024 - 1024
                || paths.iter().any(|p| match p {
                    NativePath::Unix(v) => v.len() > 32768,
                    NativePath::Windows(v) => v.len() > 32768,
                })
        }
        ClipboardContent::Empty => false,
    };
    if too_large {
        return Err(PlatformError::new(
            PlatformErrorKind::LimitExceeded,
            "clipboard",
        ));
    }
    if let ClipboardContent::Files { paths, .. } = content {
        for p in paths {
            absolute(p)?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn clipboard_rejects_oversize_text_and_paths_before_mutation() {
        assert_eq!(
            validate_clipboard(&ClipboardContent::Text("x".repeat(1_048_577)))
                .unwrap_err()
                .kind,
            PlatformErrorKind::LimitExceeded
        );
        assert!(validate_clipboard(&ClipboardContent::Text("a\0b".into())).is_err());
        assert!(
            validate_clipboard(&ClipboardContent::Files {
                paths: vec![],
                intent: TransferIntent::Copy
            })
            .is_err()
        );
        let path = from_path(&std::env::temp_dir());
        assert!(
            validate_clipboard(&ClipboardContent::Files {
                paths: vec![path; 257],
                intent: TransferIntent::Copy
            })
            .is_err()
        );
        assert!(
            validate_clipboard(&ClipboardContent::Files {
                paths: vec![from_path(Path::new("relative"))],
                intent: TransferIntent::Copy
            })
            .is_err()
        );
    }
}
