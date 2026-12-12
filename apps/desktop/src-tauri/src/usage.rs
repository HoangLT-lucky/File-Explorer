use explorer_application::{
    AppError,
    disk_usage::{self, Collection, Record, RecordStore, UsageResult, UsageScan},
    jobs::{JobError, JobId, JobKind, JobManager, JobSpec, JobTask, Priority, Step},
    validate_request,
};
use explorer_contracts::*;
use explorer_infrastructure::storage::worker::StorageWorker;
use std::sync::{Arc, Mutex};
use tauri::{State, WebviewWindow};
#[derive(Default)]
pub struct UsageState {
    active: Mutex<Option<(JobId, Arc<Mutex<UsageResult>>)>>,
}
fn internal() -> ApiError {
    super::api_error(AppError::Internal)
}
#[tauri::command]
pub async fn storage_usage(
    window: WebviewWindow,
    manager: State<'_, Arc<JobManager>>,
    state: State<'_, UsageState>,
    storage: State<'_, StorageWorker>,
    request: UsageRequest,
) -> Result<UsageView, ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    let mut active = state.active.lock().map_err(|_| internal())?;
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
        let mut scan = UsageScan::new(Arc::new(explorer_platform::NativePlatform::default()), root);
        let result = scan.result.clone();
        let saved_result = result.clone();
        let store = storage.handle().map_err(|_| internal())?;
        let history_id = format!(
            "{:020}-{}",
            u64::MAX - u64::try_from(disk_usage::now()).unwrap_or(0),
            request.request_id
        );
        let mut spec = JobSpec::new(JobKind::DiskUsage);
        spec.priority = Priority::Background;
        spec.memory_bytes = 64 * 1024 * 1024;
        spec.pause_supported = true;
        let id = manager
            .submit(
                spec,
                move |context: &explorer_application::jobs::JobContext| {
                    let step = scan.step(context)?;
                    if matches!(step, Step::Complete) {
                        let value = saved_result.lock().map_err(|_| JobError::Permanent)?;
                        let root = &value.nodes[0];
                        let history = UsageHistoryEntry {
                            id: history_id.clone(),
                            root: super::browsing::encode(root.path.clone()),
                            label: root.name.clone(),
                            started_at: value.started_at,
                            finished_at: value.finished_at,
                            bytes: root.bytes.to_string(),
                            files: value.files.to_string(),
                            excluded: value.excluded.to_string(),
                            partial: value.partial,
                            state: "Completed".into(),
                        };
                        let json =
                            serde_json::to_string(&history).map_err(|_| JobError::Permanent)?;
                        let record = Record {
                            key: history_id.clone(),
                            payload_version: 1,
                            json,
                            path: Some(root.path.clone()),
                            revision: 0,
                            updated_at: 0,
                        };
                        drop(value);
                        store
                            .submit(move |s| s.database.record_scan_history(record))
                            .map_err(|_| JobError::Permanent)?
                            .recv()
                            .map_err(|_| JobError::Permanent)?
                            .map_err(|_| JobError::Permanent)?;
                    }
                    Ok(step)
                },
            )
            .map_err(super::api_error)?;
        *active = Some((id, result));
    }
    let Some((id, shared)) = active.as_ref() else {
        return Ok(view(None, "Idle".into(), &UsageResult::default()));
    };
    let status = manager
        .snapshot(*id)
        .map(|s| format!("{:?}", s.state))
        .unwrap_or_else(|| "Unknown".into());
    let result = shared.lock().map_err(|_| internal())?;
    Ok(view(Some(id.0.to_string()), status, &result))
}
fn view(job_id: Option<String>, state: String, result: &UsageResult) -> UsageView {
    UsageView {
        job_id,
        state,
        nodes: result
            .nodes
            .iter()
            .map(|node| UsageNodeView {
                name: node.name.clone(),
                path: super::browsing::encode(node.path.clone()),
                parent: node.parent,
                bytes: node.bytes.to_string(),
            })
            .collect(),
        files: result.files.to_string(),
        errors: result.errors.to_string(),
        excluded: result.excluded.to_string(),
        partial: result.partial,
        finished: result.finished,
        catalog_count: result.catalog.len(),
        catalog_partial: result.catalog_partial,
        categories: result
            .categories
            .iter()
            .map(|(name, (bytes, files))| UsageCategoryView {
                name: name.clone(),
                bytes: bytes.to_string(),
                files: files.to_string(),
            })
            .collect(),
        exclusion_reasons: result
            .exclusion_reasons
            .iter()
            .map(|(reason, count)| (reason.clone(), count.to_string()))
            .collect(),
        observed_excluded_bytes: result.observed_excluded_bytes.to_string(),
    }
}
#[tauri::command]
pub async fn storage_files(
    window: WebviewWindow,
    state: State<'_, UsageState>,
    request: UsageFilesRequest,
) -> Result<UsageFilesPage, ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    if !(1..=36500).contains(&request.days)
        || request.offset > 50_000
        || !["large", "unused", "downloads"].contains(&request.mode.as_str())
    {
        return Err(super::api_error(AppError::InvalidRequest));
    }
    let result = {
        let active = state.active.lock().map_err(|_| internal())?;
        let (id, result) = active.as_ref().ok_or_else(internal)?;
        if id.0.to_string() != request.job_id {
            return Err(super::api_error(AppError::InvalidRequest));
        }
        result.clone()
    };
    tauri::async_runtime::spawn_blocking(move || {
        let result = result.lock().map_err(|_| internal())?;
        let now = disk_usage::now();
        let filter = match request.mode.as_str() {
            "unused" => disk_usage::UsageFilter::Unused,
            "downloads" => disk_usage::UsageFilter::Downloads,
            _ => disk_usage::UsageFilter::Large,
        };
        let indices = result.file_indices(filter, request.days, now);
        let total = indices.len();
        let items = indices
            .into_iter()
            .skip(request.offset)
            .take(128)
            .filter_map(|index| {
                let file = &result.catalog[index];
                let parent = &result.nodes[file.parent];
                let path = disk_usage::join(&parent.path, &file.name)?;
                let meta = &file.metadata;
                let name = explorer_application::filesystem::display_name(&file.name);
                Some(UsageFileView {
                    entry: BrowseEntry {
                        id: format!("{}:{index}", request.job_id),
                        name: name.clone(),
                        path: super::browsing::encode(path),
                        kind: "File".into(),
                        bytes: meta.logical_size.map(|v| v.to_string()),
                        modified: meta.modified.map(|v| v.seconds),
                        created: meta.created.map(|v| v.seconds),
                        read_only: Some(meta.permissions.read_only),
                        permissions: meta
                            .permissions
                            .unix_mode
                            .map(|mode| format!("{:04o}", mode & 0o7777)),
                        error: None,
                    },
                    parent_path: super::browsing::encode(parent.path.clone()),
                    accessed: meta.accessed.map(|v| v.seconds),
                    usage: format!(
                        "{:?}",
                        disk_usage::evidence(file).classify(now, request.days)
                    ),
                    category: disk_usage::category(&name).into(),
                })
            })
            .collect();
        Ok(UsageFilesPage {
            job_id: request.job_id,
            items,
            offset: request.offset,
            total,
            partial: result.partial || result.catalog_partial || !result.finished,
        })
    })
    .await
    .map_err(|_| internal())?
}
#[tauri::command]
pub async fn storage_history(
    window: WebviewWindow,
    storage: State<'_, StorageWorker>,
    request: FoundationRequest,
) -> Result<UsageHistory, ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    let reply = storage
        .submit(|s| s.database.list(Collection::StorageScanHistory, "", 100))
        .map_err(|_| internal())?;
    let records = tauri::async_runtime::spawn_blocking(move || reply.recv())
        .await
        .map_err(|_| internal())?
        .map_err(|_| internal())?
        .map_err(|_| internal())?;
    let scans = records
        .into_iter()
        .map(|r| serde_json::from_str(&r.json).map_err(|_| internal()))
        .collect::<Result<Vec<_>, _>>()?;
    Ok(UsageHistory { scans })
}
