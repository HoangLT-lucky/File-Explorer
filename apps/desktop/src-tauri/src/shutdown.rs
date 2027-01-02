//! Only the host can commit a quit. A UI review is distinct from the
//! all-window checkpoint, and neither one stops admission by itself.
use crate::{RuntimeState, api_error, browsing::BrowseState, operations::Operations};
use explorer_application::{AppError, jobs::JobManager, validate_request};
use explorer_contracts::{ApiError, FoundationRequest};
use std::{
    collections::HashSet,
    sync::{Arc, Mutex, atomic::Ordering},
    time::Duration,
};
use tauri::{AppHandle, Emitter, Manager, WebviewWindow};

#[derive(serde::Serialize, Debug, PartialEq)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Reply {
    Review { token: String },
    WindowBusy,
    Busy,
    Idle,
    Closing,
    Checkpoint { attempt: String },
}

#[derive(Default)]
pub struct QuitBarrier(Mutex<Gate>);

#[derive(Default)]
struct Gate {
    serial: u64,
    review: Option<(String, String)>,
    pending: Option<Checkpoint>,
    changing_windows: bool,
    retiring: Option<String>,
    committed: bool,
}
struct Checkpoint {
    id: String,
    windows: HashSet<String>,
    remaining: HashSet<String>,
    cancel: bool,
}

#[derive(Debug, PartialEq)]
enum Decision {
    Pending,
    Abort,
    Commit { cancel: bool },
}

impl Gate {
    fn available(&self) -> bool {
        !self.changing_windows
            && self.retiring.is_none()
            && !self.committed
            && self.pending.is_none()
    }

    fn begin(
        &mut self,
        owner: &str,
        windows: HashSet<String>,
        busy: bool,
        token: Option<String>,
    ) -> Result<Reply, AppError> {
        if !self.available() || !windows.contains(owner) {
            return Err(AppError::Busy);
        }
        let cancel = token.is_some();
        if let Some(token) = token {
            self.dismiss(owner, &token)?;
        }
        self.serial += 1;
        let id = self.serial.to_string();
        if busy && !cancel {
            self.review = Some((owner.to_owned(), id.clone()));
            return Ok(Reply::Review { token: id });
        }
        self.review = None;
        self.pending = Some(Checkpoint {
            id: id.clone(),
            remaining: windows.clone(),
            windows,
            cancel,
        });
        Ok(Reply::Checkpoint { attempt: id })
    }

    fn dismiss(&mut self, owner: &str, token: &str) -> Result<(), AppError> {
        if !self
            .review
            .as_ref()
            .is_some_and(|(label, id)| label == owner && id == token)
        {
            return Err(AppError::Forbidden);
        }
        self.review = None;
        Ok(())
    }

    fn abort(&mut self, id: &str) -> bool {
        self.pending.take_if(|p| p.id == id).is_some()
    }

    fn acknowledge(
        &mut self,
        owner: &str,
        id: &str,
        saved: bool,
        windows: &HashSet<String>,
        stop_idle: impl FnOnce() -> bool,
    ) -> Result<Decision, AppError> {
        let p = self.pending.as_mut().ok_or(AppError::Forbidden)?;
        if p.id != id || !p.remaining.remove(owner) {
            return Err(AppError::Forbidden);
        }
        if !saved || &p.windows != windows {
            self.pending = None;
            return Ok(Decision::Abort);
        }
        if !p.remaining.is_empty() {
            return Ok(Decision::Pending);
        }
        let cancel = p.cancel;
        self.pending = None;
        if !cancel && !stop_idle() {
            return Ok(Decision::Abort);
        }
        self.committed = true;
        Ok(Decision::Commit { cancel })
    }
}

