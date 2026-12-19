use explorer_application::{AppError, validate_request};
use explorer_contracts::{ApiError, FoundationRequest, SaveShellRequest, ShellState};
use explorer_infrastructure::storage::worker::StorageWorker;
use tauri::{Emitter, Manager, State, WebviewWindow};

#[tauri::command]
pub async fn shell_restore(
    window: WebviewWindow,
    storage: State<'_, StorageWorker>,
    request: FoundationRequest,
) -> Result<ShellState, ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    let primary = window.label() == "main";
    let reply = storage
        .submit(move |s| {
            let raw = s.database.read_session_bundle()?;
            let mut sessions = decode_sessions(raw.clone());
            if primary
                && !sessions.contains_key("main")
                && let Some((_, state)) = sessions.pop_first()
            {
                sessions.insert("main".into(), state);
                let json = serde_json::to_string(&sessions).expect("serializable sessions");
                s.database.write_session_bundle(json.clone())?;
                return Ok(Some(json));
            }
            Ok(raw)
        })
        .map_err(|_| super::api_error(AppError::Busy))?;
    let json = tauri::async_runtime::spawn_blocking(move || reply.recv())
        .await
        .map_err(|_| super::api_error(AppError::Internal))?
        .map_err(|_| super::api_error(AppError::Internal))?
        .map_err(|_| super::api_error(AppError::Internal))?;
    let sessions = decode_sessions(json);
    let mut state = sessions.get(window.label()).cloned().unwrap_or_default();
    let runtime = window.state::<super::RuntimeState>();
    if runtime.smoke && primary && runtime.profile.starts_with("perf-") {
        let root = runtime
            .smoke_scroll_directory
            .clone()
            .ok_or_else(|| super::api_error(AppError::InvalidRequest))?;
        state = ShellState {
            tabs: vec![root],
            ..Default::default()
        };
    }
    tracing::info!(
        event = "session.restored",
        tabs = state.tabs.len(),
        windows = sessions.len(),
        "Restored session checkpoint"
    );
    if window.label() == "main" {
        for label in sessions.keys().filter(|label| label.as_str() != "main") {
            if window.app_handle().get_webview_window(label).is_none() {
                let _ = build_window(window.app_handle(), label);
            }
        }
    }
    window
        .set_size(tauri::LogicalSize::new(state.width, state.height))
        .map_err(|_| super::api_error(AppError::Internal))?;
    // Coordinates are logical; restore only when the title bar intersects an attached monitor.
    if let (Some(x), Some(y)) = (state.x, state.y) {
        let visible = window
            .available_monitors()
            .unwrap_or_default()
            .iter()
            .any(|m| {
                let p = m.position().to_logical::<f64>(m.scale_factor());
                let s = m.size().to_logical::<f64>(m.scale_factor());
                f64::from(x) >= p.x
                    && f64::from(y) >= p.y
                    && f64::from(x) + 80.0 < p.x + s.width
                    && f64::from(y) + 40.0 < p.y + s.height
            });
        if visible {
            let _ = window.set_position(tauri::LogicalPosition::new(x, y));
        } else {
            let _ = window.center();
        }
    }
    if state.maximized {
        let _ = window.maximize();
    }
    let _ = window.show();
    Ok(state)
}
#[tauri::command]
pub async fn shell_save(
    window: WebviewWindow,
    storage: State<'_, StorageWorker>,
    request: SaveShellRequest,
) -> Result<(), ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    if !request.state.valid() {
        return Err(super::api_error(AppError::InvalidRequest));
    }
    let mut state = request.state;
    state.maximized = window.is_maximized().unwrap_or(false);
    if !state.maximized && !window.is_minimized().unwrap_or(false) {
        let scale = window.scale_factor().unwrap_or(1.0);
        if let Ok(size) = window.inner_size() {
            let size = size.to_logical::<u32>(scale);
            state.width = size.width;
            state.height = size.height;
        }
        if let Ok(pos) = window.outer_position() {
            let pos = pos.to_logical::<i32>(scale);
            state.x = Some(pos.x);
            state.y = Some(pos.y);
        }
    }
    let label = window.label().to_owned();
    let reply = storage
        .submit(move |s| {
            let mut sessions = decode_sessions(s.database.read_session_bundle()?);
            if state.maximized
                && let Some(previous) = sessions.get(&label)
            {
                state.width = previous.width;
                state.height = previous.height;
                state.x = previous.x;
                state.y = previous.y;
            }
            sessions.insert(label, state);
            let json = serde_json::to_string(&sessions).expect("serializable shell state");
            s.database.write_session_bundle(json)
        })
        .map_err(|_| super::api_error(AppError::Busy))?;
    tauri::async_runtime::spawn_blocking(move || reply.recv())
        .await
        .map_err(|_| super::api_error(AppError::Internal))?
        .map_err(|_| super::api_error(AppError::Internal))?
        .map_err(|_| super::api_error(AppError::Internal))
}
// All read/modify/write operations run on the single storage worker, preventing lost updates.
fn decode_sessions(json: Option<String>) -> std::collections::BTreeMap<String, ShellState> {
    let Some(json) = json else {
        return Default::default();
    };
    if let Ok(legacy) = serde_json::from_str::<ShellState>(&json) {
        return if legacy.valid() {
            [("main".into(), legacy)].into()
        } else {
            Default::default()
        };
    }
    serde_json::from_str::<std::collections::BTreeMap<String, serde_json::Value>>(&json)
        .unwrap_or_default()
        .into_iter()
        .filter_map(|(label, raw)| Some((label, serde_json::from_value::<ShellState>(raw).ok()?)))
        .filter(|(label, state)| {
            explorer_application::validate_request(label, 1, "restore").is_ok() && state.valid()
        })
        .take(16)
        .collect()
}
fn build_window(app: &tauri::AppHandle, label: &str) -> tauri::Result<WebviewWindow> {
    // Restored and secondary windows use the same native material and webview policy.
    let mut config = app
        .config()
        .app
        .windows
        .iter()
        .find(|window| window.label == "main")
        .cloned()
        .ok_or_else(|| std::io::Error::other("Missing main window configuration"))?;
    config.label = label.to_owned();
    config.visible = false;
    tauri::WebviewWindowBuilder::from_config(app, &config)?.build()
}
#[tauri::command]
pub async fn shell_open_window(
    window: WebviewWindow,
    storage: State<'_, StorageWorker>,
    request: SaveShellRequest,
) -> Result<(), ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    if !request.state.valid() || window.app_handle().webview_windows().len() >= 16 {
        return Err(super::api_error(AppError::InvalidRequest));
    }
    let label = format!("workspace-{}", request.request_id);
    if window.app_handle().get_webview_window(&label).is_some() {
        return Err(super::api_error(AppError::Forbidden));
    }
    let key = label.clone();
    let reply = storage
        .submit(move |s| {
            let mut sessions = decode_sessions(s.database.read_session_bundle()?);
            if sessions.contains_key(&key) {
                return Err(explorer_infrastructure::storage::StorageError::Conflict);
            }
            sessions.insert(key, request.state);
            s.database.write_session_bundle(
                serde_json::to_string(&sessions).expect("serializable sessions"),
            )
        })
        .map_err(|_| super::api_error(AppError::Busy))?;
    tauri::async_runtime::spawn_blocking(move || reply.recv())
        .await
        .map_err(|_| super::api_error(AppError::Internal))?
        .map_err(|_| super::api_error(AppError::Internal))?
        .map_err(|_| super::api_error(AppError::Internal))?;
    build_window(window.app_handle(), &label).map_err(|_| super::api_error(AppError::Internal))?;
    Ok(())
}
#[tauri::command]
pub async fn shell_close_window(
    window: WebviewWindow,
    storage: State<'_, StorageWorker>,
    request: FoundationRequest,
) -> Result<(), ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    // Closing the last window keeps its durable recovery checkpoint.
    if window.app_handle().webview_windows().len() == 1 {
        window
            .state::<super::RuntimeState>()
            .quitting
            .store(true, std::sync::atomic::Ordering::Release);
        window.app_handle().exit(0);
        return Ok(());
    }
    let label = window.label().to_owned();
    let reply = storage
        .submit(move |s| {
            let mut sessions = decode_sessions(s.database.read_session_bundle()?);
            sessions.remove(&label);
            s.database.write_session_bundle(
                serde_json::to_string(&sessions).expect("serializable sessions"),
            )
        })
        .map_err(|_| super::api_error(AppError::Busy))?;
    tauri::async_runtime::spawn_blocking(move || reply.recv())
        .await
        .map_err(|_| super::api_error(AppError::Internal))?
        .map_err(|_| super::api_error(AppError::Internal))?
        .map_err(|_| super::api_error(AppError::Internal))?;
    window
        .destroy()
        .map_err(|_| super::api_error(AppError::Internal))
}

