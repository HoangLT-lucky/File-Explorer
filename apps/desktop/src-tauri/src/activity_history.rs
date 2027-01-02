//! Observations only. Never persist a command, capability, native string or raw error.
use crate::{AppError, StorageWorker};
use explorer_contracts::{
    ActivityHistory, ApiError, AuditAction as Action, AuditConfirmation as Confirmation,
    AuditError as Error, AuditEvent, AuditPolicy as Policy, AuditResult as ResultCode,
    AuditTarget as Target, ForceQuitResult as Force, GracefulQuitResult as Quit, ProcessFiles,
    RestartResult as Restart, SystemInventoryView as View, TaskAction,
};
use explorer_infrastructure::storage::StorageError;
use std::{
    hash::{BuildHasher, RandomState},
    sync::{
        LazyLock,
        atomic::{AtomicBool, Ordering},
    },
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use tauri::{Manager, WebviewWindow};

static MISSED: AtomicBool = AtomicBool::new(false);

// A short session-local label for matching repeated reviews of the same lookup.
// Never used for identity checks, lookup or authorization.
pub fn reference(key: &str) -> u32 {
    static SESSION: LazyLock<RandomState> = LazyLock::new(RandomState::new);
    SESSION.hash_one(key) as u32
}

pub fn read(window: &WebviewWindow) -> Result<View, ApiError> {
    let unavailable = || crate::api_error(AppError::Internal);
    let (limit, events) = window
        .state::<StorageWorker>()
        .submit(|storage| {
            let events = storage
                .database
                .activity_history()?
                .into_iter()
                .map(|json| decode(&json))
                .collect::<Result<Vec<_>, _>>()?;
            Ok((storage.database.activity_retention()?, events))
        })
        .map_err(|_| crate::api_error(AppError::Busy))?
        .recv_timeout(Duration::from_secs(2))
        .map_err(|_| unavailable())?
        .map_err(|_| unavailable())?;
    Ok(View::ActivityHistory(ActivityHistory {
        limit,
        events,
        missed_writes: MISSED.load(Ordering::Acquire),
    }))
}

pub fn retention(
    window: &WebviewWindow,
    change: Option<explorer_contracts::RetentionChange>,
    cancelled: std::sync::Arc<AtomicBool>,
) -> Result<View, ApiError> {
    let unavailable = || crate::api_error(AppError::Internal);
    window
        .state::<StorageWorker>()
        .submit(move |storage| {
            if cancelled.load(Ordering::Acquire) {
                return Err(StorageError::Busy);
            }
            match change {
                None => storage
                    .database
                    .activity_retention()
                    .map(View::ActivityRetention),
                Some(change) => storage
                    .database
                    .set_activity_retention(change.expected, change.limit)
                    .map(View::SetActivityRetention),
            }
        })
        .map_err(|_| crate::api_error(AppError::Busy))?
        .recv()
        .map_err(|_| unavailable())?
        .map_err(|_| unavailable())
}

fn decode(json: &str) -> Result<AuditEvent, StorageError> {
    let event: AuditEvent = serde_json::from_str(json).map_err(|_| StorageError::Corrupt)?;
    if event.timestamp_ms > 8_640_000_000_000_000 {
        return Err(StorageError::Corrupt);
    }
    Ok(event)
}

fn missed() {
    if !MISSED.swap(true, Ordering::AcqRel) {
        tracing::warn!("System Activity history write missed");
    }
}

fn record(
    window: &WebviewWindow,
    start: Instant,
    action: Action,
    reference: Option<u32>,
    confirmation: Confirmation,
    (result, error): (ResultCode, Option<Error>),
) {
    let (target, policy) = match action {
        Action::Pause | Action::Resume | Action::Cancel | Action::Forget => {
            (Target::Task, Policy::TaskState)
        }
        Action::Quit => (Target::Application, Policy::VerifiedApplication),
        Action::ForceQuit => (Target::Application, Policy::FailedQuitAndIdle),
        Action::Restart => (Target::Application, Policy::VerifiedRelaunch),
        Action::Diagnostics => (Target::System, Policy::ReadOnly),
        Action::InspectFiles => (Target::Process, Policy::ReadOnly),
        Action::StartupSettings => (Target::System, Policy::NativeSettings),
    };
    let event = AuditEvent {
        timestamp_ms: SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis() as u64,
        target,
        reference,
        action,
        policy,
        confirmation,
        result,
        error,
        duration_ms: start.elapsed().as_millis().try_into().unwrap_or(u32::MAX),
    };
    // Never delay a control or change its outcome if storage is busy.
    if window
        .state::<StorageWorker>()
        .submit(move |storage| {
            let write = serde_json::to_string(&event)
                .map_err(|_| StorageError::Invalid)
                .and_then(|json| storage.database.record_activity(&json));
            if write.is_err() {
                missed();
            }
            write
        })
        .is_err()
    {
        missed();
    }
}

fn failure(error: AppError) -> (ResultCode, Option<Error>) {
    use ResultCode::*;
    let (result, error) = match error {
        AppError::InvalidRequest => (Blocked, Error::InvalidRequest),
        AppError::Forbidden => (Blocked, Error::Forbidden),
        AppError::Busy => (Failed, Error::Busy),
        AppError::Cancelled => (Cancelled, Error::Cancelled),
        AppError::Internal => (Failed, Error::Internal),
    };
    (result, Some(error))
}

pub fn task(
    window: &WebviewWindow,
    start: Instant,
    action: TaskAction,
    id: u64,
    result: Result<(), AppError>,
) {
    let action = match action {
        TaskAction::Pause => Action::Pause,
        TaskAction::Cancel => Action::Cancel,
        TaskAction::Forget => Action::Forget,
        TaskAction::Resume => Action::Resume,
    };
    record(
        window,
        start,
        action,
        id.try_into().ok(),
        Confirmation::NotRequired,
        result.map_or_else(failure, |()| (ResultCode::Accepted, None)),
    );
}

#[cfg(target_os = "macos")]
pub fn confirm(
    window: &WebviewWindow,
    prompt: Box<dyn FnOnce() -> bool + Send>,
    state: &mut Confirmation,
) -> bool {
    *state = match crate::native::on_ui(window, prompt) {
        Ok(true) => Confirmation::Confirmed,
        Ok(false) => Confirmation::NotConfirmed,
        Err(_) => Confirmation::Unavailable,
    };
    *state == Confirmation::Confirmed
}

pub fn inventory(
    window: &WebviewWindow,
    start: Instant,
    action: Action,
    reference: Option<u32>,
    confirmation: Confirmation,
    result: Result<&View, AppError>,
) {
    record(
        window,
        start,
        action,
        reference,
        confirmation,
        result.map_or_else(failure, outcome),
    );
}

fn outcome(view: &View) -> (ResultCode, Option<Error>) {
    use ResultCode::*;
    match view {
        View::RequestGracefulQuit(Quit::Exited) | View::ReviewForceQuit(Force::Exited) => {
            (Exited, None)
        }
        View::RequestRestart(Restart::Restarted) => (Restarted, None),
        View::RequestGracefulQuit(Quit::Cancelled)
        | View::ReviewForceQuit(Force::Cancelled)
        | View::RequestRestart(Restart::Cancelled) => (Cancelled, None),
        View::RequestGracefulQuit(Quit::Blocked)
        | View::ReviewForceQuit(Force::Blocked)
        | View::RequestRestart(Restart::Blocked) => (Blocked, Some(Error::Policy)),
        View::RequestGracefulQuit(Quit::Changed)
        | View::ReviewForceQuit(Force::Changed)
        | View::RequestRestart(Restart::Changed)
        | View::ProcessFiles(ProcessFiles::Stale) => (Blocked, Some(Error::Changed)),
        View::RequestGracefulQuit(Quit::Expired)
        | View::ReviewForceQuit(Force::Expired)
        | View::RequestRestart(Restart::Expired) => (Blocked, Some(Error::Expired)),
        View::RequestGracefulQuit(Quit::Refused)
        | View::ReviewForceQuit(Force::Refused)
        | View::RequestRestart(Restart::Refused) => (Failed, Some(Error::Refused)),
        View::RequestGracefulQuit(Quit::StillRunning | Quit::ReviewAvailable { .. })
        | View::ReviewForceQuit(Force::StillRunning)
        | View::RequestRestart(Restart::StillRunning) => (Failed, Some(Error::StillRunning)),
        View::RequestGracefulQuit(Quit::Unverified)
        | View::ReviewForceQuit(Force::Unverified)
        | View::RequestRestart(Restart::ExitUnverified) => {
            (Unverified, Some(Error::ExitUnverified))
        }
        View::ReviewForceQuit(Force::Activity) => (Blocked, Some(Error::Activity)),
        View::RequestRestart(Restart::ReopenBlocked) => (Blocked, Some(Error::ReopenBlocked)),
        View::RequestRestart(Restart::ReopenFailed) => (Failed, Some(Error::ReopenFailed)),
        View::RequestRestart(Restart::LaunchUnverified) => {
            (Unverified, Some(Error::LaunchUnverified))
        }
        View::RequestGracefulQuit(Quit::Unsupported)
        | View::ReviewForceQuit(Force::Unsupported)
        | View::RequestRestart(Restart::Unsupported)
        | View::ProcessFiles(ProcessFiles::Unsupported) => (Unsupported, Some(Error::Unsupported)),
        View::OpenStartupSettings(true) => (Opened, None),
        View::ProcessFiles(ProcessFiles::Denied) => (Blocked, Some(Error::Forbidden)),
        View::ProcessFiles(ProcessFiles::Ready { complete, .. }) => {
            (if *complete { Captured } else { Partial }, None)
        }
        View::Diagnostics(data) => (
            if data.inventory.supported && data.inventory.complete {
                Captured
            } else {
                Partial
            },
            None,
        ),
        _ => (Failed, Some(Error::Unavailable)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn audit_keeps_outcomes_without_authority_or_native_text() {
        let key = "ab".repeat(24);
        let view = View::RequestGracefulQuit(Quit::ReviewAvailable {
            force_key: key.clone(),
        });
        assert_eq!(
            outcome(&view),
            (ResultCode::Failed, Some(Error::StillRunning))
        );
        assert_eq!(reference(&key), reference(&key));
        assert_eq!(
            outcome(&View::RequestRestart(Restart::LaunchUnverified)),
            (ResultCode::Unverified, Some(Error::LaunchUnverified))
        );
        assert_eq!(
            outcome(&View::ReviewForceQuit(Force::Activity)),
            (ResultCode::Blocked, Some(Error::Activity))
        );
        let mut event = serde_json::json!({"timestampMs":1,"durationMs":2,"target":"application","reference":reference(&key),"action":"quit","policy":"verifiedApplication","confirmation":"confirmed","result":"failed","error":"stillRunning"});
        assert!(decode(&event.to_string()).is_ok());
        for (field, value) in [
            ("forceKey", serde_json::json!(key)),
            ("target", serde_json::json!("=private")),
            ("timestampMs", serde_json::json!(u64::MAX)),
            ("error", serde_json::json!("/private/example")),
        ] {
            let original = event[field].clone();
            event[field] = value;
            assert!(decode(&event.to_string()).is_err());
            event.as_object_mut().unwrap().remove(field);
            if !original.is_null() {
                event[field] = original;
            }
        }
    }
}
