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
    pub cloud_placeholder: Knowledge,
    pub permissions: FilePermissions,
    pub hidden: bool,
    pub package: Knowledge,
    pub application_bundle: Knowledge,
    pub object_id: Option<ObjectId>,
    pub volume_id: Option<u64>,
}
