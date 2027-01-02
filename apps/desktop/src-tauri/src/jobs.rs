use explorer_application::{AppError, jobs as app, validate_request};
use explorer_contracts::*;
use std::sync::Arc;
use tauri::{Manager, State, WebviewWindow};
fn view(s: app::JobSnapshot) -> JobView {
    JobView {
        id: s.id.0.to_string(),
        source_name: s.source.map(|name| name.as_str().to_owned()),
        destination_name: s.destination.map(|name| name.as_str().to_owned()),
        completed: s.progress.completed.to_string(),
        total: s.progress.total.map(|n| n.to_string()),
        attempt: s.attempt,
        pause_supported: s.pause_supported,
        kind: match s.kind {
            app::JobKind::DirectoryScan => JobKind::DirectoryScan,
            app::JobKind::Preview => JobKind::Preview,
            app::JobKind::Thumbnail => JobKind::Thumbnail,
            app::JobKind::Metadata => JobKind::Metadata,
            app::JobKind::Copy => JobKind::Copy,
            app::JobKind::Move => JobKind::Move,
            app::JobKind::Delete => JobKind::Delete,
            app::JobKind::Hash => JobKind::Hash,
            app::JobKind::SearchIndex => JobKind::SearchIndex,
            app::JobKind::DiskUsage => JobKind::DiskUsage,
            app::JobKind::DuplicateDetection => JobKind::DuplicateDetection,
            app::JobKind::ArchiveExtraction => JobKind::ArchiveExtraction,
        },
        priority: match s.priority {
            app::Priority::Background => JobPriority::Background,
            app::Priority::Normal => JobPriority::Normal,
            app::Priority::High => JobPriority::High,
            app::Priority::Interactive => JobPriority::Interactive,
        },
        state: match s.state {
            app::JobState::Queued => JobState::Queued,
            app::JobState::Waiting => JobState::Waiting,
            app::JobState::Running => JobState::Running,
            app::JobState::Cancelling => JobState::Cancelling,
            app::JobState::PauseRequested => JobState::PauseRequested,
            app::JobState::Paused => JobState::Paused,
            app::JobState::RetryWaiting => JobState::RetryWaiting,
            app::JobState::Succeeded => JobState::Succeeded,
            app::JobState::Failed => JobState::Failed,
            app::JobState::Cancelled => JobState::Cancelled,
        },
        error: s.error.map(|e| match e {
            app::JobError::Cancelled => JobFailure::Cancelled,
            app::JobError::Transient => JobFailure::Transient,
            app::JobError::Permanent => JobFailure::Permanent,
            app::JobError::WorkerPanicked => JobFailure::WorkerPanicked,
            app::JobError::DependencyFailed => JobFailure::DependencyFailed,
        }),
    }
}

fn counter(value: &str) -> Result<u64, ApiError> {
    if value.is_empty() || value.len() > 20 || !value.bytes().all(|b| b.is_ascii_digit()) {
        return Err(super::api_error(AppError::InvalidRequest));
    }
    value
        .parse()
        .map_err(|_| super::api_error(AppError::InvalidRequest))
}
#[tauri::command]
pub fn task_manager_status(
    window: WebviewWindow,
    manager: State<'_, Arc<app::JobManager>>,
    request: TaskManagerRequest,
) -> Result<TaskManagerStatus, ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    let after = counter(&request.after_sequence)?;
    let (page, snapshots) = manager.task_manager_view(after);
    let resync_required = page.resync_required;
    let jobs = snapshots.into_iter().map(view).collect();
    Ok(TaskManagerStatus {
        version: 1,
        latest_sequence: page.latest.to_string(),
        resync_required,
        jobs,
        events: page
            .events
            .into_iter()
            .map(|e| TaskEvent {
                removed: e.removed,
                sequence: e.sequence.to_string(),
                job: view(e.job),
            })
            .collect(),
    })
}
#[tauri::command]
pub fn task_manager_control(
    window: WebviewWindow,
    manager: State<'_, Arc<app::JobManager>>,
    request: TaskControlRequest,
) -> Result<(), ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    let id = app::JobId(counter(&request.job_id)?);
    let start = std::time::Instant::now();
    let result = match request.action {
        TaskAction::Cancel => manager.cancel(id),
        TaskAction::Pause => manager.pause(id),
        TaskAction::Resume => manager.resume(id),
        TaskAction::Forget => manager.forget(id),
    };
    crate::activity_history::task(&window, start, request.action, id.0, result);
    result.map_err(super::api_error)
}

#[tauri::command]
pub fn simulate_job(
    window: WebviewWindow,
    manager: State<'_, Arc<app::JobManager>>,
    request: FoundationRequest,
) -> Result<String, ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    if !cfg!(debug_assertions) && !window.state::<super::RuntimeState>().smoke {
        return Err(super::api_error(AppError::Forbidden));
    }
    let mut spec = app::JobSpec::new(app::JobKind::Hash);
    spec.priority = app::Priority::Background;
    spec.pause_supported = true;
    spec.discardable = true;
    spec.deduplication_key = Some("shell-simulation".into());
    let mut completed = 0;
    let id = manager
        .submit(spec, move |ctx: &app::JobContext| {
            ctx.checkpoint()?;
            let start = std::time::Instant::now();
            while start.elapsed() < std::time::Duration::from_millis(8) {
                std::hint::black_box((0..1000_u64).fold(0, |a, b| a ^ b.wrapping_mul(31)));
            }
            completed += 1;
            let _ = ctx.report(app::Progress {
                completed,
                total: Some(1000),
            });
            Ok(if completed == 1000 {
                app::Step::Complete
            } else {
                app::Step::Yield
            })
        })
        .map_err(super::api_error)?;
    Ok(id.0.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn task_view_exposes_only_leaf_names_and_string_counters() {
        use explorer_application::platform::NativePath;
        let row = view(app::JobSnapshot {
            id: app::JobId(u64::MAX),
            kind: app::JobKind::Move,
            priority: app::Priority::Normal,
            state: app::JobState::Running,
            progress: app::Progress {
                completed: u64::MAX - 1,
                total: Some(u64::MAX),
            },
            source: app::JobLabel::from_path(&NativePath::Unix(b"/private/one".to_vec())),
            destination: app::JobLabel::from_path(&NativePath::Unix(b"/private/two".to_vec())),
            attempt: 1,
            error: None,
            pause_supported: true,
        });
        let json = serde_json::to_value(row).unwrap();
        assert!(!json.to_string().contains("private"));
        assert_eq!(json["sourceName"], "one");
        assert_eq!(json["destinationName"], "two");
        assert_eq!(json["total"], u64::MAX.to_string());
        assert_eq!(json["completed"], (u64::MAX - 1).to_string());
        assert!(
            serde_json::from_value::<TaskControlRequest>(serde_json::json!({
                "version":1,"requestId":"test","jobId":"1","action":"Pause","sourceName":"one"
            }))
            .is_err()
        );
    }

    #[test]
    fn counters_are_lossless_and_strict() {
        assert_eq!(counter("18446744073709551615").unwrap(), u64::MAX);
        for bad in ["-1", "+1", "", "1.0", "18446744073709551616"] {
            assert!(counter(bad).is_err());
        }
    }
}
