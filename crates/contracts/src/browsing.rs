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
    pub error: Option<String>,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct BrowsePage {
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
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct UsageView {
    pub job_id: Option<String>,
    pub nodes: Vec<UsageNodeView>,
    pub files: String,
    pub errors: String,
    pub excluded: String,
    pub partial: bool,
    pub finished: bool,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct UsageNodeView {
    pub name: String,
    pub path: BrowsePath,
    pub parent: Option<usize>,
    pub bytes: String,
}
