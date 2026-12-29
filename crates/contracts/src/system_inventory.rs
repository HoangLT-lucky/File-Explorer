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
    Processes,
    ApplicationSize,
    UninstallReview,
    NativeUninstall,
    OpenStorageSettings,
    OpenSnapshotTools,
    OpenBackupSettings,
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
pub struct UninstallReview {
    pub support_folders: Vec<String>,
    pub complete: bool,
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
    pub gpu_percent: Option<f64>,
    pub core_percent: Option<Vec<Option<f64>>>,
    pub memory_total: Option<String>,
    pub memory_available: Option<String>,
    pub memory_active: Option<String>,
    pub memory_wired: Option<String>,
    pub memory_compressed: Option<String>,
    pub memory_free: Option<String>,
    pub memory_inactive: Option<String>,
    pub swap_total: Option<String>,
    pub swap_used: Option<String>,
    pub memory_pressure: Option<MemoryPressure>,
    pub disk_devices: Option<Vec<DiskDeviceRate>>,
    pub network_receive_bytes_per_second: Option<String>,
    pub network_send_bytes_per_second: Option<String>,
    pub network_interface_count: Option<u32>,
    pub battery_present: Option<bool>,
    pub battery_percent: Option<f64>,
    pub battery_charging: Option<bool>,
    pub on_ac_power: Option<bool>,
    pub thermal_state: Option<ThermalState>,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct DiskDeviceRate {
    pub id: String,
    pub name: String,
    pub read_bytes_per_second: Option<String>,
    pub write_bytes_per_second: Option<String>,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub enum MemoryPressure {
    Normal,
    Warning,
    Critical,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub enum ThermalState {
    Nominal,
    Fair,
    Serious,
    Critical,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", tag = "kind", content = "data")]
pub enum SystemInventoryView {
    Applications(ApplicationInventory),
    Resources(Box<ResourceSample>),
    Processes(ProcessInventory),
    ApplicationSize(ApplicationSize),
    UninstallReview(UninstallReview),
    NativeUninstall(bool),
    OpenStorageSettings(bool),
    OpenSnapshotTools(bool),
    OpenBackupSettings(bool),
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ProcessInventory {
    pub supported: bool,
    pub complete: bool,
    pub unavailable: u32,
    pub processes: Vec<ProcessSample>,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ProcessSample {
    pub pid: u32,
    /// Local, opaque instance identity; never follow a reused PID.
    pub instance_id: Option<String>,
    pub name: String,
    pub app_key: Option<String>,
    pub app_name: Option<String>,
    pub cpu_percent: Option<f64>,
    pub resident_bytes: Option<String>,
    pub read_bytes_per_second: Option<String>,
    pub write_bytes_per_second: Option<String>,
}
