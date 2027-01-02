//! Desktop boundary for monitor snapshots and fixed, user-directed native UI.
mod view;
use crate::activity_history as audit;
use explorer_contracts::{AuditAction, AuditConfirmation};

use explorer_application::{
    AppError,
    platform::ShellProvider,
    process_safety::{
        force::{ForceKey, Outcome},
        graceful::{QuitKey, ResultState},
    },
    system_inventory::{
        ActivityService, ActivityWork, ApplicationKey, MaintenanceProvider, MaintenanceTool,
        MonitorQuery, ProcessFileKey,
    },
    validate_request,
};
use explorer_contracts::{ApiError, InventoryAction, SystemInventoryRequest, SystemInventoryView};
use std::sync::{
    Arc, LazyLock,
    atomic::{AtomicBool, Ordering},
};
use tauri::WebviewWindow;

static SERVICE: LazyLock<ActivityService> = LazyLock::new(ActivityService::default);

// Dropping an IPC future does not stop its blocking worker. Invalidate any
// pending prompt while leaving admission with the worker until it returns.
struct CancelOnDrop(Arc<AtomicBool>);
impl Drop for CancelOnDrop {
    fn drop(&mut self) {
        self.0.store(true, Ordering::Release);
    }
}

async fn run<T: Send + 'static>(
    kind: ActivityWork,
    work: impl FnOnce(Arc<AtomicBool>) -> Result<T, ApiError> + Send + 'static,
) -> Result<T, ApiError> {
    let permit = SERVICE.reserve(kind).map_err(super::api_error)?;
    let cancelled = Arc::new(AtomicBool::new(false));
    let _cancel_on_drop = CancelOnDrop(cancelled.clone());
    let deadline = std::time::Instant::now() + permit.timeout();
    crate::providers::bounded(permit.timeout(), cancelled.clone(), move || {
        let _permit = permit;
        // A worker queued behind other blocking work may start after its caller timed out.
        if cancelled.load(Ordering::Acquire) || std::time::Instant::now() >= deadline {
            return Err(super::api_error(AppError::Cancelled));
        }
        work(cancelled)
    })
    .await
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ApplicationIconRequest {
    version: u8,
    request_id: String,
    app_key: String,
}

fn bundle_key(key: String) -> Result<ApplicationKey, AppError> {
    if key.len() < 66 || !key.len().is_multiple_of(2) {
        return Err(AppError::InvalidRequest);
    }
    ApplicationKey::parse(key)
}

#[tauri::command]
pub async fn application_icon(
    window: WebviewWindow,
    request: ApplicationIconRequest,
) -> Result<tauri::ipc::Response, ApiError> {
    use explorer_platform::{desktop, system_inventory::application_bundle_target};
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    let key = bundle_key(request.app_key).map_err(super::api_error)?;
    run(ActivityWork::Icon, move |_| {
        let denied = || super::api_error(AppError::Forbidden);
        let target = application_bundle_target(&key).ok_or_else(denied)?;
        let png = crate::native::on_ui(&window, move || desktop::icon_png(&target))?
            .map_err(crate::providers::failure)?;
        if png.len() > 512 * 1024
            || !png.starts_with(b"\x89PNG\r\n\x1a\n")
            || application_bundle_target(&key).is_none()
        {
            return Err(denied());
        }
        Ok(tauri::ipc::Response::new(png))
    })
    .await
}

enum Operation {
    History,
    Retention(Option<explorer_contracts::RetentionChange>),
    Startup,
    Read(MonitorQuery),
    Review(ApplicationKey),
    RequestGracefulQuit(QuitKey),
    RequestRestart(QuitKey),
    ReviewForceQuit(QuitKey, ForceKey),
    RevealApplication(ApplicationKey),
    NativeUninstall(Option<ApplicationKey>),
    Maintenance(MaintenanceTool),
}

fn operation(action: &InventoryAction, key: Option<String>) -> Result<Operation, AppError> {
    use InventoryAction as A;
    Ok(match (action, key) {
        (A::ActivityRetention, None) => Operation::Retention(None),
        (A::ActivityHistory, None) => Operation::History,
        (A::Diagnostics, None) => Operation::Read(MonitorQuery::Diagnostics),
        (A::Startup, None) => Operation::Startup,
        (A::OpenStartupSettings, None) => Operation::Maintenance(MaintenanceTool::Startup),
        (A::Applications, None) => Operation::Read(MonitorQuery::Applications),
        (A::Resources, None) => Operation::Read(MonitorQuery::Resources),
        (A::Processes, None) => Operation::Read(MonitorQuery::Processes),
        (A::ApplicationSize, Some(value)) => {
            Operation::Read(MonitorQuery::ApplicationSize(ApplicationKey::parse(value)?))
        }
        (A::RevealApplication, Some(value)) => Operation::RevealApplication(bundle_key(value)?),
        (A::UninstallReview, Some(value)) => Operation::Review(ApplicationKey::parse(value)?),
        (A::NativeUninstall, Some(value)) => {
            Operation::NativeUninstall(Some(ApplicationKey::parse(value)?))
        }
        #[cfg(target_os = "windows")]
        (A::NativeUninstall, None) => Operation::NativeUninstall(None),
        (A::OpenStorageSettings, None) => Operation::Maintenance(MaintenanceTool::Storage),
        (A::OpenSnapshotTools, None) => Operation::Maintenance(MaintenanceTool::Snapshots),
        (A::OpenBackupSettings, None) => Operation::Maintenance(MaintenanceTool::Backup),
        _ => return Err(AppError::InvalidRequest),
    })
}

fn resolve(request: SystemInventoryRequest) -> Result<(Operation, ActivityWork), AppError> {
    if let Some(change) = request.retention {
        if !matches!(request.action, InventoryAction::SetActivityRetention)
            || request.app_key.is_some()
            || request.file_key.is_some()
            || request.quit_key.is_some()
            || request.force_key.is_some()
            || !matches!(change.expected, 100 | 250 | 500)
            || !matches!(change.limit, 100 | 250 | 500)
        {
            return Err(AppError::InvalidRequest);
        }
        return Ok((Operation::Retention(Some(change)), ActivityWork::Inventory));
    }
    match (
        request.action,
        request.app_key,
        request.file_key,
        request.quit_key,
        request.force_key,
    ) {
        (InventoryAction::ReviewForceQuit, None, None, Some(key), Some(token)) => Ok((
            Operation::ReviewForceQuit(QuitKey::parse(key)?, ForceKey::parse(token)?),
            ActivityWork::QuitReview,
        )),
        (InventoryAction::RequestRestart, None, None, Some(key), None) => Ok((
            Operation::RequestRestart(QuitKey::parse(key)?),
            ActivityWork::QuitReview,
        )),
        (InventoryAction::RequestGracefulQuit, None, None, Some(key), None) => Ok((
            Operation::RequestGracefulQuit(QuitKey::parse(key)?),
            ActivityWork::QuitReview,
        )),
        (InventoryAction::ProcessFiles, None, Some(key), None, None) => Ok((
            Operation::Read(MonitorQuery::ProcessFiles(ProcessFileKey::parse(key)?)),
            ActivityWork::Inspection,
        )),
        (action, app, None, None, None) => Ok((operation(&action, app)?, ActivityWork::Inventory)),
        _ => Err(AppError::InvalidRequest),
    }
}

#[tauri::command]
pub async fn system_inventory(
    window: WebviewWindow,
    request: SystemInventoryRequest,
) -> Result<SystemInventoryView, ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    let (op, kind) = resolve(request).map_err(super::api_error)?;
    run(kind, move |cancelled| {
        let provider = explorer_platform::NativePlatform::default();
        let start = std::time::Instant::now();
        let (action, reference) = match &op {
            Operation::RequestGracefulQuit(key) => (
                Some(AuditAction::Quit),
                Some(audit::reference(key.as_str())),
            ),
            Operation::RequestRestart(key) => (
                Some(AuditAction::Restart),
                Some(audit::reference(key.as_str())),
            ),
            Operation::ReviewForceQuit(key, _) => (
                Some(AuditAction::ForceQuit),
                Some(audit::reference(key.as_str())),
            ),
            Operation::Read(MonitorQuery::ProcessFiles(key)) => (
                Some(AuditAction::InspectFiles),
                Some(audit::reference(key.as_str())),
            ),
            Operation::Read(MonitorQuery::Diagnostics) => (Some(AuditAction::Diagnostics), None),
            Operation::Maintenance(MaintenanceTool::Startup) => {
                (Some(AuditAction::StartupSettings), None)
            }
            _ => (None, None),
        };
        let mut confirmation = if matches!(kind, ActivityWork::QuitReview) {
            AuditConfirmation::NotReached
        } else {
            AuditConfirmation::NotRequired
        };
        let view = match op {
            Operation::History => return audit::read(&window),
            Operation::Retention(change) => return audit::retention(&window, change, cancelled),
            Operation::Startup => {
                let data = explorer_platform::startup::inventory();
                SystemInventoryView::Startup(explorer_contracts::StartupInventory {
                    supported: data.supported,
                    complete: data.complete,
                    entries: data
                        .entries
                        .into_iter()
                        .map(|e| explorer_contracts::StartupEntry {
                            name: e.name,
                            scope: e.scope.into(),
                        })
                        .collect(),
                })
            }
            Operation::RequestRestart(key) => {
                let result = restart(&window, key, cancelled, &mut confirmation);
                tracing::info!(
                    event = "process.restart",
                    ?result,
                    elapsed_ms = start.elapsed().as_millis() as u64,
                    "Restart review finished"
                );
                SystemInventoryView::RequestRestart(result)
            }
            Operation::RequestGracefulQuit(key) => {
                let (result, lookup) = quit(&window, key, cancelled, &mut confirmation);
                tracing::info!(
                    event = "process.graceful_quit",
                    ?result,
                    elapsed_ms = start.elapsed().as_millis() as u64,
                    "Normal quit review finished"
                );
                SystemInventoryView::RequestGracefulQuit(match (result, lookup) {
                    (ResultState::StillRunning, Some(force_key)) => {
                        explorer_contracts::GracefulQuitResult::ReviewAvailable { force_key }
                    }
                    (state, _) => quit_view(state),
                })
            }
            Operation::ReviewForceQuit(key, token) => {
                let result = review_force(&window, key, token, cancelled, &mut confirmation);
                tracing::info!(
                    event = "process.force_quit_review",
                    ?result,
                    elapsed_ms = start.elapsed().as_millis() as u64,
                    "Force quit review finished"
                );
                SystemInventoryView::ReviewForceQuit(force_view(result))
            }
            Operation::Read(query) => {
                view::from_snapshot(query.sample(&provider).map_err(|error| {
                    if let Some(action) = action {
                        audit::inventory(
                            &window,
                            start,
                            action,
                            reference,
                            confirmation,
                            Err(error),
                        );
                    }
                    super::api_error(error)
                })?)
            }
            Operation::RevealApplication(key) => {
                let target = explorer_platform::system_inventory::application_bundle_target(&key)
                    .ok_or_else(|| super::api_error(AppError::Forbidden))?;
                provider
                    .reveal_file(&target)
                    .map_err(crate::providers::failure)?;
                SystemInventoryView::RevealApplication(true)
            }
            Operation::Review(key) => {
                let review = provider
                    .uninstall_review(&key)
                    .ok_or_else(|| super::api_error(AppError::InvalidRequest))?;
                SystemInventoryView::UninstallReview(explorer_contracts::UninstallReview {
                    support_folders: review.support_folders,
                    complete: review.complete,
                })
            }
            Operation::NativeUninstall(key) => {
                SystemInventoryView::NativeUninstall(provider.native_uninstall(key.as_ref()))
            }
            Operation::Maintenance(tool) => {
                let opened = provider.open_maintenance(tool);
                match tool {
                    MaintenanceTool::Startup => SystemInventoryView::OpenStartupSettings(opened),
                    MaintenanceTool::Storage => SystemInventoryView::OpenStorageSettings(opened),
                    MaintenanceTool::Snapshots => SystemInventoryView::OpenSnapshotTools(opened),
                    MaintenanceTool::Backup => SystemInventoryView::OpenBackupSettings(opened),
                }
            }
        };
        if let Some(action) = action {
            audit::inventory(&window, start, action, reference, confirmation, Ok(&view));
        }
        Ok(view)
    })
    .await
}

