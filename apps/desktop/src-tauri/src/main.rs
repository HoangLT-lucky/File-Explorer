#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod activity_history;
mod archives;
mod browsing;
mod duplicates;
mod jobs;
mod monitoring;
mod native;
mod operations;
mod previews;
mod providers;
mod search;
mod shell;
mod shutdown;
mod system_inventory;
mod thumbnails;
#[cfg(feature = "signed-updates")]
mod updates;
mod usage;
mod usage_index;
use explorer_application::platform::DesktopProvider;
use explorer_application::{AppError, FoundationService, validate_request};
use explorer_contracts::{ApiError, ErrorCode, FoundationRequest, FoundationStatus};
use explorer_infrastructure::{
    config::AppConfig,
    logging,
    storage::worker::{RecoveryReport, StorageWorker},
};
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{Emitter, Manager, State, WebviewWindow};

struct RuntimeState {
    quitting: AtomicBool,
    service: FoundationService,
    profile: String,
    smoke: bool,
    ready: AtomicBool,
    storage_ready: AtomicBool,
    recovery: std::sync::OnceLock<RecoveryReport>,
    smoke_thumbnail: std::sync::OnceLock<explorer_contracts::BrowsePath>,
    smoke_scroll_directory: Option<String>,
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
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct ThumbnailScrollProbe {
    frames: usize,
    p95_ms: f64,
    over_50_ms: usize,
    first_image_ms: f64,
    items: usize,
}

#[derive(serde::Deserialize, Debug)]
enum Measurement {
    Status,
    Page,
    Browse,
    Cancel,
    Thumbnail,
    Switch,
    Navigation,
    Cached,
    Scroll,
    Failed,
}

#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
struct PerformanceProbe {
    metric: Measurement,
    micros: [u32; 30],
}

#[derive(Debug, serde::Deserialize)]
enum SmokeStage {
    ActivityOverview,
    ActivityProcesses,
    ActivityApplications,
    ActivityStartup,
    ActivityDiagnostics,
    ActivityHistory,
    ActivityTasks,
    ActivityComplete,
    Frames,
    PauseFixture,
    ShutdownReview,
    ResumeFixture,
    Windows,
    Storage,
    NativeItem,
    Duplicates,
    Cleanup,
    CleanupPlan,
    CleanupDeferred,
    CleanupPreview,
    Search,
    Previews,
}

#[tauri::command]
fn frontend_ready(
    window: WebviewWindow,
    state: State<'_, RuntimeState>,
    request: FoundationRequest,
    thumbnail_scroll: Option<ThumbnailScrollProbe>,
    performance: Option<PerformanceProbe>,
    smoke_stage: Option<SmokeStage>,
) -> Result<Option<RecoveryReport>, ApiError> {
    validate_request(window.label(), request.version, &request.request_id).map_err(api_error)?;
    if let Some(stage) = smoke_stage {
        if !state.smoke || window.label() != "main" {
            return Err(api_error(AppError::Forbidden));
        }
        if matches!(stage, SmokeStage::Frames | SmokeStage::ActivityOverview) {
            let _ = window.set_focus();
        }
        tracing::info!(event = "smoke.stage", ?stage, "Starting smoke check");
        return Ok(None);
    }
    if let Some(sample) = performance {
        if !state.smoke || window.label() != "main" || state.profile != "perf-audit" {
            return Err(api_error(AppError::Forbidden));
        }
        tracing::info!(event="performance.sample", metric=?sample.metric, micros=?sample.micros, "Isolated desktop measurement");
        return Ok(None);
    }
    if let Some(metrics) = thumbnail_scroll {
        if !state.smoke
            || state.smoke_scroll_directory.is_none()
            || !metrics.p95_ms.is_finite()
            || !metrics.first_image_ms.is_finite()
            || metrics.p95_ms < 0.0
            || metrics.first_image_ms < 0.0
            || !(1..=240).contains(&metrics.frames)
            || metrics.over_50_ms > metrics.frames
        {
            return Err(api_error(AppError::InvalidRequest));
        }
        tracing::info!(
            event = "thumbnail.scroll",
            frames = metrics.frames,
            p95_ms = metrics.p95_ms,
            over_50_ms = metrics.over_50_ms,
            first_image_ms = metrics.first_image_ms,
            items = metrics.items,
            "Native thumbnail scroll probe"
        );
    }
    if window.label() != "main" {
        // Restored windows can cover the webview driving requestAnimationFrame.
        // Keep the measured surface in front only in the disposable smoke app.
        if state.smoke
            && state.profile == "smoke"
            && let Some(main) = window.app_handle().get_webview_window("main")
        {
            let _ = main.set_focus();
        }
        tracing::info!(event = "window.ready", "Secondary renderer ready");
        return Ok(None);
    }
    if !state.ready.swap(true, Ordering::AcqRel) {
        tracing::info!(
            event = "frontend.ready",
            "React renderer and IPC handshake ready"
        );
        finish_smoke(window.app_handle(), &state);
    }
    Ok(state.recovery.get().copied())
}
fn finish_smoke(app: &tauri::AppHandle, state: &RuntimeState) {
    if !state.smoke
        || std::env::var_os("EXPLORER_SMOKE_HOLD").is_some()
        || !state.ready.load(Ordering::Acquire)
        || !state.storage_ready.load(Ordering::Acquire)
    {
        return;
    }
    if state.profile == "smoke" && std::env::var_os("EXPLORER_SHUTDOWN_PROBE").is_some() {
        let _ = app.emit_to("main", "shell-command", "quit");
    } else {
        app.exit(0);
    }
}

fn local_page(url: &tauri::Url) -> bool {
    let bundled = matches!(
        (url.scheme(), url.host_str(), url.port()),
        ("tauri", Some("localhost"), None) | ("http", Some("tauri.localhost"), None)
    );
    let dev =
        cfg!(debug_assertions) && url.origin().ascii_serialization() == "http://localhost:1420";
    (bundled || dev)
        && url.username().is_empty()
        && url.password().is_none()
        && matches!(url.path(), "/" | "/index.html")
}

fn run() -> Result<i32, Box<dyn std::error::Error + Send + Sync>> {
    explorer_platform::providers::prevent_implicit_downloads()?;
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
    let mut context = tauri::generate_context!();
    let activity_probe = smoke && std::env::var("EXPLORER_ACTIVITY_PROBE").as_deref() == Ok("1");
    if activity_probe || (smoke && std::env::var_os("EXPLORER_PERF").is_some()) {
        // Keep benchmark history and preferences out of the user's WebView.
        for window in &mut context.config_mut().app.windows {
            window.incognito = true;
        }
    }
    let builder = tauri::Builder::default();
    #[cfg(feature = "signed-updates")]
    let builder = builder
        .manage(updates::Pending::default())
        .plugin(tauri_plugin_updater::Builder::new().build());
    let app = builder
        .plugin(tauri::plugin::Builder::<tauri::Wry>::new("local-navigation").on_navigation(|_,url| local_page(url)).build())
        .register_uri_scheme_protocol("thumbnail", |ctx, request| {
            thumbnails::protocol(ctx.app_handle(), ctx.webview_label(), request)
        })
        .register_asynchronous_uri_scheme_protocol("preview", |ctx, req, responder| {
            previews::protocol(
                ctx.app_handle().clone(),
                ctx.webview_label().to_owned(),
                req,
                responder,
            );
        })
        .manage(std::sync::Arc::new(previews::Previews::default()))
        .manage(std::sync::Arc::new(duplicates::Service::default()))
        .manage(shutdown::QuitBarrier::default())
        .manage(jobs)
        .manage(usage::UsageState::default())
        .manage(std::sync::Arc::new(thumbnails::ThumbnailJobs::default()))
        .manage(std::sync::Arc::new(
            thumbnails::ThumbnailResources::default(),
        ))
        .manage(std::sync::Arc::new(filesystem))
        .manage(std::sync::Arc::new(browsing::BrowseState::default()))
        .manage(platform)
        .manage(RuntimeState {
            quitting: AtomicBool::new(false),
            service: FoundationService::new(limits),
            profile: if activity_probe {
                "activity-smoke".into()
            } else if smoke {
                match std::env::var("EXPLORER_PERF").as_deref() {
                    Ok("launch") => "perf-launch",
                    Ok("audit") => "perf-audit",
                    Ok("activity") => "perf-activity",
                    _ => "smoke",
                }.into()
            } else {
                config.profile
            },
            smoke,
            ready: AtomicBool::new(false),
            storage_ready: AtomicBool::new(false),
            recovery: Default::default(),
            smoke_thumbnail: std::sync::OnceLock::new(),
            smoke_scroll_directory: smoke
                .then(|| std::env::var("EXPLORER_THUMBNAIL_SMOKE_DIRECTORY").ok())
                .flatten(),
        })
        .invoke_handler(tauri::generate_handler![
            native::native_item,
            browsing::browse_directory,
            archives::archive_management,
            duplicates::duplicates,
            duplicates::cleanup::storage_cleanup,
            duplicates::cancel_duplicates,
            search::file_search,
            search::cancel_search,
            previews::preview_request,
            previews::sidecar::export_photo_xmp,
            previews::cancel_preview,
            thumbnails::thumbnail_request,
            thumbnails::cancel_thumbnail,
            operations::file_operation,
            browsing::cancel_browse,
            browsing::release_browse,
            usage::storage_usage,
            usage::storage_files,
            usage::storage_reveal,
            usage::storage_history,
            providers::download_item,
            shell::shell_volumes,
            system_inventory::system_inventory,
            system_inventory::application_icon,
            shell::shell_probe,
            shell::shell_restore,
            shell::shell_save,
            shell::shell_open_window,
            shell::shell_close_window,
            shutdown::shell_quit,
            shutdown::shell_quit_ready,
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
                window.state::<shutdown::QuitBarrier>().destroyed(window.label());
                ops.close(window.label());
                window.state::<std::sync::Arc<browsing::BrowseState>>().cancel_owner(Some(window.label()));
                window.state::<std::sync::Arc<previews::Previews>>().close(
                    window.label(),
                    &window.state::<std::sync::Arc<explorer_application::jobs::JobManager>>(),
                );
                window
                    .state::<std::sync::Arc<thumbnails::ThumbnailResources>>()
                    .close(window.label());
                window
                    .state::<std::sync::Arc<thumbnails::ThumbnailJobs>>()
                    .close(
                        window.label(),
                        &window.state::<std::sync::Arc<explorer_application::jobs::JobManager>>(),
                    );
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
                let _ = window.emit_to(window.label(), "shell-command", "close-window");
            }
        })
        .on_menu_event(|app, event| {
            if let Some(window) = app
                .webview_windows()
                .values()
                .find(|w| w.is_focused().unwrap_or(false))
            {
                #[cfg(feature="signed-updates")]
                if event.id().as_ref()=="check-updates" {
                    updates::start(window.clone(),false);
                    return;
                }
                let _ = window.emit_to(window.label(), "shell-command", event.id().as_ref());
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
                let fixture = thumbnails::smoke_fixture(&scratch)?;
                app.state::<RuntimeState>()
                    .smoke_thumbnail
                    .set(browsing::encode(explorer_platform::from_path(&fixture)))
                    .map_err(|_| AppError::Internal)?;
                (scratch.join("data"), scratch.join("cache"))
            } else {
                (
                    app.path().app_local_data_dir()?,
                    app.path().app_cache_dir()?,
                )
            };
            app.manage(std::sync::Arc::new(search::Service::new(
                cache_dir.join("search"),
            )));
            app.manage(std::sync::Arc::new(operations::Operations::with_cache(
                data_dir.clone(), cache_dir.clone(),
            )));
            let storage = explorer_infrastructure::storage::worker::StorageWorker::start(
                data_dir,
                cache_dir,
                thumbnails::cache_config(),
            )?;
            let runtime = app.handle().clone();
            let initialized = storage.submit(move |storage| {
                let report = storage.recovery;
                let _ = runtime.state::<RuntimeState>().recovery.set(report);
                tracing::info!(event="recovery.start", unclean=report.unclean, restored=report.restored_backup, repaired=report.cache_repairs, interrupted=?report.interrupted, "Recovery checks finished");
                Ok(())
            })?;
            let storage_handle = app.handle().clone();
            tauri::async_runtime::spawn_blocking(move || {
                if let Err(reason)=initialized.recv().unwrap_or(Err(explorer_infrastructure::storage::StorageError::Unavailable)) {
                    tracing::error!(
                        event = "storage.failed", reason=?reason,
                        "Local storage initialization failed; user data was preserved"
                    );
                    storage_handle.exit(1);
                } else {
                    tracing::info!(event = "storage.ready", "Local database and caches ready");
                    let state = storage_handle.state::<RuntimeState>();
                    state.storage_ready.store(true, Ordering::Release);
                    finish_smoke(&storage_handle, &state);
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
        .build(context)?;
    #[cfg(feature = "signed-updates")]
    if !smoke
        && std::env::var_os("EXPLORER_CHECK_UPDATES_ON_START").is_some_and(|v| v == "1")
        && let Some(main) = app.get_webview_window("main")
    {
        updates::start(main, true);
    }
    let runtime = app.handle().clone();
    let code = app.run_return(move |handle, event| {
        if let tauri::RunEvent::ExitRequested { api, code, .. } = &event {
            let state = handle.state::<RuntimeState>();
            if !state.smoke && code.unwrap_or(0) == 0 && !state.quitting.load(Ordering::Acquire) {
                api.prevent_exit();
                let windows = handle.webview_windows();
                if let Some(window) = windows
                    .values()
                    .find(|w| w.is_focused().unwrap_or(false))
                    .or_else(|| windows.get("main"))
                    .or_else(|| windows.values().next())
                {
                    let _ = handle.emit_to(window.label(), "shell-command", "quit");
                }
            }
        }
        if matches!(event, tauri::RunEvent::Exit) {
            let browse = handle.state::<std::sync::Arc<browsing::BrowseState>>();
            browse.2.stop();
            browse.cancel_owner(None);
            handle
                .state::<std::sync::Arc<operations::Operations>>()
                .cancel_all();
            handle.state::<monitoring::Stop>().shutdown();
            shutdown_jobs.request_shutdown();
        }
    });
    runtime
        .state::<std::sync::Arc<browsing::BrowseState>>()
        .2
        .wait();
    runtime.state::<monitoring::Stop>().join();
    join_jobs.shutdown();
    runtime
        .state::<StorageWorker>()
        .shutdown()
        .inspect_err(|reason| {
            tracing::error!(
                event = "recovery.shutdown_failed",
                ?reason,
                "Unable to finalize local storage"
            )
        })?;
    tracing::info!(event = "recovery.shutdown", "Storage checkpoint complete");
    #[cfg(feature = "signed-updates")]
    if code == 0
        && !smoke
        && runtime
            .state::<RuntimeState>()
            .quitting
            .load(Ordering::Acquire)
    {
        updates::finish(&runtime)?;
    }
    Ok(code)
}
fn main() {
    if let Some(status) = explorer_platform::thumbnail::worker_main() {
        std::process::exit(status);
    }
    #[cfg(target_os = "macos")]
    if std::env::args_os().nth(1).as_deref() == Some(std::ffi::OsStr::new("--thumbnail-benchmark"))
    {
        let args = std::env::args_os().skip(2).collect::<Vec<_>>();
        if let Err(error) = thumbnails::benchmark(&args) {
            eprintln!("{error}");
            std::process::exit(1);
        }
        return;
    }
    std::panic::set_hook(Box::new(|_| eprintln!(r#"{{"event":"desktop.panic"}}"#)));
    match run() {
        Ok(code) => std::process::exit(code),
        Err(_) => {
            eprintln!(
                "File Explorer could not finish safely. Check storage space, permissions and configuration."
            );
            std::process::exit(1);
        }
    }
}

#[cfg(test)]
mod security_tests {
    use super::*;
    #[test]
    fn navigation_only_accepts_the_application_entry_point() {
        let allowed = |url| local_page(&tauri::Url::parse(url).unwrap());
        assert!(allowed("tauri://localhost/index.html"));
        assert!(allowed("http://tauri.localhost/"));
        for url in [
            "https://example.org/",
            "http://tauri.localhost:3030/",
            "tauri://localhost/other",
            "file:///tmp/example",
            "preview://localhost/index.html",
            "data:text/html,hello",
        ] {
            assert!(!allowed(url));
        }
    }
    #[test]
    fn desktop_policy_has_no_remote_or_general_plugin_grants() {
        let parse = |s: &str| serde_json::from_str::<serde_json::Value>(s).unwrap();
        let capability = parse(include_str!("../capabilities/main.json"));
        assert!(capability.get("remote").is_none());
        assert_eq!(
            capability["windows"],
            serde_json::json!(["main", "workspace-*"])
        );
        for permission in capability["permissions"].as_array().unwrap() {
            let id = permission.as_str().unwrap();
            assert!(
                matches!(
                    id,
                    "core:event:allow-listen"
                        | "core:event:allow-unlisten"
                        | "core:window:allow-is-fullscreen"
                        | "core:window:allow-set-fullscreen"
                ) || (id.starts_with("allow-") && !id.contains(['*', ':']))
            );
        }
        let config = parse(include_str!("../tauri.conf.json"));
        assert_eq!(
            config["app"]["security"]["capabilities"],
            serde_json::json!(["main"])
        );
        let csp = config["app"]["security"]["csp"].as_str().unwrap();
        for directive in [
            "script-src 'self'",
            "object-src 'none'",
            "base-uri 'none'",
            "frame-src 'none'",
            "form-action 'none'",
            "connect-src ipc: http://ipc.localhost",
        ] {
            assert!(csp.split(';').any(|part| part.trim() == directive));
        }
        assert!(!csp.contains("unsafe-eval"));
        assert!(
            config
                .get("plugins")
                .is_none_or(|v| v.get("updater").is_none())
        );
    }
}
