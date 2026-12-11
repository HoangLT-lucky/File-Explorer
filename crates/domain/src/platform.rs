//! Platform-neutral values. Native encoding is identity; display text is not a path.
#[derive(Clone, Debug, PartialEq, Eq, Hash)]
pub enum NativePath {
    Unix(Vec<u8>),
    Windows(Vec<u16>),
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum UserDirectory {
    Home,
    Desktop,
    Documents,
    Downloads,
    Pictures,
    Music,
    Videos,
    ApplicationData,
    LocalApplicationData,
    Cache,
    Temporary,
}
impl UserDirectory {
    pub const ALL: [Self; 11] = [
        Self::Home,
        Self::Desktop,
        Self::Documents,
        Self::Downloads,
        Self::Pictures,
        Self::Music,
        Self::Videos,
        Self::ApplicationData,
        Self::LocalApplicationData,
        Self::Cache,
        Self::Temporary,
    ];
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Knowledge {
    Yes,
    No,
    Unknown,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct FilesystemCapabilities {
    pub case_sensitive: Knowledge,
    pub case_preserving: Knowledge,
    pub read_only: Knowledge,
    pub symbolic_links: Knowledge,
    pub hard_links: Knowledge,
    pub persistent_permissions: Knowledge,
    pub max_component_units: Option<u32>,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum VolumeKind {
    Internal,
    External,
    Removable,
    Network,
    Unknown,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Volume {
    /// A native mount location, not a persistent volume identifier.
    pub mount: NativePath,
    pub label: Option<String>,
    pub kind: VolumeKind,
    pub capabilities: FilesystemCapabilities,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct VolumeSnapshot {
    pub volumes: Vec<Volume>,
    pub complete: bool,
    pub unavailable_count: usize,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum LinkKind {
    None,
    Symbolic,
    Junction,
    OtherReparsePoint,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum FollowLinks {
    No,
    Yes,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Ownership {
    Unix {
        user: u32,
        group: u32,
    },
    Windows {
        owner_sid: String,
        group_sid: Option<String>,
    },
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct FilePermissions {
    /// Filesystem read-only attribute / Unix mode only; NOT an effective access decision.
    pub read_only: bool,
    pub unix_mode: Option<u32>,
    pub acl_present: Knowledge,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct FileMetadata {
    pub is_directory: bool,
    pub link: LinkKind,
    pub link_target: Option<NativePath>,
    pub is_mount_point: Knowledge,
    pub size: u64,
    pub permissions: FilePermissions,
    pub ownership: Ownership,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum IconEncoding {
    Png,
    Rgba8,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct FileIcon {
    pub encoding: IconEncoding,
    pub bytes: Vec<u8>,
    pub width: u32,
    pub height: u32,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct FileAssociation {
    pub application: NativePath,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum TransferIntent {
    Copy,
    Cut,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum ClipboardContent {
    Empty,
    Text(String),
    Files {
        paths: Vec<NativePath>,
        intent: TransferIntent,
    },
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Appearance {
    Light,
    Dark,
    HighContrast,
    Unknown,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PrimaryModifier {
    Command,
    Control,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct KeyboardConventions {
    pub primary: PrimaryModifier,
    pub open: &'static str,
    pub rename: &'static str,
    pub trash: &'static str,
    pub path_separator: char,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct TrashReceipt {
    pub original: NativePath,
    pub trashed_location: Option<NativePath>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct VolumeSpace {
    pub total: u64,
    pub free: u64,
    pub available: u64,
    pub filesystem: String,
}