#[derive(Default)]
pub struct QuitBarrier(std::sync::Mutex<std::collections::HashSet<String>>);
#[tauri::command]
pub fn shell_quit(window: WebviewWindow, request: FoundationRequest) -> Result<(), ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    let app = window.app_handle();
    *app.state::<QuitBarrier>()
        .0
        .lock()
        .map_err(|_| super::api_error(AppError::Internal))? =
        app.webview_windows().keys().cloned().collect();
    app.emit("shell-command", "checkpoint-quit")
        .map_err(|_| super::api_error(AppError::Internal))
}
#[tauri::command]
pub fn shell_quit_ready(window: WebviewWindow, request: FoundationRequest) -> Result<(), ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    let app = window.app_handle();
    let barrier = app.state::<QuitBarrier>();
    let mut pending = barrier
        .0
        .lock()
        .map_err(|_| super::api_error(AppError::Internal))?;
    if pending.remove(window.label()) && pending.is_empty() {
        window
            .state::<super::RuntimeState>()
            .quitting
            .store(true, std::sync::atomic::Ordering::Release);
        app.exit(0);
    }
    Ok(())
}
pub fn menu(app: &tauri::App) -> tauri::Result<()> {
    use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
    let item = |id, text| {
        let key = match id {
            "new-tab" => Some("CmdOrCtrl+T"),
            "close-tab" => Some("CmdOrCtrl+W"),
            "new-window" => Some("CmdOrCtrl+N"),
            "reopen-tab" => Some("CmdOrCtrl+Shift+T"),
            "search" => Some("CmdOrCtrl+F"),
            "sidebar" => Some("CmdOrCtrl+B"),
            "preview" => Some("CmdOrCtrl+Shift+P"),
            #[cfg(target_os = "macos")]
            "quit" => Some("Cmd+Q"),
            #[cfg(target_os = "macos")]
            "describe" => Some("Cmd+I"),
            #[cfg(target_os = "macos")]
            "open" => Some("Cmd+O"),
            _ => None,
        };
        MenuItem::with_id(app, id, text, true, key)
    };
    let menu = Menu::with_items(
        app,
        &[
            &Submenu::with_items(
                app,
                "File Explorer",
                true,
                &[
                    #[cfg(target_os = "macos")]
                    &PredefinedMenuItem::services(app, None)?,
                    #[cfg(target_os = "macos")]
                    &PredefinedMenuItem::hide(app, None)?,
                    #[cfg(target_os = "macos")]
                    &PredefinedMenuItem::hide_others(app, None)?,
                    #[cfg(target_os = "macos")]
                    &PredefinedMenuItem::show_all(app, None)?,
                    #[cfg(feature = "signed-updates")]
                    &item("check-updates", "Check for Updates…")?,
                    &item("quit", "Quit File Explorer")?,
                ],
            )?,
            &Submenu::with_items(
                app,
                "File",
                true,
                &[
                    &item("new-window", "New Window")?,
                    &item("new-tab", "New Tab")?,
                    &item("reopen-tab", "Reopen Closed Tab")?,
                    &PredefinedMenuItem::separator(app)?,
                    &item("open", "Open…")?,
                    &item("describe", "System Actions…")?,
                    &item(
                        "reveal",
                        if cfg!(windows) {
                            "Reveal in Explorer"
                        } else {
                            "Reveal in Finder"
                        },
                    )?,
                    #[cfg(target_os = "macos")]
                    &item("native-preview", "Quick Look")?,
                    &item("rename", "Rename…")?,
                    &item(
                        "trash",
                        if cfg!(windows) {
                            "Move to Recycle Bin…"
                        } else {
                            "Move to Trash…"
                        },
                    )?,
                    &PredefinedMenuItem::separator(app)?,
                    &item("close-tab", "Close Tab")?,
                ],
            )?,
            &Submenu::with_items(
                app,
                "Edit",
                true,
                &[
                    &PredefinedMenuItem::undo(app, None)?,
                    &PredefinedMenuItem::redo(app, None)?,
                    &PredefinedMenuItem::cut(app, None)?,
                    &PredefinedMenuItem::copy(app, None)?,
                    &PredefinedMenuItem::paste(app, None)?,
                    &PredefinedMenuItem::select_all(app, None)?,
                ],
            )?,
            &Submenu::with_items(
                app,
                "View",
                true,
                &[
                    &item("sidebar", "Toggle Sidebar")?,
                    &item("preview", "Toggle Preview")?,
                    &item("search", "Global Search")?,
                ],
            )?,
        ],
    )?;
    app.set_menu(menu)?;
    Ok(())
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SmokeFixture {
    search: bool,
    path: explorer_contracts::BrowsePath,
    scroll_directory: Option<String>,
}

#[tauri::command]
pub fn shell_probe(
    window: WebviewWindow,
    request: explorer_contracts::ShellProbeRequest,
) -> Result<SmokeFixture, ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    if !window.state::<super::RuntimeState>().smoke {
        return Err(super::api_error(AppError::Forbidden));
    }
    let windows = window.app_handle().webview_windows().len();
    let passed = windows >= 2
        && request.frames >= 120
        && request.max_frame_ms.is_finite()
        && request.max_frame_ms < 250.0
        && request.interactions >= 8
        && request.active_jobs > 0
        && request.restored;
    tracing::info!(
        event = "shell.probe",
        windows,
        frames = request.frames,
        max_frame_ms = request.max_frame_ms,
        interactions = request.interactions,
        active_jobs = request.active_jobs,
        restored = request.restored,
        passed,
        "Native shell responsiveness probe"
    );
    if passed {
        let state = window.state::<super::RuntimeState>();
        let path = state
            .smoke_thumbnail
            .get()
            .cloned()
            .ok_or_else(|| super::api_error(AppError::Internal))?;
        if state.smoke_scroll_directory.is_some() {
            let _ = window.set_focus();
        }
        Ok(SmokeFixture {
            search: std::env::var_os("EXPLORER_SEARCH_PROBE").is_some(),
            path,
            scroll_directory: state.smoke_scroll_directory.clone(),
        })
    } else {
        Err(super::api_error(AppError::Internal))
    }
}

