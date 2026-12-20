use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SystemInventoryRequest {
    pub version: u8,
    pub request_id: String,
    pub action: InventoryAction,
    pub app_key: Option<String>,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub enum InventoryAction {
    Applications,
    Resources,
    ApplicationSize,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct InstalledApplication {
    pub key: String,
    pub name: String,
    pub location: String,
    pub scope: String,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ApplicationInventory {
    pub supported: bool,
    pub complete: bool,
    pub applications: Vec<InstalledApplication>,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ApplicationSize {
    pub logical_bytes: String,
    pub files: u64,
    pub complete: bool,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ResourceSample {
    pub cpu_percent: Option<f64>,
    pub memory_total: Option<String>,
    pub memory_available: Option<String>,
    pub memory_active: Option<String>,
    pub memory_wired: Option<String>,
    pub memory_compressed: Option<String>,
    pub memory_free: Option<String>,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", tag = "kind", content = "data")]
pub enum SystemInventoryView {
    Applications(ApplicationInventory),
    Resources(ResourceSample),
    ApplicationSize(ApplicationSize),
}
