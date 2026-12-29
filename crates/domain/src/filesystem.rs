//! Observed filesystem facts, without native handles or serialization dependencies.
use crate::platform::{FilePermissions, Knowledge};
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum FileKind {
    File,
    Directory,
    SymbolicLink,
    Junction,
    Other,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub struct Timestamp {
    pub seconds: i64,
    pub nanos: u32,
}
/// Object identity, not directory-entry identity. Hard links share this value; IDs may be reused after deletion.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub struct ObjectId {
    pub volume: u64,
    pub file: u128,
}
/// Provider evidence independent of ordinary file residency. Absence is unknown.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum CloudStatus {
    Pinned,
    Error,
    ICloudCurrent,
    WindowsCurrent,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct FsMetadata {
    pub kind: FileKind,
    /// None for directories: navigation never computes recursive totals.
    pub logical_size: Option<u64>,
    /// Native allocation accounting, not exclusive/reclaimable space; None when unsupported.
    pub allocated_size: Option<u64>,
    pub link_count: Option<u64>,
    /// Optional scan-only facts. Full clones have the same data stream on a volume.
    pub clone_id: Option<u64>,
    pub private_size: Option<u64>,
    pub created: Option<Timestamp>,
    pub modified: Option<Timestamp>,
    pub accessed: Option<Timestamp>,
    /// Cloud-only content must not be hydrated by background analysis.
    pub syncing: bool,
    pub cloud_status: Option<CloudStatus>,
    pub cloud_placeholder: Knowledge,
    pub permissions: FilePermissions,
    pub hidden: bool,
    pub package: Knowledge,
    pub application_bundle: Knowledge,
    pub object_id: Option<ObjectId>,
    pub volume_id: Option<u64>,
}

impl FsMetadata {
    pub fn resident(&self) -> bool {
        self.cloud_placeholder == Knowledge::No
            && !self.syncing
            && self.cloud_status != Some(CloudStatus::Error)
    }

    pub fn cloud_reviewable(&self) -> bool {
        self.kind == FileKind::File
            && self.resident()
            && self.link_count == Some(1)
            && self.object_id.is_some()
            && matches!(
                self.cloud_status,
                Some(CloudStatus::ICloudCurrent | CloudStatus::WindowsCurrent)
            )
    }
}

/// Support at a location. Effective access is always decided by the OS at use time.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct ProviderCapabilities {
    pub read: bool,
    pub write: bool,
    pub rename: bool,
    pub delete: bool,
    pub trash: bool,
    pub list: bool,
    pub watch: bool,
    pub search: bool,
    pub preview: bool,
    pub available_space: bool,
    /// Can work with resident items without a network connection.
    pub offline_access: bool,
}

#[derive(Clone, Debug)]
pub struct ProviderInfo {
    pub label: String,
    pub capabilities: ProviderCapabilities,
    pub available: Option<u64>,
}

#[derive(Clone, Debug)]
pub struct ManagedRoot {
    pub label: String,
    pub path: crate::platform::NativePath,
}
