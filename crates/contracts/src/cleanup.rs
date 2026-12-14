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
pub enum CleanupAction {
    Scan {
        exclusions: Vec<String>,
    },
    List {
        scan: String,
        category: String,
        days: u32,
        offset: usize,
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
    pub modified: i64,
    pub categories: Vec<String>,
    pub caution: bool,
    pub reason: String,
    pub selectable: bool,
    pub keeper: Option<String>,
    pub picture: Option<String>,
    pub excerpt: Option<String>,
}
