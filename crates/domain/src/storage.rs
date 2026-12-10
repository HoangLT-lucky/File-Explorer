//! Durable records are user state or observations, never filesystem mutation authority.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Collection {
    ApplicationSettings,
    UserPreferences,
    Favorites,
    Bookmarks,
    WorkspaceLayouts,
    RecentLocations,
    FileMetadata,
    ThumbnailMetadata,
    SearchIndexState,
    StorageScanHistory,
    FileOperationHistory,
    Tags,
    Ratings,
    SavedSearches,
    BackgroundJobHistory,
}
impl Collection {
    pub const ALL: [Self; 15] = [
        Self::ApplicationSettings,
        Self::UserPreferences,
        Self::Favorites,
        Self::Bookmarks,
        Self::WorkspaceLayouts,
        Self::RecentLocations,
        Self::FileMetadata,
        Self::ThumbnailMetadata,
        Self::SearchIndexState,
        Self::StorageScanHistory,
        Self::FileOperationHistory,
        Self::Tags,
        Self::Ratings,
        Self::SavedSearches,
        Self::BackgroundJobHistory,
    ];
    pub const fn table(self) -> &'static str {
        match self {
            Self::ApplicationSettings => "application_settings",
            Self::UserPreferences => "user_preferences",
            Self::Favorites => "favorites",
            Self::Bookmarks => "bookmarks",
            Self::WorkspaceLayouts => "workspace_layouts",
            Self::RecentLocations => "recent_locations",
            Self::FileMetadata => "file_metadata",
            Self::ThumbnailMetadata => "thumbnail_metadata",
            Self::SearchIndexState => "search_index_state",
            Self::StorageScanHistory => "storage_scan_history",
            Self::FileOperationHistory => "file_operation_history",
            Self::Tags => "tags",
            Self::Ratings => "ratings",
            Self::SavedSearches => "saved_searches",
            Self::BackgroundJobHistory => "background_job_history",
        }
    }
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Record {
    pub key: String,
    /// Version of this collection's JSON payload contract, independent of SQL schema version.
    pub payload_version: u32,
    pub json: String,
    pub path: Option<crate::platform::NativePath>,
    pub revision: u64,
    pub updated_at: i64,
}
#[derive(Clone, Debug)]
pub enum Mutation {
    /// None means insert-only; Some(revision) means compare-and-swap update.
    Put {
        collection: Collection,
        record: Record,
        expected_revision: Option<u64>,
    },
    Delete {
        collection: Collection,
        key: String,
        expected_revision: u64,
    },
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum StorageError {
    Invalid,
    Conflict,
    Busy,
    Incompatible,
    Corrupt,
    Unavailable,
}
impl std::fmt::Display for StorageError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "Storage error: {self:?}")
    }
}
impl std::error::Error for StorageError {}
pub type StorageResult<T> = Result<T, StorageError>;
/// Blocking port: invoke only on dedicated workers. Reads are bounded and paginated.
pub trait RecordStore: Send + Sync {
    fn get(&self, collection: Collection, key: &str) -> StorageResult<Option<Record>>;
    fn list(&self, collection: Collection, after: &str, limit: usize)
    -> StorageResult<Vec<Record>>;
    fn apply(&self, mutations: &[Mutation]) -> StorageResult<()>;
}
