//! Versioned transport types. No domain or application dependencies.
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct FoundationRequest {
    pub version: u8,
    pub request_id: String,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct FoundationStatus {
    pub version: u8,
    pub request_id: String,
    pub app_version: String,
    pub profile: String,
    pub queue_capacity: u16,
    pub worker_count: u8,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "PascalCase")]
pub enum ErrorCode {
    InvalidRequest,
    Forbidden,
    Busy,
    Cancelled,
    Internal,
    StorageUnavailable,
    TimedOut,
    ReadOnly,
    AuthenticationRequired,
    Unsupported,
    Syncing,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ApiError {
    pub code: ErrorCode,
    pub message: String,
    pub retryable: bool,
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_unknown_fields_and_wrong_types() {
        assert!(
            serde_json::from_str::<FoundationRequest>(
                r#"{"version":1,"requestId":"a","path":"/private"}"#
            )
            .is_err()
        );
        assert!(
            serde_json::from_str::<FoundationRequest>(r#"{"version":"1","requestId":"a"}"#)
                .is_err()
        );
        assert!(
            serde_json::from_str::<FoundationRequest>(r#"{"version":1,"requestId":"a"}"#).is_ok()
        );
    }
}

pub mod shell;
pub use shell::*;
pub mod jobs;
pub use jobs::*;

pub mod browsing;
pub use browsing::*;
mod preview;
pub use preview::*;
mod search;
pub use search::*;
mod duplicates;
pub use duplicates::*;
mod cleanup;
pub use cleanup::*;
mod archive;
pub use archive::*;

mod system_inventory;
pub use system_inventory::*;
