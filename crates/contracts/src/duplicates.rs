use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct DuplicateRequest {
    pub version: u8,
    pub request_id: String,
    pub snapshot: String,
    pub action: DuplicateAction,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(tag = "type", rename_all = "camelCase", deny_unknown_fields)]
pub enum DuplicateAction {
    Scan {
        exclusions: Vec<String>,
        threshold: Option<u32>,
        folder: String,
        format: String,
        oldest: bool,
        resolution: bool,
    },
    Compare {
        scan: String,
        group: usize,
        left: usize,
        right: usize,
        preview: bool,
    },
    Trash {
        scan: String,
        proposal: String,
        confirmation: String,
    },
}
#[derive(Debug, Default, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct DuplicatePage {
    pub scan: String,
    pub visited: usize,
    pub sampled: usize,
    pub hashed: usize,
    pub skipped: u64,
    pub exact: usize,
    pub similar: usize,
    pub name: usize,
    pub links: usize,
    pub group: usize,
    pub members: usize,
    pub distance: Option<u32>,
    pub pair: Vec<DuplicateItem>,
    pub proposal: Option<String>,
    pub blocked_reason: Option<String>,
    pub trashed: bool,
}
#[derive(Debug, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct DuplicateItem {
    pub index: usize,
    pub path: String,
    pub bytes: String,
    pub modified: i64,
    pub links: Option<u64>,
    pub dimensions: Option<String>,
    pub picture: Option<String>,
    pub excerpt: Option<String>,
}
