//! Application policy and admission primitives; no Tauri or infrastructure imports.
pub mod process_safety;
pub mod scheduler;
use explorer_domain::ResourceLimits;
use std::fmt;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AppError {
    InvalidRequest,
    Forbidden,
    Busy,
    Cancelled,
    Internal,
}
impl fmt::Display for AppError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(match self {
            Self::InvalidRequest => "The request is invalid or unsupported.",
            Self::Forbidden => "This window is not authorized.",
            Self::Busy => "The work queue is full. Try again shortly.",
            Self::Cancelled => "The task was cancelled.",
            Self::Internal => "The operation could not be completed.",
        })
    }
}
impl std::error::Error for AppError {}

pub fn validate_request(window: &str, version: u8, request_id: &str) -> Result<(), AppError> {
    if window != "main"
        && !window.strip_prefix("workspace-").is_some_and(|id| {
            !id.is_empty()
                && id.len() <= 64
                && id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-')
        })
    {
        return Err(AppError::Forbidden);
    }
    if version != 1
        || request_id.is_empty()
        || request_id.len() > 64
        || !request_id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-')
    {
        return Err(AppError::InvalidRequest);
    }
    Ok(())
}

pub struct FoundationService {
    limits: ResourceLimits,
}
impl FoundationService {
    pub const fn new(limits: ResourceLimits) -> Self {
        Self { limits }
    }
    pub const fn limits(&self) -> ResourceLimits {
        self.limits
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_wrong_window_versions_and_untrusted_ids() {
        assert_eq!(
            validate_request("other", 1, "abc"),
            Err(AppError::Forbidden)
        );
        for (version, id) in [(2, "abc"), (1, ""), (1, "private/path")] {
            assert_eq!(
                validate_request("main", version, id),
                Err(AppError::InvalidRequest)
            );
        }
        assert!(validate_request("main", 1, "request-1").is_ok());
    }
}

pub mod platform;

pub mod filesystem;

pub mod jobs;

pub mod archives;
pub mod cleanup;
pub mod disk_usage;
pub mod duplicates;
pub mod operations;
pub mod preview;
pub mod search;

pub mod cleanup_safety;
pub mod system_inventory;
