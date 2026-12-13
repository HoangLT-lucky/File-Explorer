use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PreviewRequest {
    pub version: u8,
    pub request_id: String,
    pub snapshot: String,
    pub index: usize,
    pub page: u32,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PreviewView {
    pub kind: String,
    pub extension: String,
    pub searchable: bool,
    pub zoom: bool,
    pub playback: bool,
    pub pages: u32,
    pub text: Option<String>,
    pub rows: Option<Vec<Vec<String>>>,
    pub error: Option<String>,
}
