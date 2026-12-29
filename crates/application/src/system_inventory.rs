//! Native inventory, resource sampling and user-directed uninstall handoff.
#[derive(Debug, Clone)]
pub struct InstalledApplication {
    pub key: String,
    pub name: String,
    pub location: String,
    pub scope: &'static str,
}
#[derive(Debug)]
pub struct ApplicationInventory {
    pub supported: bool,
    pub complete: bool,
    pub applications: Vec<InstalledApplication>,
}
#[derive(Debug)]
pub struct ApplicationSize {
    pub logical_bytes: u64,
    pub files: u64,
    pub complete: bool,
}
#[derive(Debug, Default)]
pub struct ResourceSample {
    pub cpu_percent: Option<f64>,
    pub gpu_percent: Option<f64>,
    pub core_percent: Option<Vec<Option<f64>>>,
    pub memory_total: Option<u64>,
    pub memory_available: Option<u64>,
    pub memory_active: Option<u64>,
    pub memory_wired: Option<u64>,
    pub memory_compressed: Option<u64>,
    pub memory_free: Option<u64>,
    pub memory_inactive: Option<u64>,
    pub swap_total: Option<u64>,
    pub swap_used: Option<u64>,
    pub memory_pressure: Option<MemoryPressure>,
    pub disk_devices: Option<Vec<DiskDeviceRate>>,
    pub network_receive_bytes_per_second: Option<u64>,
    pub network_send_bytes_per_second: Option<u64>,
    pub network_interface_count: Option<u32>,
    pub battery_present: Option<bool>,
    pub battery_percent: Option<f64>,
    pub battery_charging: Option<bool>,
    pub on_ac_power: Option<bool>,
    pub thermal_state: Option<ThermalState>,
}
#[derive(Debug)]
pub struct DiskDeviceRate {
    pub id: String,
    pub name: String,
    pub read_bytes_per_second: Option<u64>,
    pub write_bytes_per_second: Option<u64>,
}
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MemoryPressure {
    Normal,
    Warning,
    Critical,
}
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ThermalState {
    Nominal,
    Fair,
    Serious,
    Critical,
}
#[derive(Debug, Default)]
pub struct ProcessInventory {
    pub supported: bool,
    pub complete: bool,
    pub unavailable: u32,
    pub processes: Vec<ProcessSample>,
}
#[derive(Debug)]
pub struct ProcessSample {
    pub pid: u32,
    /// Local, opaque instance identity; never follow a reused PID.
    pub instance_id: Option<String>,
    pub name: String,
    pub app_key: Option<String>,
    pub app_name: Option<String>,
    pub cpu_percent: Option<f64>,
    pub resident_bytes: Option<u64>,
    pub read_bytes_per_second: Option<u64>,
    pub write_bytes_per_second: Option<u64>,
}
#[derive(Debug)]
pub struct UninstallReview {
    pub support_folders: Vec<String>,
    pub complete: bool,
}
/// User-directed UI dispatch only. No path, command, or maintenance operation.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MaintenanceTool {
    Storage,
    Snapshots,
    Backup,
}
pub trait SystemInventoryProvider {
    fn open_maintenance(&self, tool: MaintenanceTool) -> bool;
    fn uninstall_review(&self, key: &str) -> Option<UninstallReview>;
    fn native_uninstall(&self, key: Option<&str>) -> bool;
    fn applications(&self) -> ApplicationInventory;
    fn application_size(&self, key: &str) -> Option<ApplicationSize>;
    fn processes(&self) -> ProcessInventory;
    fn resources(&self) -> ResourceSample;
}
