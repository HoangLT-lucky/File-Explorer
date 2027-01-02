use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SystemInventoryRequest {
    pub version: u8,
    pub request_id: String,
    pub action: InventoryAction,
    pub retention: Option<RetentionChange>,
    pub app_key: Option<String>,
    pub force_key: Option<String>,
    pub quit_key: Option<String>,
    pub file_key: Option<String>,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub enum InventoryAction {
    ActivityRetention,
    SetActivityRetention,
    ActivityHistory,
    Diagnostics,
    Startup,
    OpenStartupSettings,
    Applications,
    Resources,
    Processes,
    ProcessFiles,
    RequestGracefulQuit,
    RequestRestart,
    ReviewForceQuit,
    ApplicationSize,
    UninstallReview,
    RevealApplication,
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
#[serde(rename_all = "camelCase")]
pub enum GpuIssue {
    Unsupported,
    NoAccelerator,
    MultipleAccelerators,
    CounterUnavailable,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ResourceSample {
    /// Busy time as a percentage of all host CPU time.
    pub cpu_percent: Option<f64>,
    pub cpu_user_percent: Option<f64>,
    pub cpu_system_percent: Option<f64>,
    pub gpu_percent: Option<f64>,
    pub gpu_issue: Option<GpuIssue>,
    pub core_percent: Option<Vec<Option<f64>>>,
    pub memory_total: Option<String>,
    pub memory_available: Option<String>,
    pub memory_active: Option<String>,
    pub memory_wired: Option<String>,
    pub memory_compressed: Option<String>,
    pub memory_file_backed: Option<String>,
    pub memory_purgeable: Option<String>,
    pub memory_system_cache: Option<String>,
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
    pub power_saver: Option<bool>,
    pub thermal_supported: Option<bool>,
    pub thermal_state: Option<ThermalState>,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct DiskDeviceRate {
    pub id: String,
    pub name: String,
    pub capacity_bytes: Option<String>,
    #[serde(default)]
    pub aggregate: bool,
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
    ActivityRetention(u16),
    SetActivityRetention(u16),
    ActivityHistory(ActivityHistory),
    Diagnostics(Box<DiagnosticSnapshot>),
    Startup(StartupInventory),
    OpenStartupSettings(bool),
    Applications(ApplicationInventory),
    Resources(Box<ResourceSample>),
    Processes(ProcessInventory),
    ProcessFiles(ProcessFiles),
    RequestGracefulQuit(GracefulQuitResult),
    RequestRestart(RestartResult),
    ReviewForceQuit(ForceQuitResult),
    ApplicationSize(ApplicationSize),
    UninstallReview(UninstallReview),
    RevealApplication(bool),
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
#[serde(rename_all = "camelCase")]
pub enum ProcessStatus {
    Starting,
    Runnable,
    Sleeping,
    Stopped,
    Zombie,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub enum ProcessOwner {
    CurrentUser,
    OtherUser,
    Privileged,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub enum CreativeProfile {
    Lightroom,
    Photoshop,
    Luminar,
    CaptureOne,
    Premiere,
    Resolve,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ProcessSample {
    /// Local inference from a matched bundle. Never authority for process actions.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub creative_profile: Option<CreativeProfile>,
    pub quit_key: Option<String>,
    pub file_key: Option<String>,
    pub status: Option<ProcessStatus>,
    pub owner: Option<ProcessOwner>,
    pub parent_pid: Option<u32>,
    pub thread_count: Option<u32>,
    pub cpu_time_ms: Option<String>,
    pub started_unix_ms: Option<String>,
    pub monitor_only_reason: MonitorOnlyReason,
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

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub enum MonitorOnlyReason {
    System,
    Critical,
    SecurityService,
    FileExplorer,
    OtherUser,
    OwnerUnknown,
    IdentityUnknown,
    ProtectionUnknown,
    ControlsDisabled,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", tag = "status", deny_unknown_fields)]
pub enum ProcessFiles {
    Ready {
        complete: bool,
        files: Vec<ProcessFile>,
    },
    Denied,
    Stale,
    Unavailable,
    Unsupported,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ProcessFile {
    pub descriptor: u32,
    pub name: String,
    pub logical_bytes: Option<String>,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub enum GracefulQuitResult {
    ReviewAvailable {
        #[serde(rename = "forceKey")]
        force_key: String,
    },
    Blocked,
    Cancelled,
    Expired,
    Changed,
    Refused,
    Exited,
    StillRunning,
    Unverified,
    Unsupported,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub enum ForceQuitResult {
    Blocked,
    Cancelled,
    Expired,
    Changed,
    Activity,
    Refused,
    Exited,
    StillRunning,
    Unverified,
    Unsupported,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub enum RestartResult {
    Blocked,
    Cancelled,
    Changed,
    Expired,
    Refused,
    StillRunning,
    ExitUnverified,
    ReopenBlocked,
    ReopenFailed,
    LaunchUnverified,
    Restarted,
    Unsupported,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct StartupInventory {
    pub supported: bool,
    pub complete: bool,
    pub entries: Vec<StartupEntry>,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct StartupEntry {
    pub name: String,
    pub scope: String,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct DiagnosticSnapshot {
    pub host: ResourceSample,
    pub inventory: ProcessInventory,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub enum AuditAction {
    Pause,
    Resume,
    Cancel,
    Forget,
    Quit,
    ForceQuit,
    Restart,
    Diagnostics,
    InspectFiles,
    StartupSettings,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub enum AuditTarget {
    Task,
    Application,
    Process,
    System,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub enum AuditPolicy {
    TaskState,
    VerifiedApplication,
    FailedQuitAndIdle,
    VerifiedRelaunch,
    ReadOnly,
    NativeSettings,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub enum AuditConfirmation {
    NotRequired,
    NotReached,
    Confirmed,
    NotConfirmed,
    Unavailable,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub enum AuditResult {
    Accepted,
    Exited,
    Restarted,
    Captured,
    Partial,
    Opened,
    Cancelled,
    Blocked,
    Failed,
    Unverified,
    Unsupported,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub enum AuditError {
    InvalidRequest,
    Forbidden,
    Busy,
    Cancelled,
    Internal,
    Policy,
    Changed,
    Expired,
    Refused,
    StillRunning,
    Activity,
    ExitUnverified,
    ReopenBlocked,
    ReopenFailed,
    LaunchUnverified,
    Unsupported,
    Unavailable,
}

/// Only categorical data and bounded numeric references may leave the history store.
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct AuditEvent {
    pub timestamp_ms: u64,
    pub target: AuditTarget,
    pub reference: Option<u32>,
    pub action: AuditAction,
    pub policy: AuditPolicy,
    pub confirmation: AuditConfirmation,
    pub result: AuditResult,
    pub duration_ms: u32,
    pub error: Option<AuditError>,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ActivityHistory {
    pub limit: u16,
    pub events: Vec<AuditEvent>,
    pub missed_writes: bool,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct RetentionChange {
    pub expected: u16,
    pub limit: u16,
}