fn restart(
    window: &WebviewWindow,
    key: QuitKey,
    cancelled: Arc<AtomicBool>,
    confirmation: &mut AuditConfirmation,
) -> explorer_contracts::RestartResult {
    use explorer_application::process_safety::restart::Outcome as O;
    use explorer_contracts::RestartResult as R;
    #[cfg(target_os = "macos")]
    let outcome = explorer_platform::system_inventory::request_restart(key, cancelled, |prompt| {
        audit::confirm(window, prompt, confirmation)
    });
    #[cfg(not(target_os = "macos"))]
    let outcome = {
        let _ = (window, key, cancelled, confirmation);
        O::Unsupported
    };
    match outcome {
        O::Blocked => R::Blocked,
        O::Cancelled => R::Cancelled,
        O::Changed => R::Changed,
        O::Expired => R::Expired,
        O::Refused => R::Refused,
        O::StillRunning => R::StillRunning,
        O::ExitUnverified => R::ExitUnverified,
        O::ReopenBlocked => R::ReopenBlocked,
        O::ReopenFailed => R::ReopenFailed,
        O::LaunchUnverified => R::LaunchUnverified,
        O::Restarted => R::Restarted,
        O::Unsupported => R::Unsupported,
    }
}

fn quit(
    window: &WebviewWindow,
    key: QuitKey,
    cancelled: Arc<AtomicBool>,
    confirmation: &mut AuditConfirmation,
) -> (ResultState, Option<String>) {
    #[cfg(target_os = "macos")]
    {
        explorer_platform::system_inventory::request_graceful_quit(
            window.label().to_owned(),
            key,
            cancelled,
            |prompt| audit::confirm(window, prompt, confirmation),
        )
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (window, key, cancelled, confirmation);
        (ResultState::Unsupported, None)
    }
}

