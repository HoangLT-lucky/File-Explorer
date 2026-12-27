use explorer_application::{
    AppError,
    disk_usage::{self, Collection, Record, RecordStore, UsageResult, UsageScan},
    filesystem::{FilesystemProvider, ObjectId},
    jobs::{JobError, JobId, JobKind, JobManager, JobSpec, Priority, Step},
    platform::ShellProvider,
    validate_request,
};
use explorer_contracts::*;
use explorer_infrastructure::storage::worker::StorageWorker;
use std::sync::{Arc, Mutex};
use tauri::{State, WebviewWindow};
#[derive(Default)]
pub struct UsageState {
    pub(crate) index: crate::usage_index::SharedIndex,
    active: Mutex<Option<(JobId, Arc<Mutex<UsageResult>>)>>,
}
pub(crate) fn root_identity(id: ObjectId) -> String {
    format!("{}:{}", id.volume, id.file)
}
fn parse_root_identity(value: &str) -> Option<ObjectId> {
    if value.len() > 60 {
        return None;
    }
    let (volume, file) = value.split_once(':')?;
    let id = ObjectId {
        volume: volume.parse().ok()?,
        file: file.parse().ok()?,
    };
    (root_identity(id) == value).then_some(id)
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
    let expected = request
        .expected_root_identity
        .as_deref()
        .map(|value| {
            parse_root_identity(value).ok_or_else(|| super::api_error(AppError::InvalidRequest))
        })
        .transpose()?;
    if expected.is_some() && request.root.is_none() {
        return Err(super::api_error(AppError::InvalidRequest));
    }
    let current = {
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
            if !explorer_platform::paths::valid_root(&path) || path.as_os_str().len() > 4096 {
                return Err(super::api_error(AppError::InvalidRequest));
            }
            if request.exclusions.len() > 64
                || request.exclusions.iter().any(|s| {
                    s.is_empty()
                        || s.len() > 255
                        || s.contains(['/', '\\', '\0'])
                        || matches!(s.as_str(), "." | "..")
                })
            {
                return Err(super::api_error(AppError::InvalidRequest));
            }
            let mut exclusions = request.exclusions;
            exclusions.sort_unstable();
            exclusions.dedup();
            let published = state.index.clone();
            let mut draft = None;
            let mut start = Some(root.clone());
            let mut scan = UsageScan::with_options(
                Arc::new(explorer_platform::NativePlatform::default()),
                root,
                disk_usage::UsageOptions {
                    conservative: request.conservative,
                    exclusions,
                },
            );
            if let Some(identity) = expected {
                scan = scan.expect_root(identity);
            }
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
            spec.memory_bytes = 176 * 1024 * 1024;
            spec.pause_supported = true;
            let id = manager
                .submit(
                    spec,
                    move |context: &explorer_application::jobs::JobContext| {
                        context.checkpoint()?;
                        if let Some(root) = start.take() {
                            draft = crate::usage_index::Generation::begin(&root, expected);
                        }
                        let step =
                            crate::usage_index::indexed_step(&mut scan, context, &mut draft)?;
                        if matches!(step, Step::Complete) {
                            let value = saved_result.lock().map_err(|_| JobError::Permanent)?;
                            let complete = !value.partial;
                            let root = &value.nodes[0];
                            let history = UsageHistoryEntry {
                                allocated: allocation(root),
                                directories: Some(root.directories.to_string()),
                                policy: Some(
                                    serde_json::to_string(&(
                                        value.options.conservative,
                                        &value.options.exclusions,
                                    ))
                                    .map_err(|_| JobError::Permanent)?,
                                ),
                                categories: distribution(&value.categories),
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
                            context.checkpoint()?;
                            if complete {
                                published.publish(draft.take(), context)?;
                            }
                        }
                        Ok(step)
                    },
                )
                .map_err(super::api_error)?;
            *active = Some((id, result));
        }
        active.clone()
    };
    let Some((id, shared)) = current else {
        return Ok(view(None, "Idle".into(), &UsageResult::default(), 0, 0));
    };
    let status = manager
        .snapshot(id)
        .map(|s| format!("{:?}", s.state))
        .unwrap_or_else(|| "Unknown".into());
    let job_id = id.0.to_string();
    let (focus, offset) = if request.scan_id.as_ref() == Some(&job_id) {
        (request.focus, request.offset)
    } else {
        (0, 0)
    };
    tauri::async_runtime::spawn_blocking(move || {
        let result = shared.lock().map_err(|_| internal())?;
        Ok(view(Some(job_id), status, &result, focus, offset))
    })
    .await
    .map_err(|_| internal())?
}

