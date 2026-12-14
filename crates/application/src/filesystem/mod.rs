//! Non-recursive directory engine. Native I/O is delegated to ports on dedicated bounded workers.
use crate::platform::{NativePath, PlatformError, PlatformErrorKind, PlatformResult};
pub use explorer_domain::filesystem::*;
pub mod engine;
pub use engine::*;

#[derive(Clone, Debug)]
pub struct Observation {
    pub name: NativePath,
    pub metadata: PlatformResult<FsMetadata>,
}
pub type DirectoryStream = Box<dyn Iterator<Item = PlatformResult<Observation>> + Send>;
pub trait FilesystemProvider: Send + Sync + 'static {
    /// Conservative defaults for a metadata-only backend.
    fn provider_info(&self, _root: &NativePath) -> PlatformResult<ProviderInfo> {
        Ok(ProviderInfo {
            label: "Filesystem".into(),
            capabilities: ProviderCapabilities {
                list: true,
                ..Default::default()
            },
            available: None,
        })
    }
    fn managed_roots(&self) -> Vec<ManagedRoot> {
        vec![]
    }
    /// Explicit single-item consent only. Never called by a scanner.
    fn download(
        &self,
        _root: &NativePath,
        _parent: ObjectId,
        _entry: &DirectoryEntry,
    ) -> PlatformResult<()> {
        Err(error(PlatformErrorKind::Unsupported, "download"))
    }
    /// Must not recursively follow links or open child directories.
    fn read_directory(&self, root: &NativePath) -> PlatformResult<DirectoryStream>;
    /// Optional additional allocation facts only needed by disk analysis.
    fn usage_directory(&self, root: &NativePath) -> PlatformResult<DirectoryStream> {
        self.read_directory(root)
    }
    /// No-follow metadata. Does not recursively aggregate sizes.
    fn inspect(&self, path: &NativePath) -> PlatformResult<FsMetadata>;
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SortField {
    Name,
    Size,
    Modified,
    Created,
    Kind,
    Extension,
    Permissions,
}
#[derive(Clone, Debug)]
pub struct DirectoryOptions {
    pub sort: SortField,
    pub group: Option<SortField>,
    pub descending: bool,
    pub directories_first: bool,
    pub case_sensitive: bool,
    pub include_hidden: bool,
    pub kinds: Vec<FileKind>,
    pub name_contains: Option<String>,
    pub batch_size: usize,
}
impl Default for DirectoryOptions {
    fn default() -> Self {
        Self {
            sort: SortField::Name,
            group: None,
            descending: false,
            directories_first: true,
            case_sensitive: true,
            include_hidden: true,
            kinds: vec![],
            name_contains: None,
            batch_size: 256,
        }
    }
}
impl DirectoryOptions {
    pub(crate) fn validate(&self) -> PlatformResult<()> {
        if !(1..=256).contains(&self.batch_size)
            || self.kinds.len() > 5
            || self.name_contains.as_ref().is_some_and(|s| s.len() > 1024)
        {
            return Err(error(PlatformErrorKind::LimitExceeded, "directory_options"));
        }
        Ok(())
    }
}
pub(crate) fn error(kind: PlatformErrorKind, operation: &'static str) -> PlatformError {
    PlatformError::new(kind, operation)
}
pub fn display_name(name: &NativePath) -> String {
    match name {
        NativePath::Unix(v) => String::from_utf8_lossy(v).into_owned(),
        NativePath::Windows(v) => String::from_utf16_lossy(v),
    }
}
pub(crate) fn path_bytes(name: &NativePath) -> usize {
    match name {
        NativePath::Unix(v) => v.len(),
        NativePath::Windows(v) => v.len() * 2,
    }
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub struct EntryId {
    pub snapshot: u64,
    pub ordinal: u64,
}
#[derive(Clone, Debug)]
pub struct DirectoryEntry {
    pub id: EntryId,
    pub name: NativePath,
    pub metadata: PlatformResult<FsMetadata>,
    pub filesystem_boundary: crate::platform::Knowledge,
}

pub mod mock;

#[cfg(test)]
mod tests;
