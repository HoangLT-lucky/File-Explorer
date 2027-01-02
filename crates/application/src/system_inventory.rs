//! Native inventory, resource sampling and user-directed uninstall handoff.
mod creative;
mod files;
pub use creative::CreativeProfile;
mod service;
pub use files::{MAX_PROCESS_FILES, ProcessFile, ProcessFileKey, ProcessFiles};
pub use service::{ActivityPermit, ActivityService, ActivityWork, MonitorQuery, Snapshot};

pub const MAX_APPLICATIONS: usize = 512;
pub const MAX_PROCESSES: usize = 2048;
pub const MAX_CORES: usize = 256;
pub const MAX_DISKS: usize = 64;
pub const MAX_INTERFACES: u32 = 4096;
pub const MAX_KEY_BYTES: usize = 8192;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ApplicationScope {
    Local,
    System,
    User,
}

/// Syntactic validation only. A native adapter must still resolve the identity.
pub struct ApplicationKey(String);

impl ApplicationKey {
    pub fn parse(value: String) -> Result<Self, crate::AppError> {
        if value.is_empty()
            || value.len() > MAX_KEY_BYTES
            || !value.bytes().all(|b| b.is_ascii_hexdigit())
        {
            return Err(crate::AppError::InvalidRequest);
        }
        Ok(Self(value))
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Debug, Clone)]
pub struct InstalledApplication {
    pub key: String,
    pub name: String,
    pub location: String,
    pub scope: ApplicationScope,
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
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum GpuIssue {
    Unsupported,
    NoAccelerator,
    MultipleAccelerators,
    CounterUnavailable,
}

#[derive(Debug, Default)]
pub struct ResourceSample {
    /// Busy time as a percentage of all host CPU time.
    pub cpu_percent: Option<f64>,
    pub cpu_user_percent: Option<f64>,
    pub cpu_system_percent: Option<f64>,
    pub gpu_percent: Option<f64>,
    pub gpu_issue: Option<GpuIssue>,
    pub core_percent: Option<Vec<Option<f64>>>,
    pub memory_total: Option<u64>,
    pub memory_available: Option<u64>,
    pub memory_active: Option<u64>,
    pub memory_wired: Option<u64>,
    pub memory_compressed: Option<u64>,
    pub memory_file_backed: Option<u64>,
    pub memory_purgeable: Option<u64>,
    pub memory_system_cache: Option<u64>,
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
    pub power_saver: Option<bool>,
    pub thermal_supported: Option<bool>,
    pub thermal_state: Option<ThermalState>,
}
#[derive(Debug)]
pub struct DiskDeviceRate {
    pub id: String,
    pub name: String,
    pub capacity_bytes: Option<u64>,
    pub aggregate: bool,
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
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ProcessStatus {
    Starting,
    Runnable,
    Sleeping,
    Stopped,
    Zombie,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ProcessOwner {
    CurrentUser,
    OtherUser,
    Privileged,
}

#[derive(Debug)]
pub struct ProcessSample {
    pub quit_key: Option<crate::process_safety::graceful::QuitKey>,
    pub file_key: Option<ProcessFileKey>,
    pub status: Option<ProcessStatus>,
    pub owner: Option<ProcessOwner>,
    pub parent_pid: Option<u32>,
    pub thread_count: Option<u32>,
    pub cpu_time_ms: Option<u64>,
    pub started_unix_ms: Option<u64>,
    pub monitor_only_reason: crate::process_safety::MonitorOnlyReason,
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
    Startup,
    Storage,
    Snapshots,
    Backup,
}
/// Sampling has no access to actions that launch external user interfaces.
pub trait MonitorProvider {
    fn applications(&self) -> ApplicationInventory;
    fn application_size(&self, key: &ApplicationKey) -> Option<ApplicationSize>;
    fn processes(&self) -> ProcessInventory;
    fn process_files(&self, _key: &ProcessFileKey) -> ProcessFiles {
        ProcessFiles::Unsupported
    }
    fn resources(&self) -> ResourceSample;
}

pub trait MaintenanceProvider {
    fn open_maintenance(&self, tool: MaintenanceTool) -> bool;
    fn uninstall_review(&self, key: &ApplicationKey) -> Option<UninstallReview>;
    fn native_uninstall(&self, key: Option<&ApplicationKey>) -> bool;
}
