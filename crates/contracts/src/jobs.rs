//! Task manager transport: decimal-string counters avoid JavaScript integer loss.
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub enum JobKind {
    DirectoryScan,
    Thumbnail,
    Preview,
    Metadata,
    Copy,
    Move,
    Delete,
    Hash,
    SearchIndex,
    DiskUsage,
    DuplicateDetection,
    ArchiveExtraction,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub enum JobPriority {
    Background,
    Normal,
    High,
    Interactive,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub enum JobState {
    Queued,
    Waiting,
    Running,
    Cancelling,
    PauseRequested,
    Paused,
    RetryWaiting,
    Succeeded,
    Failed,
    Cancelled,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub enum JobFailure {
    Cancelled,
    Transient,
    Permanent,
    WorkerPanicked,
    DependencyFailed,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct JobView {
    pub id: String,
    pub kind: JobKind,
    pub source_name: Option<String>,
    pub destination_name: Option<String>,
    pub priority: JobPriority,
    pub state: JobState,
    pub completed: String,
    pub total: Option<String>,
    pub attempt: u16,
    pub error: Option<JobFailure>,
    pub pause_supported: bool,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct TaskEvent {
    pub removed: bool,
    pub sequence: String,
    pub job: JobView,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct TaskManagerRequest {
    pub version: u8,
    pub request_id: String,
    pub after_sequence: String,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct TaskManagerStatus {
    pub version: u8,
    pub latest_sequence: String,
    pub resync_required: bool,
    pub jobs: Vec<JobView>,
    pub events: Vec<TaskEvent>,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct TaskControlRequest {
    pub version: u8,
    pub request_id: String,
    pub job_id: String,
    pub action: TaskAction,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub enum TaskAction {
    Cancel,
    Pause,
    Resume,
    Forget,
}