fn distribution(totals: &std::collections::BTreeMap<String, (u64, u64)>) -> Vec<UsageCategoryView> {
    totals
        .iter()
        .map(|(name, (bytes, files))| UsageCategoryView {
            name: name.clone(),
            bytes: bytes.to_string(),
            files: files.to_string(),
        })
        .collect()
}
fn allocation(node: &disk_usage::UsageNode) -> Option<String> {
    (node.unknown_allocation == 0).then(|| node.allocated.to_string())
}
fn view(
    job_id: Option<String>,
    state: String,
    result: &UsageResult,
    focus: usize,
    offset: usize,
) -> UsageView {
    let focus = if focus < result.nodes.len() { focus } else { 0 };
    let encode = |id: usize| {
        let node = &result.nodes[id];
        UsageNodeView {
            id,
            name: node.name.clone(),
            path: super::browsing::encode(node.path.clone()),
            parent: node.parent,
            bytes: node.bytes.to_string(),
            allocated: allocation(node),
            files: node.files.to_string(),
            directories: node.directories.to_string(),
            direct_bytes: node.direct_bytes.to_string(),
        }
    };
    let by_size = |&id: &usize| (std::cmp::Reverse(result.nodes[id].bytes), id);
    let mut nodes = Vec::new();
    let mut child_count = 0;
    if let Some(node) = result.nodes.get(focus) {
        nodes.push(encode(0));
        if focus != 0 {
            nodes.push(encode(focus));
        }
        let mut children = node.children.clone();
        children.sort_unstable_by_key(by_size);
        child_count = children.len();
        let page: Vec<_> = children.into_iter().skip(offset).take(64).collect();
        nodes.extend(page.iter().copied().map(encode));
        let mut outer: Vec<_> = page
            .iter()
            .flat_map(|&i| result.nodes[i].children.iter().copied())
            .collect();
        outer.sort_unstable_by_key(by_size);
        nodes.extend(outer.into_iter().take(96).map(encode));
    }
    let mut largest: Vec<_> = (1..result.nodes.len()).collect();
    if largest.len() > 128 {
        largest.select_nth_unstable_by_key(128, by_size);
        largest.truncate(128);
    }
    largest.sort_unstable_by_key(by_size);
    let interrupted = matches!(state.as_str(), "Cancelled" | "Failed" | "Cancelling");
    UsageView {
        job_id,
        volume_identity: result.expected_root.map(root_identity),
        state,
        nodes,
        focus,
        child_count,
        largest: largest.into_iter().map(encode).collect(),
        observed: result.observed.to_string(),
        hard_links: result.hard_links.to_string(),
        shared_clones: result.shared_clones.to_string(),
        unknown_identity: result.unknown_identity.to_string(),
        estimated_reclaimable: (result.finished
            && !result.partial
            && result.private_unknown == 0
            && result.files > 0)
            .then(|| result.private_bytes.to_string()),
        ages: distribution(&result.ages),
        permission_errors: result.permission_errors.to_string(),
        issues: result.issues.clone(),
        files: result.files.to_string(),
        errors: result.errors.to_string(),
        excluded: result.excluded.to_string(),
        partial: result.partial || interrupted,
        finished: result.finished,
        catalog_count: result.catalog.len(),
        catalog_partial: result.catalog_partial,
        categories: distribution(&result.categories),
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
    let invalid = || super::api_error(AppError::InvalidRequest);
    if request
        .query
        .as_ref()
        .is_some_and(|q| q.len() > 256 || q.contains('\0'))
        || request.category.as_deref().is_some_and(|c| {
            ![
                "Images",
                "RAW photographs",
                "Video",
                "Audio",
                "Archives",
                "Documents",
                "Other",
            ]
            .contains(&c)
        })
        || (request.mode != "large"
            && (request.query.is_some()
                || request.category.is_some()
                || request.min_bytes.is_some()))
    {
        return Err(invalid());
    }
    let min_bytes = request
        .min_bytes
        .as_deref()
        .map(|value| {
            if value.len() > 20 || !value.bytes().all(|b| b.is_ascii_digit()) {
                return Err(invalid());
            }
            value.parse::<u64>().map_err(|_| invalid())
        })
        .transpose()?;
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
        let indices = result.file_indices_matching(
            filter,
            request.days,
            now,
            disk_usage::UsageFileCriteria {
                query: request.query.as_deref(),
                category: request.category.as_deref(),
                min_bytes,
            },
        );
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
                    allocated: meta.allocated_size.map(|n| n.to_string()),
                    estimated_reclaimable: meta
                        .private_size
                        .filter(|_| meta.link_count == Some(1))
                        .map(|n| n.to_string()),
                    entry: BrowseEntry {
                        availability: None,
                        id: format!("{}:{}", request.job_id, file.serial),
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
            partial: result.partial
                || (result.catalog_partial
                    && (request.mode != "large"
                        || request.query.is_some()
                        || request.category.is_some()
                        || min_bytes.is_some()))
                || !result.finished,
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

/// Never accept a renderer-provided reveal path. A rolling catalog slot can be reused.
#[tauri::command]
pub async fn storage_reveal(
    window: WebviewWindow,
    state: State<'_, UsageState>,
    request: UsageRevealRequest,
) -> Result<(), ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    let invalid = || super::api_error(AppError::InvalidRequest);
    let (id, shared) = state
        .active
        .lock()
        .map_err(|_| internal())?
        .clone()
        .ok_or_else(invalid)?;
    if request.job_id != id.0.to_string() {
        return Err(invalid());
    }
    let serial = request
        .entry_id
        .strip_prefix(&format!("{}:", request.job_id))
        .and_then(|s| s.parse::<u64>().ok())
        .ok_or_else(invalid)?;
    tauri::async_runtime::spawn_blocking(move || {
        let (path, expected) = {
            let r = shared.lock().map_err(|_| internal())?;
            let file = r
                .catalog
                .iter()
                .find(|file| file.serial == serial)
                .ok_or_else(invalid)?;
            (
                disk_usage::join(&r.nodes[file.parent].path, &file.name).ok_or_else(invalid)?,
                file.metadata.object_id,
            )
        };
        let platform = explorer_platform::NativePlatform::default();
        let current = platform.inspect(&path).map_err(|_| invalid())?;
        if current.kind != explorer_application::filesystem::FileKind::File
            || current.object_id != expected
            || !current.resident()
        {
            return Err(invalid());
        }
        platform.reveal_file(&path).map_err(|_| internal())
    })
    .await
    .map_err(|_| internal())?
}

#[cfg(test)]
mod tests {
    use super::*;
    use explorer_application::{disk_usage::UsageNode, platform::NativePath};

    #[test]
    fn pages_keep_global_folder_ids_and_rank_beyond_first_page() {
        let nodes = (0..501)
            .map(|id| UsageNode {
                name: id.to_string(),
                path: NativePath::Unix(format!("/root/{id}").into_bytes()),
                parent: if id == 0 {
                    None
                } else if id == 1 {
                    Some(500)
                } else {
                    Some(0)
                },
                children: match id {
                    0 => (2..501).collect(),
                    500 => vec![1],
                    _ => vec![],
                },
                identity: None,
                bytes: id as u64,
                allocated: 0,
                unknown_allocation: 1,
                files: 1,
                directories: 0,
                direct_bytes: 0,
            })
            .collect();
        let r = UsageResult {
            nodes,
            ..Default::default()
        };
        let page = view(Some("5".into()), "Running".into(), &r, 0, 64);
        assert_eq!(page.child_count, 499);
        assert_eq!(page.nodes.len(), 65);
        assert_eq!(page.nodes[1].id, 436);
        assert_eq!(page.largest.len(), 128);
        assert_eq!(page.largest[0].id, 500);
        let focused = view(Some("5".into()), "Cancelled".into(), &r, 500, 0);
        assert_eq!(focused.nodes[2].id, 1);
        assert!(focused.partial);
        assert!(focused.nodes[0].allocated.is_none() && focused.estimated_reclaimable.is_none());
    }
    #[test]
    fn old_summary_still_loads_with_unknown_allocation() {
        let summary:UsageHistoryEntry=serde_json::from_str(r#"{"id":"1","root":{"Unix":[47]},"label":"/","startedAt":1,"finishedAt":2,"bytes":"12","files":"2","excluded":"0","partial":false,"state":"Completed"}"#).unwrap();
        assert!(
            summary.allocated.is_none()
                && summary.policy.is_none()
                && summary.categories.is_empty()
        );
    }
}
