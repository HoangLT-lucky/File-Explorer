#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod browsing;
mod jobs;
mod monitoring;
mod operations;
mod shell;
mod usage;
use explorer_application::platform::DesktopProvider;
use explorer_application::{AppError, FoundationService, validate_request};
use explorer_contracts::{ApiError, ErrorCode, FoundationRequest, FoundationStatus};
use explorer_infrastructure::{config::AppConfig, logging};
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{Emitter, Manager, State, WebviewWindow};

struct RuntimeState {
    quitting: AtomicBool,
    service: FoundationService,
    profile: String,
    smoke: bool,
    ready: AtomicBool,
    storage_ready: AtomicBool,
}
fn api_error(error: AppError) -> ApiError {
    let code = match error {
        AppError::InvalidRequest => ErrorCode::InvalidRequest,
        AppError::Forbidden => ErrorCode::Forbidden,
        AppError::Busy => ErrorCode::Busy,
        AppError::Cancelled => ErrorCode::Cancelled,
        AppError::Internal => ErrorCode::Internal,
    };
    ApiError {
        code,
        message: error.to_string(),
        retryable: error == AppError::Busy,
    }
}
#[tauri::command]
fn foundation_status(
    window: WebviewWindow,
    state: State<'_, RuntimeState>,
    request: FoundationRequest,
) -> Result<FoundationStatus, ApiError> {
    validate_request(window.label(), request.version, &request.request_id).map_err(api_error)?;
    let limits = state.service.limits();
    Ok(FoundationStatus {
        version: 1,
        request_id: request.request_id,
        app_version: env!("CARGO_PKG_VERSION").into(),
        profile: if state.smoke && window.label() != "main" {
            "smoke-secondary".into()
        } else {
            state.profile.clone()
        },
        queue_capacity: u16::try_from(limits.queue_capacity())
            .map_err(|_| api_error(AppError::Internal))?,
        worker_count: u8::try_from(limits.worker_count())
            .map_err(|_| api_error(AppError::Internal))?,
    })
}
#[tauri::command]
fn frontend_ready(
    window: WebviewWindow,
    state: State<'_, RuntimeState>,
    request: FoundationRequest,
) -> Result<(), ApiError> {
    validate_request(window.label(), request.version, &request.request_id).map_err(api_error)?;
    if window.label() != "main" {
        tracing::info!(event = "window.ready", "Secondary renderer ready");
        return Ok(());
    }
    if !state.ready.swap(true, Ordering::AcqRel) {
        tracing::info!(
            event = "frontend.ready",
            "React renderer and IPC handshake ready"
        );
        if state.smoke
            && std::env::var_os("EXPLORER_SMOKE_HOLD").is_none()
            && state.storage_ready.load(Ordering::Acquire)
        {
            window.app_handle().exit(0);
        }
    }
    Ok(())
}
fn run() -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let config = AppConfig::load(
        cfg!(debug_assertions),
        std::env::var("EXPLORER_LOG_LEVEL").ok().as_deref(),
    )?;
    logging::init(&config.log_level)?;
    let smoke = std::env::args().any(|argument| argument == "--smoke-test");
    let limits = config.limits()?;
    tracing::info!(event = "foundation.start", profile = %config.profile, version = env!("CARGO_PKG_VERSION"), "Starting desktop foundation");
    let platform = explorer_platform::NativePlatform::default();
    tracing::debug!(primary_modifier = ?platform.keyboard_conventions().primary, "Native platform provider initialized");
    let jobs = std::sync::Arc::new(explorer_application::jobs::JobManager::new(
        Default::default(),
    )?);
    let filesystem = explorer_application::filesystem::FilesystemEngine::with_job_manager(
        std::sync::Arc::new(explorer_platform::NativePlatform::default()),
        Default::default(),
        jobs.clone(),
    )?;
    let shutdown_jobs = jobs.clone();
    let join_jobs = jobs.clone();
    tauri::Builder::default()
        .manage(shell::QuitBarrier::default())
        .manage(jobs)
        .manage(usage::UsageState::default())
        .manage(std::sync::Arc::new(filesystem))
        .manage(std::sync::Arc::new(browsing::BrowseState::default()))
        .manage(platform)
        .manage(RuntimeState {
            quitting: AtomicBool::new(false),
            service: FoundationService::new(limits),
            profile: if smoke {
                "smoke".into()
            } else {
                config.profile
            },
            smoke,
            ready: AtomicBool::new(false),
            storage_ready: AtomicBool::new(false),
        })
        .invoke_handler(tauri::generate_handler![
            browsing::browse_directory,
            operations::file_operation,
            browsing::cancel_browse,
            browsing::release_browse,
            usage::storage_usage,
            usage::storage_files,
            usage::storage_history,
            shell::shell_volumes,
            shell::shell_probe,
            shell::shell_restore,
            shell::shell_save,
            shell::shell_open_window,
            shell::shell_close_window,
            shell::shell_quit,
            shell::shell_quit_ready,
            jobs::simulate_job,
            foundation_status,
            frontend_ready,
            jobs::task_manager_status,
            jobs::task_manager_control
        ])
        .on_window_event(|window, event| {
            if matches!(event, tauri::WindowEvent::Destroyed)
                && let Some(ops) = window.try_state::<std::sync::Arc<operations::Operations>>()
            {
                ops.close(window.label());
                let engine = window
                    .state::<std::sync::Arc<explorer_application::filesystem::FilesystemEngine>>();
                if let Ok(mut roots) = window
                    .state::<std::sync::Arc<browsing::BrowseState>>()
                    .0
                    .lock()
                {
                    roots.retain(|r| {
                        if r.owner == window.label() {
                            engine.release(r.id);
                            false
                        } else {
                            true
                        }
                    });
                }
            }
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.emit("shell-command", "close-window");
            }
        })
        .on_menu_event(|app, event| {
            if let Some(window) = app
                .webview_windows()
                .values()
                .find(|w| w.is_focused().unwrap_or(false))
            {
                let _ = window.emit("shell-command", event.id().as_ref());
            }
        })
        .setup(move |app| {
            shell::menu(app)?;
            let (data_dir, cache_dir) = if smoke {
                let scratch = std::env::var_os("EXPLORER_SMOKE_DIRECTORY")
                    .map(std::path::PathBuf::from)
                    .unwrap_or_else(|| {
                        std::env::temp_dir().join(format!(
                            "explorer-smoke-{}-{}",
                            std::process::id(),
                            std::time::SystemTime::now()
                                .duration_since(std::time::UNIX_EPOCH)
                                .unwrap_or_default()
                                .as_nanos()
                        ))
                    });
                (scratch.join("data"), scratch.join("cache"))
            } else {
                (
                    app.path().app_local_data_dir()?,
                    app.path().app_cache_dir()?,
                )
            };
            app.manage(std::sync::Arc::new(operations::Operations::new(
                data_dir.clone(),
            )));
            let storage = explorer_infrastructure::storage::worker::StorageWorker::start(
                data_dir,
                cache_dir,
                Default::default(),
            )?;
            let initialized = storage.submit(|storage| storage.database.integrity_check())?;
            let storage_handle = app.handle().clone();
            tauri::async_runtime::spawn_blocking(move || {
                if !matches!(initialized.recv(), Ok(Ok(()))) {
                    tracing::error!(
                        event = "storage.failed",
                        "Local storage initialization failed; user data was preserved"
                    );
                    storage_handle.exit(1);
                } else {
                    tracing::info!(event = "storage.ready", "Local database and caches ready");
                    let state = storage_handle.state::<RuntimeState>();
                    state.storage_ready.store(true, Ordering::Release);
                    if state.smoke
                        && std::env::var_os("EXPLORER_SMOKE_HOLD").is_none()
                        && state.ready.load(Ordering::Acquire)
                    {
                        storage_handle.exit(0);
                    }
                }
            });
            monitoring::start(app, storage.handle()?)?;
            app.manage(storage);
            if smoke {
                let handle = app.handle().clone();
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_secs(20));
                    let state = handle.state::<RuntimeState>();
                    if !state.ready.load(Ordering::Acquire)
                        || !state.storage_ready.load(Ordering::Acquire)
                    {
                        tracing::error!(event = "frontend.timeout", "Renderer handshake timed out");
                        handle.exit(1);
                    }
                });
            }
            Ok(())
        })
        .build(tauri::generate_context!())?
        .run(move |handle, event| {
            if let tauri::RunEvent::ExitRequested { api, code, .. } = &event {
                let state = handle.state::<RuntimeState>();
                if !state.smoke && code.unwrap_or(0) == 0 && !state.quitting.load(Ordering::Acquire)
                {
                    api.prevent_exit();
                    let _ = handle.emit("shell-command", "quit");
                }
            }
            if matches!(event, tauri::RunEvent::Exit) {
                handle.state::<monitoring::Stop>().shutdown();
                shutdown_jobs.request_shutdown();
            }
        });
    join_jobs.shutdown();
    Ok(())
}
fn main() {
    if run().is_err() {
        eprintln!(
            "File Explorer could not start. Check the environment and application configuration."
        );
        std::process::exit(1);
    }
}
