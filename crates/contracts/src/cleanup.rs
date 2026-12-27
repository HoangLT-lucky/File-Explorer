use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CleanupRequest {
    pub version: u8,
    pub request_id: String,
    pub snapshot: String,
    pub action: CleanupAction,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(tag = "type", rename_all = "camelCase", deny_unknown_fields)]
pub enum CleanupMode {
    Quick,
    Deep,
    Custom {
        #[serde(rename = "minimumMiB")]
        minimum_mib: u32,
    },
    Safe,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(tag = "type", rename_all = "camelCase", deny_unknown_fields)]
pub enum CleanupAction {
    Scan {
        exclusions: Vec<String>,
        #[serde(default)]
        mode: Option<CleanupMode>,
    },
    Pause {
        paused: bool,
    },
    List {
        scan: String,
        category: String,
        days: u32,
        offset: usize,
        view: Option<CleanupView>,
    },
    Preview {
        scan: String,
        index: usize,
    },
    Plan {
        scan: String,
        indices: Vec<usize>,
    },
    Trash {
        scan: String,
        proposal: String,
        confirmation: String,
        caution: bool,
    },
}
#[derive(Debug, Default, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CleanupPage {
    pub scan: String,
    pub files: usize,
    pub skipped: u64,
    pub logical: String,
    pub groups: usize,
    pub categories: Vec<CleanupCategory>,
    pub count: usize,
    pub estimate: Option<String>,
    pub items: Vec<CleanupItem>,
    pub proposal: Option<String>,
    pub moved: usize,
    pub stopped: bool,
    pub execution: Option<CleanupExecution>,
}
#[derive(Debug, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CleanupCategory {
    pub name: String,
    pub count: usize,
    pub advice: String,
}
#[derive(Debug, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CleanupItem {
    pub index: usize,
    pub path: String,
    pub bytes: String,
    pub allocated: Option<String>,
    pub modified: i64,
    pub categories: Vec<String>,
    pub caution: bool,
    pub reason: String,
    pub selectable: bool,
    pub keeper: Option<String>,
    pub picture: Option<String>,
    pub excerpt: Option<String>,
}

#[derive(Debug, Default, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CleanupView {
    pub sort: CleanupSort,
    pub risk: CleanupRisk,
    pub minimum_mib: u32,
    pub path_contains: String,
}
#[derive(Debug, Default, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub enum CleanupSort {
    #[default]
    Largest,
    Smallest,
    Name,
    Oldest,
    Newest,
}
#[derive(Debug, Default, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub enum CleanupRisk {
    #[default]
    All,
    Verified,
    Caution,
    Protected,
}

#[derive(Debug, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CleanupExecution {
    pub journal_incomplete: bool,
    pub results: Vec<CleanupResult>,
}
#[derive(Debug, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CleanupResult {
    pub path: String,
    pub outcome: CleanupOutcome,
}
#[derive(Debug, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub enum CleanupOutcome {
    Moved,
    Blocked,
    Uncertain,
    NotStarted,
}
