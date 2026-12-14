use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

#[derive(Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ArchiveRequest {
    pub version: u8,
    pub request_id: String,
    pub snapshot: String,
    pub action: ArchiveAction,
}
#[derive(Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ArchiveLimits {
    pub entries: usize,
    pub depth: usize,
    pub member_mib: u32,
    pub total_mib: u32,
    pub ratio: u32,
    pub seconds: u32,
}
#[derive(Deserialize, Serialize, JsonSchema)]
pub enum ArchiveFormat {
    Zip,
    Tar,
    TarGz,
    Gzip,
    Seven,
}
#[derive(Deserialize, Serialize, JsonSchema)]
#[serde(tag = "type", rename_all = "camelCase", deny_unknown_fields)]
pub enum ArchiveAction {
    Open {
        index: usize,
        password: String,
        limits: ArchiveLimits,
    },
    List {
        scan: String,
        parent: String,
        offset: usize,
    },
    Preview {
        scan: String,
        path: String,
        password: String,
    },
    Extract {
        scan: String,
        all: bool,
        paths: Vec<String>,
        name: String,
        both: bool,
        password: String,
    },
    Create {
        indices: Vec<usize>,
        name: String,
        format: ArchiveFormat,
        level: u8,
        both: bool,
        password: String,
        limits: ArchiveLimits,
    },
}
#[derive(Serialize, JsonSchema, Default)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ArchivePage {
    pub scan: String,
    pub parent: String,
    pub count: usize,
    pub offset: usize,
    pub total: String,
    pub entries: Vec<ArchiveEntry>,
    pub excerpt: Option<String>,
    pub picture: Option<String>,
    pub output: Option<String>,
}
#[derive(Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ArchiveEntry {
    pub path: String,
    pub directory: bool,
    pub bytes: String,
}