// Reserve window topology across asynchronous session writes. No lock is held
// during disk I/O, webview creation, destruction or event emission.
pub struct WindowChange<'a>(&'a QuitBarrier);
impl Drop for WindowChange<'_> {
    fn drop(&mut self) {
        if let Ok(mut gate) = self.0.0.lock() {
            gate.changing_windows = false;
        }
    }
}
impl QuitBarrier {
    // Tauri may return from destroy before the Destroyed event arrives.
    pub fn retiring(&self, label: &str) -> Result<(), ApiError> {
        self.0
            .lock()
            .map_err(|_| api_error(AppError::Internal))?
            .retiring = Some(label.to_owned());
        Ok(())
    }
    pub fn destroyed(&self, label: &str) {
        if let Ok(mut gate) = self.0.lock() {
            gate.retiring.take_if(|owner| owner == label);
        }
    }
    pub fn change(&self) -> Result<WindowChange<'_>, ApiError> {
        let mut gate = self.0.lock().map_err(|_| api_error(AppError::Internal))?;
        if !gate.available() {
            return Err(api_error(AppError::Busy));
        }
        gate.changing_windows = true;
        gate.review = None;
        Ok(WindowChange(self))
    }
}

pub fn busy(app: &AppHandle) -> bool {
    app.state::<Arc<Operations>>().busy()
        || app.state::<Arc<BrowseState>>().2.busy()
        || app.state::<Arc<JobManager>>().has_outstanding()
}

fn abort(app: &AppHandle, id: &str) {
    if app
        .state::<QuitBarrier>()
        .0
        .lock()
        .is_ok_and(|mut gate| gate.abort(id))
    {
        let _ = app.emit("shell-command", format!("quit-aborted:{id}"));
    }
}

pub fn begin(window: &WebviewWindow, token: Option<String>) -> Result<Reply, ApiError> {
    let app = window.app_handle();
    let barrier = app.state::<QuitBarrier>();
    let reply = {
        let mut gate = barrier
            .0
            .lock()
            .map_err(|_| api_error(AppError::Internal))?;
        gate.begin(
            window.label(),
            app.webview_windows().into_keys().collect(),
            busy(app),
            token,
        )
        .map_err(api_error)?
    };
    let Reply::Checkpoint { attempt } = &reply else {
        return Ok(reply);
    };
    let id = attempt.clone();
    if app
        .emit("shell-command", format!("checkpoint-quit:{id}"))
        .is_err()
    {
        abort(app, &id);
        return Err(api_error(AppError::Internal));
    }
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_secs(15)).await;
        abort(&app, &id);
    });
    Ok(reply)
}

#[tauri::command]
pub fn shell_quit(
    window: WebviewWindow,
    request: FoundationRequest,
    cancel_token: Option<String>,
    dismiss_token: Option<String>,
    check_only: Option<bool>,
) -> Result<Reply, ApiError> {
    validate_request(window.label(), request.version, &request.request_id).map_err(api_error)?;
    if let Some(token) = dismiss_token {
        window
            .state::<QuitBarrier>()
            .0
            .lock()
            .map_err(|_| api_error(AppError::Internal))?
            .dismiss(window.label(), &token)
            .map_err(api_error)?;
        return Ok(Reply::Idle);
    }
    if check_only == Some(true) {
        return Ok(if busy(window.app_handle()) {
            Reply::Busy
        } else {
            Reply::Idle
        });
    }
    begin(&window, cancel_token)
}

