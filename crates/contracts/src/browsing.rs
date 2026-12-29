use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

/// Native code units are transported losslessly; labels must never be used as identity.
#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
pub enum BrowsePath {
    Unix(Vec<u8>),
    Windows(Vec<u16>),
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct BrowseRequest {
    pub version: u8,
    pub request_id: String,
    pub location: String,
    pub path: Option<BrowsePath>,
    pub snapshot: Option<String>,
    pub offset: usize,
    pub query: String,
    pub sort: String,
    pub descending: bool,
    #[serde(default)]
    pub include_hidden: bool,
    #[serde(default = "default_folders_first")]
    pub folders_first: bool,
    #[serde(default)]
    pub group: String,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct BrowseEntry {
    pub id: String,
    pub name: String,
    pub path: BrowsePath,
    pub kind: String,
    pub bytes: Option<String>,
    pub modified: Option<i64>,
    pub created: Option<i64>,
    pub read_only: Option<bool>,
    #[serde(default)]
    pub permissions: Option<String>,
    pub error: Option<String>,
    pub availability: Option<Availability>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub cloud_review: Option<CloudReview>,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub enum CloudReview {
    Finder,
    Explorer,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub enum Availability {
    Local,
    CloudOnly,
    Pinned,
    SyncError,
    Syncing,
    Unknown,
}
#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct StorageProvider {
    pub label: String,
    pub available: Option<String>,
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
    pub offline_access: bool,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct DownloadRequest {
    pub version: u8,
    pub request_id: String,
    pub snapshot: String,
    pub index: usize,
    pub entry_id: String,
    pub confirmed: bool,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct BrowsePage {
    pub provider: Option<StorageProvider>,
    pub snapshot: String,
    pub location: String,
    pub path: BrowsePath,
    pub parent: Option<BrowsePath>,
    pub entries: Vec<BrowseEntry>,
    pub offset: usize,
    pub total: usize,
    pub partial: bool,
    pub errors: String,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct UsageRequest {
    pub version: u8,
    pub request_id: String,
    pub root: Option<BrowsePath>,
    /// Optional expected mount-root object identity for explicit volume analysis.
    pub expected_root_identity: Option<String>,
    #[serde(default)]
    pub focus: usize,
    #[serde(default)]
    pub offset: usize,
    pub scan_id: Option<String>,
    #[serde(default)]
    pub conservative: bool,
    #[serde(default)]
    pub exclusions: Vec<String>,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct UsageRevealRequest {
    pub version: u8,
    pub request_id: String,
    pub job_id: String,
    pub entry_id: String,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct UsageView {
    pub job_id: Option<String>,
    /// Identity requested at the start of a whole-volume scan.
    pub volume_identity: Option<String>,
    pub nodes: Vec<UsageNodeView>,
    #[serde(default)]
    pub largest: Vec<UsageNodeView>,
    #[serde(default)]
    pub child_count: usize,
    #[serde(default)]
    pub focus: usize,
    #[serde(default)]
    pub observed: String,
    #[serde(default)]
    pub ages: Vec<UsageCategoryView>,
    #[serde(default)]
    pub hard_links: String,
    #[serde(default)]
    pub shared_clones: String,
    #[serde(default)]
    pub unknown_identity: String,
    #[serde(default)]
    pub permission_errors: String,
    #[serde(default)]
    pub issues: Vec<String>,
    pub estimated_reclaimable: Option<String>,
    pub files: String,
    pub errors: String,
    pub excluded: String,
    pub partial: bool,
    pub finished: bool,
    #[serde(default)]
    pub state: String,
    #[serde(default)]
    pub catalog_count: usize,
    #[serde(default)]
    pub catalog_partial: bool,
    #[serde(default)]
    pub categories: Vec<UsageCategoryView>,
    #[serde(default)]
    pub exclusion_reasons: std::collections::BTreeMap<String, String>,
    #[serde(default)]
    pub observed_excluded_bytes: String,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct UsageNodeView {
    #[serde(default)]
    pub id: usize,
    #[serde(default)]
    pub direct_bytes: String,
    #[serde(default)]
    pub files: String,
    #[serde(default)]
    pub directories: String,
    pub allocated: Option<String>,
    pub name: String,
    pub path: BrowsePath,
    pub parent: Option<usize>,
    pub bytes: String,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct UsageCategoryView {
    pub name: String,
    pub bytes: String,
    pub files: String,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct UsageFilesRequest {
    pub version: u8,
    pub request_id: String,
    pub job_id: String,
    pub mode: String,
    pub days: u32,
    pub offset: usize,
    /// Optional filename substring, applied before pagination.
    pub query: Option<String>,
    pub category: Option<String>,
    pub min_bytes: Option<String>,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct UsageFileView {
    pub entry: BrowseEntry,
    pub allocated: Option<String>,
    pub estimated_reclaimable: Option<String>,
    pub parent_path: BrowsePath,
    pub accessed: Option<i64>,
    pub usage: String,
    pub category: String,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct UsageFilesPage {
    pub job_id: String,
    pub items: Vec<UsageFileView>,
    pub offset: usize,
    pub total: usize,
    pub partial: bool,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct UsageHistoryEntry {
    pub root_identity: Option<String>,
    pub volume_total: Option<String>,
    pub volume_available: Option<String>,
    pub allocated: Option<String>,
    pub directories: Option<String>,
    pub policy: Option<String>,
    #[serde(default)]
    pub categories: Vec<UsageCategoryView>,
    pub id: String,
    pub root: BrowsePath,
    pub label: String,
    pub started_at: i64,
    pub finished_at: Option<i64>,
    pub bytes: String,
    pub files: String,
    pub excluded: String,
    pub partial: bool,
    pub state: String,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct UsageForecast {
    pub days: u64,
    pub bytes_per_day: String,
    pub samples: usize,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct UsageGrowth {
    pub daily_ids: Vec<String>,
    pub forecast: Option<UsageForecast>,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct UsageHistory {
    #[serde(default)]
    pub growth: Vec<UsageGrowth>,
    pub scans: Vec<UsageHistoryEntry>,
}

fn default_folders_first() -> bool {
    true
}