fn review_force(
    window: &WebviewWindow,
    key: QuitKey,
    token: ForceKey,
    cancelled: Arc<AtomicBool>,
    confirmation: &mut AuditConfirmation,
) -> Outcome {
    #[cfg(target_os = "macos")]
    {
        explorer_platform::system_inventory::review_force_quit(
            window.label(),
            key,
            token,
            cancelled,
            |prompt| audit::confirm(window, prompt, confirmation),
        )
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (window, key, token, cancelled, confirmation);
        Outcome::Unsupported
    }
}

fn force_view(result: Outcome) -> explorer_contracts::ForceQuitResult {
    use explorer_contracts::ForceQuitResult as R;
    match result {
        Outcome::Blocked => R::Blocked,
        Outcome::Changed => R::Changed,
        Outcome::Activity => R::Activity,
        Outcome::Expired => R::Expired,
        Outcome::Cancelled => R::Cancelled,
        Outcome::Exited => R::Exited,
        Outcome::Refused => R::Refused,
        Outcome::StillRunning => R::StillRunning,
        Outcome::Unverified => R::Unverified,
        Outcome::Unsupported => R::Unsupported,
    }
}

fn quit_view(result: ResultState) -> explorer_contracts::GracefulQuitResult {
    use explorer_contracts::GracefulQuitResult as R;
    match result {
        ResultState::Blocked => R::Blocked,
        ResultState::Changed => R::Changed,
        ResultState::Expired => R::Expired,
        ResultState::Cancelled => R::Cancelled,
        ResultState::Exited => R::Exited,
        ResultState::Refused => R::Refused,
        ResultState::StillRunning => R::StillRunning,
        ResultState::Unverified => R::Unverified,
        ResultState::Unsupported => R::Unsupported,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn dropped_review_cancels_worker_and_recovers_only_after_return() {
        use std::{
            sync::mpsc,
            task::{Context, Waker},
            time::{Duration, Instant},
        };
        let limit = Duration::from_secs(5);
        let (started, ready) = mpsc::channel();
        let (release, wait) = mpsc::channel();
        let (result, observed) = mpsc::channel();
        tauri::async_runtime::block_on(async {
            let mut pending = Box::pin(run(ActivityWork::QuitReview, move |cancelled| {
                started.send(()).unwrap();
                wait.recv_timeout(limit).unwrap();
                result.send(cancelled.load(Ordering::Acquire)).unwrap();
                Ok(())
            }));
            assert!(
                pending
                    .as_mut()
                    .poll(&mut Context::from_waker(Waker::noop()))
                    .is_pending()
            );
            ready.recv_timeout(limit).unwrap();
            drop(pending);
            assert!(matches!(
                SERVICE.reserve(ActivityWork::QuitReview),
                Err(AppError::Busy)
            ));
            assert!(SERVICE.reserve(ActivityWork::Inventory).is_ok());
            release.send(()).unwrap();
            assert!(observed.recv_timeout(limit).unwrap());
        });
        let until = Instant::now() + limit;
        while SERVICE.reserve(ActivityWork::QuitReview).is_err() {
            assert!(Instant::now() < until, "worker leaked review admission");
            std::thread::yield_now();
        }
        let fresh = tauri::async_runtime::block_on(run(ActivityWork::QuitReview, |cancelled| {
            Ok(cancelled.load(Ordering::Acquire))
        }))
        .unwrap();
        assert!(!fresh);
    }

    #[test]
    fn process_reviews_reject_bulk_targets_and_mixed_lookup_fields() {
        use serde_json::json;
        let fields = [
            ("quitKey", json!("ab".repeat(24))),
            ("forceKey", json!("cd".repeat(32))),
            ("fileKey", json!("ef".repeat(24))),
            ("appKey", json!("ac".repeat(33))),
            ("retention", json!({"expected":500,"limit":100})),
        ];
        for (action, allowed) in [
            ("requestGracefulQuit", 1),
            ("requestRestart", 1),
            ("reviewForceQuit", 3),
        ] {
            for mask in 0..(1 << fields.len()) {
                let mut request = json!({"version":1,"requestId":"test","action":action});
                for (i, (name, value)) in fields.iter().enumerate() {
                    if mask & (1 << i) != 0 {
                        request[*name] = value.clone();
                    }
                }
                let accepts = |value| {
                    serde_json::from_value::<SystemInventoryRequest>(value)
                        .is_ok_and(|r| matches!(resolve(r), Ok((_, ActivityWork::QuitReview))))
                };
                assert_eq!(
                    accepts(request.clone()),
                    mask == allowed,
                    "{action} mask {mask}"
                );
                if mask == allowed {
                    for name in ["targets", "pids", "actions", "quitKey", "forceKey"] {
                        let mut bulk = request.clone();
                        bulk[name] = json!(["ab".repeat(24), "cd".repeat(24)]);
                        assert!(!accepts(bulk), "{action} {name}");
                    }
                }
            }
        }
    }

    #[test]
    fn timed_out_worker_keeps_its_slot_until_return() {
        use std::{sync::mpsc, time::Duration};
        static SERVICE: LazyLock<ActivityService> = LazyLock::new(ActivityService::default);
        let permit = SERVICE.reserve(ActivityWork::Inventory).unwrap();
        let (release, blocked) = mpsc::channel();
        let (finished, done) = mpsc::channel();
        let result = tauri::async_runtime::block_on(crate::providers::bounded(
            Duration::from_millis(30),
            Arc::default(),
            move || {
                let _ = blocked.recv_timeout(Duration::from_secs(5));
                drop(permit);
                let _ = finished.send(());
                Ok(())
            },
        ));
        assert!(matches!(
            result.unwrap_err().code,
            explorer_contracts::ErrorCode::TimedOut
        ));
        assert!(matches!(
            SERVICE.reserve(ActivityWork::Inventory),
            Err(AppError::Busy)
        ));
        assert!(SERVICE.reserve(ActivityWork::Icon).is_ok());
        release.send(()).unwrap();
        done.recv_timeout(Duration::from_secs(5)).unwrap();
        assert!(SERVICE.reserve(ActivityWork::Inventory).is_ok());
    }

    #[test]
    fn force_review_rejects_direct_dispatch_and_forged_evidence() {
        let accepts = |value| {
            serde_json::from_value::<SystemInventoryRequest>(value)
                .is_ok_and(|r| resolve(r).is_ok())
        };
        let mut value = serde_json::json!({"version":1,"requestId":"test","action":"reviewForceQuit","quitKey":"ab".repeat(24)});
        assert!(!accepts(value.clone()));
        for bad in [
            "",
            "123",
            &"ab".repeat(24),
            &"zz".repeat(32),
            &"ab".repeat(33),
        ] {
            value["forceKey"] = serde_json::json!(bad);
            assert!(!accepts(value.clone()));
        }
        value["forceKey"] = serde_json::json!("ac".repeat(32));
        assert!(accepts(value.clone()));
        for field in [
            "appKey",
            "fileKey",
            "path",
            "pid",
            "confirmed",
            "force",
            "idle",
            "writes",
            "owner",
            "window",
            "elapsed",
            "acknowledged",
            "authorization",
            "instanceId",
        ] {
            value[field] = serde_json::json!("aa".repeat(16));
            assert!(!accepts(value.clone()));
            value.as_object_mut().unwrap().remove(field);
        }
        for action in [
            "processes",
            "forceQuit",
            "quit",
            "kill",
            "requestGracefulQuit",
            "restart",
        ] {
            value["action"] = serde_json::json!(action);
            assert!(!accepts(value.clone()));
        }
        value["action"] = serde_json::json!("reviewForceQuit");
        value.as_object_mut().unwrap().remove("quitKey");
        assert!(!accepts(value));
    }

    #[test]
    fn restart_requires_one_review_key_and_rejects_launch_parameters() {
        let accepts = |value| {
            serde_json::from_value::<SystemInventoryRequest>(value).is_ok_and(|r| {
                matches!(
                    resolve(r),
                    Ok((Operation::RequestRestart(_), ActivityWork::QuitReview))
                )
            })
        };
        let mut value =
            serde_json::json!({"version":1, "requestId":"test","action":"requestRestart"});
        assert!(!accepts(value.clone()));
        for bad in ["", "1", "/Applications/Editor.app", &"ab".repeat(32)] {
            value["quitKey"] = serde_json::json!(bad);
            assert!(!accepts(value.clone()));
        }
        value["quitKey"] = serde_json::json!("ab".repeat(24));
        assert!(accepts(value.clone()));
        for field in [
            "forceKey",
            "fileKey",
            "appKey",
            "pid",
            "path",
            "bundle",
            "launch",
            "arguments",
            "environment",
            "authorized",
            "confirmed",
            "force",
            "signature",
            "exit",
        ] {
            value[field] = serde_json::json!("ab".repeat(32));
            assert!(!accepts(value.clone()));
            value.as_object_mut().unwrap().remove(field);
        }
    }

    #[test]
    fn graceful_review_rejects_forged_approval_and_mixed_targets() {
        let accepts = |value| {
            serde_json::from_value::<SystemInventoryRequest>(value)
                .is_ok_and(|r| resolve(r).is_ok())
        };
        let mut value =
            serde_json::json!({"version":1,"requestId":"test","action":"requestGracefulQuit"});
        assert!(!accepts(value.clone()));
        for bad in [
            "",
            "123",
            "/Applications/Fake.app",
            &"ac".repeat(16),
            &"zz".repeat(24),
            &"ac".repeat(25),
        ] {
            value["quitKey"] = serde_json::json!(bad);
            assert!(!accepts(value.clone()));
        }
        value["quitKey"] = serde_json::json!("ac".repeat(24));
        assert!(accepts(value.clone()));
        for field in [
            "appKey",
            "fileKey",
            "path",
            "pid",
            "instanceId",
            "confirmed",
            "authorization",
            "owner",
            "force",
            "signal",
            "timeout",
        ] {
            value[field] = serde_json::json!("ab".repeat(16));
            assert!(!accepts(value.clone()));
            value.as_object_mut().unwrap().remove(field);
        }
        for action in [
            "processFiles",
            "processes",
            "resources",
            "quit",
            "forceQuit",
            "kill",
            "restart",
            "nativeUninstall",
        ] {
            value["action"] = serde_json::json!(action);
            assert!(!accepts(value.clone()));
        }
        let service = ActivityService::default();
        let _permit = service.reserve(ActivityWork::QuitReview).unwrap();
        assert!(service.reserve(ActivityWork::QuitReview).is_err());
        assert!(service.reserve(ActivityWork::Inventory).is_ok());
    }

    #[test]
    fn targeted_reads_cannot_become_handoffs() {
        assert!(matches!(
            operation(&InventoryAction::ApplicationSize, Some("abcd".into())),
            Ok(Operation::Read(MonitorQuery::ApplicationSize(_)))
        ));
        for action in [
            InventoryAction::ApplicationSize,
            InventoryAction::UninstallReview,
        ] {
            assert!(operation(&action, None).is_err());
            assert!(operation(&action, Some("/tmp/path".into())).is_err());
        }
        assert_eq!(
            operation(&InventoryAction::NativeUninstall, None).is_ok(),
            cfg!(target_os = "windows")
        );
    }

    #[test]
    fn icon_requests_only_accept_a_bounded_inventory_key() {
        let key = "ab".repeat(40);
        assert!(bundle_key(key.clone()).is_ok());
        for bad in [
            "",
            "/Applications/Example.app",
            "abc",
            &"aa".repeat(4097),
            &"z".repeat(80),
            &"a".repeat(69),
        ] {
            assert!(bundle_key(bad.into()).is_err());
        }
        let mut payload = serde_json::json!({"version":1, "requestId":"test", "appKey":key});
        assert!(serde_json::from_value::<ApplicationIconRequest>(payload.clone()).is_ok());
        for property in ["path", "action", "pid"] {
            payload[property] = serde_json::json!("unexpected");
            assert!(serde_json::from_value::<ApplicationIconRequest>(payload.clone()).is_err());
            payload.as_object_mut().unwrap().remove(property);
        }
    }
    #[test]
    fn reveal_requires_only_a_current_inventory_bundle_key() {
        let accepts = |value| {
            serde_json::from_value::<SystemInventoryRequest>(value).is_ok_and(|request| {
                matches!(
                    resolve(request),
                    Ok((Operation::RevealApplication(_), ActivityWork::Inventory))
                )
            })
        };
        let mut request =
            serde_json::json!({"version":1,"requestId":"test","action":"revealApplication"});
        assert!(!accepts(request.clone()));
        for bad in [
            "123",
            "abcd",
            "/Applications/Example.app",
            &"zz".repeat(40),
            &"aa".repeat(4097),
        ] {
            request["appKey"] = serde_json::json!(bad);
            assert!(!accepts(request.clone()));
        }
        let unknown = "ab".repeat(40);
        request["appKey"] = serde_json::json!(unknown);
        assert!(accepts(request.clone()));
        assert!(
            explorer_platform::system_inventory::application_bundle_target(
                &bundle_key(unknown).unwrap()
            )
            .is_none()
        );
        for property in ["pid", "path", "instanceId", "fileKey", "authorization"] {
            request[property] = serde_json::json!("ac".repeat(16));
            assert!(!accepts(request.clone()));
            request.as_object_mut().unwrap().remove(property);
        }
    }

    #[test]
    fn file_inspection_only_accepts_an_isolated_opaque_key() {
        let accepts = |value| {
            serde_json::from_value::<SystemInventoryRequest>(value)
                .is_ok_and(|request| resolve(request).is_ok())
        };
        let mut request = serde_json::json!({"version":1,"requestId":"test","action":"processFiles","fileKey":"ac".repeat(16)});
        assert!(accepts(request.clone()));
        for property in [
            "appKey",
            "pid",
            "instanceId",
            "path",
            "owner",
            "authorization",
            "descriptor",
        ] {
            request[property] = serde_json::json!("abcd");
            assert!(!accepts(request.clone()));
            request.as_object_mut().unwrap().remove(property);
        }
        for action in [
            "resources",
            "processes",
            "nativeUninstall",
            "openBackupSettings",
            "quit",
        ] {
            request["action"] = serde_json::json!(action);
            assert!(!accepts(request.clone()));
        }
        request["action"] = serde_json::json!("processFiles");
        for bad in [
            "",
            "1:23:0",
            "/tmp/file",
            &"ab".repeat(17),
            &"zz".repeat(16),
        ] {
            request["fileKey"] = serde_json::json!(bad);
            assert!(!accepts(request.clone()));
        }
        request.as_object_mut().unwrap().remove("fileKey");
        assert!(!accepts(request));
    }

    #[test]
    fn activity_settings_never_accept_safety_overrides_or_targets() {
        let accepts = |value| {
            serde_json::from_value::<SystemInventoryRequest>(value)
                .is_ok_and(|r| resolve(r).is_ok())
        };
        let mut request =
            serde_json::json!({"version":1,"requestId":"test","action":"setActivityRetention"});
        assert!(!accepts(request.clone()));
        request["retention"] = serde_json::json!({"expected":500,"limit":100});
        assert!(accepts(request.clone()));
        for field in [
            "quitKey",
            "appKey",
            "forceKey",
            "fileKey",
            "skipConfirmation",
            "allowProtected",
            "policy",
            "pid",
        ] {
            let mut value = request.clone();
            value[field] = serde_json::json!("ab".repeat(24));
            assert!(!accepts(value));
        }
        for field in ["confirmed", "allowForceQuit", "safety", "limit", "expected"] {
            let mut value = request.clone();
            value["retention"][field] = serde_json::json!(0);
            assert!(!accepts(value));
        }
        for action in [
            "activityRetention",
            "activityHistory",
            "resources",
            "requestGracefulQuit",
            "reviewForceQuit",
        ] {
            request["action"] = serde_json::json!(action);
            assert!(!accepts(request.clone()));
        }
    }

    #[test]
    fn activity_reads_reject_targets_and_process_controls() {
        for action in [
            InventoryAction::ActivityRetention,
            InventoryAction::ActivityHistory,
            InventoryAction::Diagnostics,
            InventoryAction::Startup,
            InventoryAction::OpenStartupSettings,
            InventoryAction::Resources,
            InventoryAction::Applications,
            InventoryAction::Processes,
        ] {
            let mut request = SystemInventoryRequest {
                version: 1,
                request_id: "fixture".into(),
                action,
                retention: None,
                app_key: None,
                file_key: None,
                force_key: None,
                quit_key: None,
            };
            assert!(operation(&request.action, request.app_key.clone()).is_ok());
            request.app_key = Some("1234".into());
            assert!(operation(&request.action, request.app_key.clone()).is_err());
        }
        for action in ["quit", "forceQuit", "restart", "killProcess"] {
            let payload = serde_json::json!({
                "version": 1, "requestId": "fixture", "action": action, "appKey": null
            });
            assert!(serde_json::from_value::<SystemInventoryRequest>(payload).is_err());
        }
        let valid = serde_json::json!({
            "version": 1, "requestId": "fixture", "action": "processes"
        });
        assert!(serde_json::from_value::<SystemInventoryRequest>(valid.clone()).is_ok());
        for (field, value) in [
            ("pid", serde_json::json!(1234)),
            ("pids", serde_json::json!([1234, 5678])),
            ("instanceId", serde_json::json!("1234:1:0")),
            ("owner", serde_json::json!("current")),
            ("monitorOnlyReason", serde_json::Value::Null),
            ("creativeProfile", serde_json::json!("photoshop")),
            ("writeBytesPerSecond", serde_json::json!("0")),
            (
                "authorization",
                serde_json::json!({"action":"forceQuit","confirmed":true}),
            ),
            (
                "policy",
                serde_json::json!({"protected":false,"writes":"idle"}),
            ),
        ] {
            let mut targeted = valid.clone();
            targeted[field] = value;
            assert!(
                serde_json::from_value::<SystemInventoryRequest>(targeted).is_err(),
                "{field}"
            );
        }
    }

    #[test]
    fn maintenance_accepts_only_fixed_actions_without_targets() {
        for action in [
            InventoryAction::OpenStorageSettings,
            InventoryAction::OpenSnapshotTools,
            InventoryAction::OpenBackupSettings,
        ] {
            let mut request = SystemInventoryRequest {
                version: 1,
                request_id: "fixture".into(),
                action,
                retention: None,
                app_key: None,
                file_key: None,
                force_key: None,
                quit_key: None,
            };
            assert!(operation(&request.action, request.app_key.clone()).is_ok());
            for key in ["", "abcd", "/System", "ms-settings:recovery"] {
                request.app_key = Some(key.into());
                assert!(operation(&request.action, request.app_key.clone()).is_err());
            }
        }
        for action in [
            "deleteSnapshot",
            "openRecovery",
            "disableHibernation",
            "runCommand",
        ] {
            assert!(serde_json::from_value::<SystemInventoryRequest>(serde_json::json!({"version":1,"requestId":"test","action":action,"appKey":null})).is_err());
        }
    }
}
