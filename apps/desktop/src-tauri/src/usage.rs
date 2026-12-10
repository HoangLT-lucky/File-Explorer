use explorer_application::{
    AppError,
    disk_usage::{UsageResult, UsageScan},
    jobs::{JobId, JobKind, JobManager, JobSpec, Priority},
    validate_request,
};
use explorer_contracts::{ApiError, UsageNodeView, UsageRequest, UsageView};
use std::sync::{Arc, Mutex};
use tauri::{State, WebviewWindow};
#[derive(Default)]
pub struct UsageState {
    active: Mutex<Option<(JobId, Arc<Mutex<UsageResult>>)>>,
}
#[tauri::command]
pub fn storage_usage(
    window: WebviewWindow,
    manager: State<'_, Arc<JobManager>>,
    state: State<'_, UsageState>,
    request: UsageRequest,
) -> Result<UsageView, ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    let mut active = state
        .active
        .lock()
        .map_err(|_| super::api_error(AppError::Internal))?;
    if let Some(root) = request.root {
        if active
            .as_ref()
            .is_some_and(|(id, _)| manager.snapshot(*id).is_some_and(|s| !s.state.terminal()))
        {
            return Err(super::api_error(AppError::Busy));
        }
        let root = super::browsing::decode(root);
        let path = explorer_platform::to_path(&root)
            .map_err(|_| super::api_error(AppError::InvalidRequest))?;
        if !path.is_absolute() || path.as_os_str().len() > 4096 {
            return Err(super::api_error(AppError::InvalidRequest));
        }
        let scan = UsageScan::new(Arc::new(explorer_platform::NativePlatform::default()), root);
        let result = scan.result.clone();
        let mut spec = JobSpec::new(JobKind::DiskUsage);
        spec.priority = Priority::Background;
        spec.memory_bytes = 16 * 1024 * 1024;
        spec.pause_supported = true;
        let id = manager.submit(spec, scan).map_err(super::api_error)?;
        *active = Some((id, result));
    }
    let (job_id, result) = if let Some((id, result)) = active.as_ref() {
        (
            Some(id.0.to_string()),
            result
                .lock()
                .map_err(|_| super::api_error(AppError::Internal))?
                .clone(),
        )
    } else {
        (None, UsageResult::default())
    };
    Ok(UsageView {
        job_id,
        nodes: result
            .nodes
            .into_iter()
            .map(|node| UsageNodeView {
                name: node.name,
                path: super::browsing::encode(node.path),
                parent: node.parent,
                bytes: node.bytes.to_string(),
            })
            .collect(),
        files: result.files.to_string(),
        errors: result.errors.to_string(),
        excluded: result.excluded.to_string(),
        partial: result.partial,
        finished: result.finished,
    })
}
