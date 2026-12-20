use crate::BrowsePath;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
#[derive(Clone, Copy, Debug, Deserialize, Serialize, JsonSchema, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum SearchMode {
    Direct,
    Native,
    Indexed,
    Refresh,
    Rebuild,
    Clear,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SearchMark {
    pub key: String,
    pub rating: u8,
    pub tags: String,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SearchRequest {
    pub version: u8,
    pub request_id: String,
    pub snapshot: String,
    pub mode: SearchMode,
    pub query: String,
    pub offset: usize,
    pub exclusions: Vec<String>,
    pub content: bool,
    /// Omitted means recursive, for compatibility with existing clients.
    pub include_subfolders: Option<bool>,
    pub marks: Vec<SearchMark>,
}
#[derive(Debug, Clone, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SearchHit {
    pub relative: String,
    pub parent: BrowsePath,
    pub kind: String,
    pub bytes: String,
    pub rating: u8,
    pub modified: Option<u64>,
}
#[derive(Debug, Clone, Deserialize, Serialize, JsonSchema, Default)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SearchPage {
    pub hits: Vec<SearchHit>,
    pub more: bool,
    pub visited: u64,
    pub skipped: u64,
    pub updated: Option<u64>,
    pub changed: u64,
    pub source: String,
    pub watching: bool,
}
