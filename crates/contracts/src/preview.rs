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
    pub image: Option<ImageRequest>,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ImageRequest {
    pub tile: Option<ImageTile>,
    pub prefetch: bool,
    #[serde(default)]
    pub metadata_only: bool,
    #[serde(default)]
    pub full_raw: bool,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct ImageTile {
    pub x: u32,
    pub y: u32,
    pub sample: u32,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct ImageInfo {
    pub width: u32,
    pub height: u32,
    pub orientation: u8,
    pub profile: String,
    pub fields: Vec<(String, String, String)>,
    pub histogram: Vec<Vec<u32>>,
    pub raw: bool,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PreviewView {
    pub image: Option<ImageInfo>,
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
