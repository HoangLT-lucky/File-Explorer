use explorer_application::{AppError, validate_request};
use explorer_contracts::{ApiError, FoundationRequest, SaveShellRequest, ShellState};
use explorer_infrastructure::storage::worker::StorageWorker;
use tauri::{Manager, State, WebviewWindow};

#[tauri::command]
pub async fn shell_restore(
    window: WebviewWindow,
    storage: State<'_, StorageWorker>,
    request: FoundationRequest,
) -> Result<ShellState, ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    let reply = storage
        .submit(|s| s.database.read_workspace())
        .map_err(|_| super::api_error(AppError::Busy))?;
    let json = tauri::async_runtime::spawn_blocking(move || reply.recv())
        .await
        .map_err(|_| super::api_error(AppError::Internal))?
        .map_err(|_| super::api_error(AppError::Internal))?
        .map_err(|_| super::api_error(AppError::Internal))?;
    let state = json
        .and_then(|s| serde_json::from_str::<ShellState>(&s).ok())
        .filter(ShellState::valid)
        .unwrap_or_default();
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
    let reply = storage
        .submit(move |s| {
            if state.maximized
                && let Some(previous) = s
                    .database
                    .read_workspace()?
                    .and_then(|json| serde_json::from_str::<ShellState>(&json).ok())
                    .filter(ShellState::valid)
            {
                state.width = previous.width;
                state.height = previous.height;
                state.x = previous.x;
                state.y = previous.y;
            }
            let json = serde_json::to_string(&state).expect("serializable shell state");
            s.database.write_workspace(json)
        })
        .map_err(|_| super::api_error(AppError::Busy))?;
    tauri::async_runtime::spawn_blocking(move || reply.recv())
        .await
        .map_err(|_| super::api_error(AppError::Internal))?
        .map_err(|_| super::api_error(AppError::Internal))?
        .map_err(|_| super::api_error(AppError::Internal))
}
#[tauri::command]
pub fn shell_quit(window: WebviewWindow, request: FoundationRequest) -> Result<(), ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    window
        .state::<super::RuntimeState>()
        .quitting
        .store(true, std::sync::atomic::Ordering::Release);
    window.app_handle().exit(0);
    Ok(())
}
pub fn menu(app: &tauri::App) -> tauri::Result<()> {
    use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
    let item = |id, text| MenuItem::with_id(app, id, text, true, None::<&str>);
    let menu = Menu::with_items(
        app,
        &[
            &Submenu::with_items(
                app,
                "File Explorer",
                true,
                &[&item("quit", "Quit File Explorer")?],
            )?,
            &Submenu::with_items(
                app,
                "File",
                true,
                &[
                    &item("new-tab", "New Tab")?,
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

#[tauri::command]
pub fn shell_probe(
    window: WebviewWindow,
    request: explorer_contracts::ShellProbeRequest,
) -> Result<(), ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    if !window.state::<super::RuntimeState>().smoke {
        return Err(super::api_error(AppError::Forbidden));
    }
    let passed = request.frames >= 120
        && request.max_frame_ms.is_finite()
        && request.max_frame_ms < 250.0
        && request.interactions >= 8
        && request.active_jobs > 0
        && request.restored;
    tracing::info!(
        event = "shell.probe",
        frames = request.frames,
        max_frame_ms = request.max_frame_ms,
        interactions = request.interactions,
        active_jobs = request.active_jobs,
        restored = request.restored,
        passed,
        "Native shell responsiveness probe"
    );
    if passed {
        Ok(())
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
    tauri::async_runtime::spawn_blocking(move || {
        struct Guard;
        impl Drop for Guard {
            fn drop(&mut self) {
                BUSY.store(false, Ordering::Release);
            }
        }
        let _guard = Guard;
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
                explorer_contracts::VolumeView {
                    label: v
                        .label
                        .unwrap_or_else(|| "Unnamed volume".into())
                        .chars()
                        .take(256)
                        .collect(),
                    mount: super::browsing::encode(v.mount),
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
            labels: volumes.iter().map(|v| v.label.clone()).collect(),
            volumes,
            complete,
            unavailable_count: snapshot.unavailable_count,
        })
    })
    .await
    .map_err(|_| super::api_error(AppError::Internal))?
}