#[tauri::command]
pub async fn shell_volumes(
    window: WebviewWindow,
    request: FoundationRequest,
) -> Result<explorer_contracts::ShellVolumes, ApiError> {
    use explorer_application::platform::VolumeProvider;
    use std::sync::atomic::{AtomicBool, Ordering};
    static BUSY: AtomicBool = AtomicBool::new(false);
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    if BUSY.swap(true, Ordering::AcqRel) {
        return Err(super::api_error(AppError::Busy));
    }
    crate::providers::bounded(
        std::time::Duration::from_secs(12),
        std::sync::Arc::default(),
        move || {
            struct Guard;
            impl Drop for Guard {
                fn drop(&mut self) {
                    BUSY.store(false, Ordering::Release);
                }
            }
            let _guard = Guard;
            use explorer_application::filesystem::FilesystemProvider;
            let snapshot = explorer_platform::NativePlatform::default()
                .volumes()
                .map_err(|_| super::api_error(AppError::Internal))?;
            let complete = snapshot.complete && snapshot.volumes.len() <= 256;
            let provider = explorer_platform::NativePlatform::default();
            let volumes: Vec<_> = snapshot
                .volumes
                .into_iter()
                .take(256)
                .map(|v| {
                    let space = provider.volume_space(&v.mount).ok();
                    let mount_identity = provider
                        .inspect(&v.mount)
                        .ok()
                        .filter(|m| {
                            m.kind == explorer_application::filesystem::FileKind::Directory
                                && m.resident()
                        })
                        .and_then(|m| m.object_id)
                        .map(crate::usage::root_identity);
                    explorer_contracts::VolumeView {
                        label: v
                            .label
                            .filter(|s| !s.is_empty())
                            .unwrap_or_else(|| {
                                explorer_application::filesystem::display_name(&v.mount)
                            })
                            .chars()
                            .take(256)
                            .collect(),
                        mount: super::browsing::encode(v.mount),
                        mount_identity,
                        kind: format!("{:?}", v.kind),
                        filesystem: space.as_ref().map(|s| s.filesystem.clone()),
                        total: space.as_ref().map(|s| s.total.to_string()),
                        used: space
                            .as_ref()
                            .map(|s| s.total.saturating_sub(s.free).to_string()),
                        available: space.as_ref().map(|s| s.available.to_string()),
                        capacity_error: space.is_none(),
                    }
                })
                .collect();
            Ok(explorer_contracts::ShellVolumes {
                managed: provider
                    .managed_roots()
                    .into_iter()
                    .map(|m| explorer_contracts::ManagedLocation {
                        label: m.label,
                        path: super::browsing::encode(m.path),
                    })
                    .collect(),
                labels: volumes.iter().map(|v| v.label.clone()).collect(),
                volumes,
                complete,
                unavailable_count: snapshot.unavailable_count,
            })
        },
    )
    .await
}

#[cfg(test)]
mod session_tests {
    use super::*;
    #[test]
    fn migrates_legacy_and_recovers_only_valid_windows() {
        let old = ShellState::default();
        let migrated = decode_sessions(Some(serde_json::to_string(&old).unwrap()));
        assert_eq!(migrated.len(), 1);
        let mut sessions = migrated;
        sessions.insert("workspace-test".into(), old.clone());
        sessions.insert("untrusted".into(), old);
        let recovered = decode_sessions(Some(serde_json::to_string(&sessions).unwrap()));
        assert_eq!(recovered.len(), 2);
        let mixed = serde_json::json!({"main":ShellState::default(),"workspace-broken":42});
        assert_eq!(decode_sessions(Some(mixed.to_string())).len(), 1);
        assert!(decode_sessions(Some("broken".into())).is_empty());
    }
}
