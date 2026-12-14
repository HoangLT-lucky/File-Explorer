//! Synchronous platform ports. Invoke blocking methods on bounded workers, never async runtime/UI threads.
//! UI-thread-only adapters report WrongThread; dispatch those through the desktop event loop.
pub use explorer_domain::platform::*;
use std::fmt;
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PlatformErrorKind {
    NotFound,
    PermissionDenied,
    InvalidPath,
    UnsupportedEncoding,
    Unsupported,
    Unavailable,
    TimedOut,
    ReadOnly,
    AuthenticationRequired,
    Syncing,
    Busy,
    WrongThread,
    LimitExceeded,
    Cancelled,
    OsError,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PlatformError {
    pub kind: PlatformErrorKind,
    pub operation: &'static str,
    pub native_code: Option<i64>,
}
impl PlatformError {
    pub const fn new(kind: PlatformErrorKind, operation: &'static str) -> Self {
        Self {
            kind,
            operation,
            native_code: None,
        }
    }
}
impl fmt::Display for PlatformError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}: {:?}", self.operation, self.kind)
    }
}
impl std::error::Error for PlatformError {}
pub type PlatformResult<T> = Result<T, PlatformError>;
pub trait DirectoryProvider {
    fn directory(&self, directory: UserDirectory) -> PlatformResult<NativePath>;
}
pub trait VolumeProvider {
    fn volume_space(&self, _path: &NativePath) -> PlatformResult<VolumeSpace> {
        Err(PlatformError::new(
            PlatformErrorKind::Unsupported,
            "volume_space",
        ))
    }
    fn volumes(&self) -> PlatformResult<VolumeSnapshot>;
    fn filesystem_capabilities(&self, path: &NativePath) -> PlatformResult<FilesystemCapabilities>;
}
pub trait MetadataProvider {
    fn metadata(&self, path: &NativePath, follow: FollowLinks) -> PlatformResult<FileMetadata>;
}
pub trait ShellProvider {
    fn file_icon(&self, path: &NativePath) -> PlatformResult<FileIcon>;
    fn association(&self, path: &NativePath) -> PlatformResult<Option<FileAssociation>>;
    /// User intent and scope validation belong to the calling application service.
    fn open_file(&self, path: &NativePath) -> PlatformResult<()>;
    fn reveal_file(&self, path: &NativePath) -> PlatformResult<()>;
    /// Recycle only. Never fall back to permanent deletion or elevate.
    fn trash(&self, path: &NativePath) -> PlatformResult<TrashReceipt>;
}
pub trait ClipboardProvider {
    fn read_clipboard(&self) -> PlatformResult<ClipboardContent>;
    fn write_clipboard(&self, content: &ClipboardContent) -> PlatformResult<()>;
}
pub trait DesktopProvider {
    fn appearance(&self) -> PlatformResult<Appearance>;
    fn keyboard_conventions(&self) -> KeyboardConventions;
}
pub trait PlatformProvider:
    DirectoryProvider
    + VolumeProvider
    + MetadataProvider
    + ShellProvider
    + ClipboardProvider
    + DesktopProvider
{
}
impl<
    T: DirectoryProvider
        + VolumeProvider
        + MetadataProvider
        + ShellProvider
        + ClipboardProvider
        + DesktopProvider,
> PlatformProvider for T
{
}