#[tauri::command]
pub fn shell_quit_ready(
    window: WebviewWindow,
    request: FoundationRequest,
    attempt: String,
    saved: bool,
) -> Result<(), ApiError> {
    validate_request(window.label(), request.version, &request.request_id).map_err(api_error)?;
    let app = window.app_handle();
    let browse = app.state::<Arc<BrowseState>>().inner().clone();
    let jobs = app.state::<Arc<JobManager>>().inner().clone();
    let ops = app.state::<Arc<Operations>>().inner().clone();
    let windows = app.webview_windows().into_keys().collect();
    let decision = app
        .state::<QuitBarrier>()
        .0
        .lock()
        .map_err(|_| api_error(AppError::Internal))?
        .acknowledge(window.label(), &attempt, saved, &windows, || {
            browse
                .2
                .try_stop_idle(|| !ops.busy() && jobs.try_stop_idle())
        })
        .map_err(api_error)?;
    match decision {
        Decision::Pending => (),
        Decision::Abort => {
            let _ = app.emit("shell-command", format!("quit-aborted:{attempt}"));
        }
        Decision::Commit { cancel } => {
            let app = app.clone();
            browse.2.stop();
            tauri::async_runtime::spawn_blocking(move || {
                if cancel {
                    ops.cancel_all();
                    browse.cancel_owner(None);
                }
                jobs.shutdown();
                browse.2.wait();
                tracing::info!(
                    event = "shutdown.drained",
                    cancel,
                    windows = windows.len(),
                    "Saved all windows and drained workers"
                );
                app.state::<RuntimeState>()
                    .quitting
                    .store(true, Ordering::Release);
                app.exit(0);
            });
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn windows() -> HashSet<String> {
        HashSet::from(["main".into(), "workspace-2".into()])
    }

    fn review(gate: &mut Gate) -> String {
        let Reply::Review { token } = gate.begin("main", windows(), true, None).unwrap() else {
            panic!("missing review")
        };
        assert!(gate.pending.is_none());
        token
    }

    #[test]
    fn continue_and_foreign_windows_cannot_authorize_cancellation() {
        let mut gate = Gate::default();
        let token = review(&mut gate);
        assert!(
            gate.begin("workspace-2", windows(), true, Some(token.clone()))
                .is_err()
        );
        gate.dismiss("main", &token).unwrap();
        assert!(gate.begin("main", windows(), true, Some(token)).is_err());
        assert!(gate.available());
    }

    #[test]
    fn cancellation_requires_every_window_to_save_once_and_consumes_review() {
        let mut gate = Gate::default();
        let token = review(&mut gate);
        gate.begin("main", windows(), true, Some(token.clone()))
            .unwrap();
        let id = gate.pending.as_ref().unwrap().id.clone();
        assert!(gate.begin("main", windows(), false, None).is_err());
        let ack = |gate: &mut Gate, owner| {
            gate.acknowledge(owner, &id, true, &windows(), || {
                panic!("cancel has separate drain")
            })
        };
        assert_eq!(ack(&mut gate, "main"), Ok(Decision::Pending));
        assert!(ack(&mut gate, "main").is_err());
        assert!(ack(&mut gate, "other").is_err());
        assert_eq!(
            ack(&mut gate, "workspace-2"),
            Ok(Decision::Commit { cancel: true })
        );
        assert!(!gate.available());
        assert!(!gate.abort(&id));
        assert!(gate.dismiss("main", &token).is_err());
    }

    #[test]
    fn failed_save_or_changed_membership_aborts_without_cancelling() {
        for saved in [true, false] {
            let mut gate = Gate::default();
            let token = review(&mut gate);
            gate.begin("main", windows(), true, Some(token.clone()))
                .unwrap();
            let id = gate.pending.as_ref().unwrap().id.clone();
            let mut live = windows();
            if saved {
                live.remove("workspace-2");
            }
            assert_eq!(
                gate.acknowledge("main", &id, saved, &live, || panic!()),
                Ok(Decision::Abort)
            );
            assert!(gate.available());
            assert!(gate.begin("main", windows(), true, Some(token)).is_err());
        }
    }

    #[test]
    fn timeout_and_late_ack_do_not_affect_retry_and_new_work_blocks_idle_exit() {
        let mut gate = Gate::default();
        gate.begin("main", windows(), false, None).unwrap();
        assert!(gate.abort("1"));
        for (id, idle) in [("2", false), ("3", true)] {
            gate.begin("main", windows(), false, None).unwrap();
            assert!(!gate.abort("1"));
            assert!(
                gate.acknowledge("main", "1", true, &windows(), || panic!())
                    .is_err()
            );
            assert_eq!(
                gate.acknowledge("main", id, true, &windows(), || panic!()),
                Ok(Decision::Pending)
            );
            let result = gate
                .acknowledge("workspace-2", id, true, &windows(), || idle)
                .unwrap();
            assert_eq!(
                result,
                if idle {
                    Decision::Commit { cancel: false }
                } else {
                    Decision::Abort
                }
            );
            assert_eq!(gate.committed, idle);
        }
    }

    #[test]
    fn simultaneous_window_changes_are_serialized() {
        let barrier = QuitBarrier::default();
        let change = barrier.change().unwrap();
        assert!(barrier.change().is_err());
        assert!(
            barrier
                .0
                .lock()
                .unwrap()
                .begin("main", windows(), false, None)
                .is_err()
        );
        barrier.retiring("workspace-2").unwrap();
        drop(change);
        barrier.destroyed("other");
        assert!(barrier.change().is_err());
        barrier.destroyed("workspace-2");
        assert!(barrier.change().is_ok());
    }
}
