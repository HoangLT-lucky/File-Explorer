//! Bounded snapshot bridge to the existing filesystem engine. No synthetic fallback.
use crate::providers::{bounded, describe, failure};
use explorer_application::{
    AppError,
    filesystem::{DirectoryOptions, FilesystemEngine, SortField},
    platform::{DirectoryProvider, NativePath, UserDirectory},
    validate_request,
};
use explorer_contracts::{ApiError, BrowseEntry, BrowsePage, BrowsePath, BrowseRequest};
use std::{
    collections::{HashMap, VecDeque},
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, Ordering},
    },
    time::{Duration, Instant},
};
use tauri::{State, WebviewWindow};
pub struct BrowseRoot {
    pub search_watch: crate::search::WatchSlot,
    pub lease: crate::monitoring::Lease,
    pub id: u64,
    pub owner: String,
    pub path: NativePath,
    pub provider: Option<explorer_contracts::StorageProvider>,
    pub identity: Option<explorer_application::filesystem::ObjectId>,
}
#[derive(Default)]
pub struct BrowseState(
    pub Mutex<VecDeque<BrowseRoot>>,
    Mutex<HashMap<(String, String), Pending>>,
    pub(crate) Arc<Drain>,
);

// Separate blocking workers (including archive and search writers) aren't
// owned by JobManager. Hold a reader lease until the actual worker returns.
#[derive(Default)]
pub(crate) struct Drain {
    stopping: AtomicBool,
    running: std::sync::RwLock<()>,
}
impl Drain {
    pub fn stopped(&self) -> bool {
        self.stopping.load(Ordering::Acquire)
    }
    pub fn enter(&self) -> Option<std::sync::RwLockReadGuard<'_, ()>> {
        let lease = self.running.read().ok()?;
        (!self.stopped()).then_some(lease)
    }
    pub fn busy(&self) -> bool {
        self.running.try_write().is_err()
    }
    pub fn try_stop_idle(&self, close_jobs: impl FnOnce() -> bool) -> bool {
        let Ok(_exclusive) = self.running.try_write() else {
            return false;
        };
        if !close_jobs() {
            return false;
        }
        self.stop();
        true
    }
    pub fn stop(&self) {
        self.stopping.store(true, Ordering::Release);
    }
    pub fn wait(&self) {
        drop(self.running.write().unwrap_or_else(|e| e.into_inner()));
    }
}

struct Pending {
    cancelled: Arc<AtomicBool>,
    paging: bool,
}

impl BrowseState {
    pub fn cancel_owner(&self, owner: Option<&str>) {
        if let Ok(jobs) = self.1.lock() {
            for ((label, _), job) in jobs.iter() {
                if owner.is_none_or(|o| o == label) {
                    job.cancelled.store(true, Ordering::Release);
                }
            }
        }
    }

    fn admit(&self, key: (String, String), paging: bool) -> Result<Arc<AtomicBool>, ApiError> {
        let mut jobs = self.1.lock().map_err(|_| invalid())?;
        let class = jobs.values().filter(|job| job.paging == paging);
        // Keep two slots for returning to healthy storage while cancelled syscalls drain.
        // In-memory page requests have a separate bound and never wait for filesystem slots.
        if self.2.stopped()
            || jobs.contains_key(&key)
            || class.clone().count() >= 4
            || (!paging
                && class
                    .filter(|job| !job.cancelled.load(Ordering::Acquire))
                    .count()
                    >= 2)
        {
            return Err(super::api_error(AppError::Busy));
        }
        let cancelled = Arc::new(AtomicBool::new(false));
        jobs.insert(
            key,
            Pending {
                cancelled: cancelled.clone(),
                paging,
            },
        );
        Ok(cancelled)
    }
}

#[tauri::command]
pub fn cancel_browse(
    window: WebviewWindow,
    cache: State<'_, Arc<BrowseState>>,
    request: explorer_contracts::FoundationRequest,
) -> Result<(), ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    if let Some(token) = cache
        .1
        .lock()
        .map_err(|_| invalid())?
        .get(&(window.label().to_owned(), request.request_id))
    {
        token.cancelled.store(true, Ordering::Release);
    }
    Ok(())
}
#[tauri::command]
pub async fn release_browse(
    window: WebviewWindow,
    engine: State<'_, Arc<FilesystemEngine>>,
    cache: State<'_, Arc<BrowseState>>,
    request: explorer_contracts::FoundationRequest,
) -> Result<(), ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    let id = request.request_id.parse::<u64>().map_err(|_| invalid())?;
    let removed = {
        let mut roots = cache.0.lock().map_err(|_| invalid())?;
        roots
            .iter()
            .position(|r| r.id == id && r.owner == window.label())
            .and_then(|i| roots.remove(i))
    };
    if let Some(root) = removed {
        let engine = engine.inner().clone();
        tauri::async_runtime::spawn_blocking(move || {
            engine.release(id);
            drop(root);
        })
        .await
        .map_err(|_| super::api_error(AppError::Internal))?;
    }
    Ok(())
}
pub(crate) fn encode(path: NativePath) -> BrowsePath {
    match path {
        NativePath::Unix(v) => BrowsePath::Unix(v),
        NativePath::Windows(v) => BrowsePath::Windows(v),
    }
}
pub(crate) fn decode(path: BrowsePath) -> NativePath {
    match path {
        BrowsePath::Unix(v) => NativePath::Unix(v),
        BrowsePath::Windows(v) => NativePath::Windows(v),
    }
}
fn invalid() -> ApiError {
    super::api_error(AppError::InvalidRequest)
}
#[tauri::command]
pub async fn browse_directory(
    window: WebviewWindow,
    engine: State<'_, Arc<FilesystemEngine>>,
    cache: State<'_, Arc<BrowseState>>,
    registry: State<'_, Arc<crate::monitoring::Registry>>,
    request: BrowseRequest,
) -> Result<BrowsePage, ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    if request.location.len() > 98_304 || request.query.len() > 1024 || request.offset > 200_000 {
        return Err(invalid());
    }
    let sort = match request.sort.as_str() {
        "name" => SortField::Name,
        "size" => SortField::Size,
        "modified" => SortField::Modified,
        "kind" => SortField::Kind,
        "created" => SortField::Created,
        "extension" => SortField::Extension,
        "permissions" => SortField::Permissions,
        _ => return Err(invalid()),
    };
    let group = match request.group.as_str() {
        "" => None,
        "kind" => Some(SortField::Kind),
        "extension" => Some(SortField::Extension),
        _ => return Err(invalid()),
    };
    let registry = registry.inner().clone();
    let owner = window.label().to_owned();
    let engine = engine.inner().clone();
    let cache = cache.inner().clone();
    let key = (owner.clone(), request.request_id.clone());
    let token = cache.admit(key.clone(), request.snapshot.is_some())?;
    bounded(Duration::from_secs(30), token.clone(), move || {
        struct Guard(Arc<BrowseState>, (String, String));
        impl Drop for Guard {
            fn drop(&mut self) {
                if let Ok(mut requests) = self.0.1.lock() {
                    requests.remove(&self.1);
                }
            }
        }
        let _guard = Guard(cache.clone(), key);
        let (id, root, provider) = if let Some(snapshot) = request.snapshot {
            let id = snapshot.parse::<u64>().map_err(|_| invalid())?;
            let (root, provider) = cache
                .0
                .lock()
                .map_err(|_| invalid())?
                .iter()
                .find(|r| r.id == id && r.owner == owner)
                .map(|r| (r.path.clone(), r.provider.clone()))
                .ok_or_else(invalid)?;
            (id, root, provider)
        } else {
            let root = if let Some(path) = request.path {
                decode(path)
            } else {
                let directory = match request.location.as_str() {
                    "Home" => Some(UserDirectory::Home),
                    "Desktop" => Some(UserDirectory::Desktop),
                    "Documents" => Some(UserDirectory::Documents),
                    "Downloads" => Some(UserDirectory::Downloads),
                    "Pictures" => Some(UserDirectory::Pictures),
                    "Music" => Some(UserDirectory::Music),
                    "Videos" => Some(UserDirectory::Videos),
                    _ => None,
                };
                if let Some(directory) = directory {
                    explorer_platform::NativePlatform::default()
                        .directory(directory)
                        .map_err(failure)?
                } else {
                    explorer_platform::from_path(std::path::Path::new(&request.location))
                }
            };
            let native = explorer_platform::to_path(&root).map_err(|_| invalid())?;
            if !explorer_platform::paths::valid_root(&native) || native.as_os_str().len() > 65536 {
                return Err(invalid());
            }
            use explorer_application::platform::{PlatformError, PlatformErrorKind};
            let backend = engine.provider();
            let info = backend.provider_info(&root).map_err(failure)?;
            if !info.capabilities.list {
                let kind = if !backend.inspect(&root).map_err(failure)?.resident() {
                    PlatformErrorKind::Syncing
                } else {
                    PlatformErrorKind::Unsupported
                };
                return Err(failure(PlatformError::new(kind, "list")));
            }
            let identity = backend.inspect(&root).map_err(failure)?.object_id;
            if token.load(Ordering::Acquire) {
                return Err(super::api_error(AppError::Cancelled));
            }
            let lease = if info.capabilities.watch {
                registry
                    .register(&native)
                    .ok_or_else(|| super::api_error(AppError::Busy))?
            } else {
                Default::default()
            };
            let provider = Some(describe(info));
            if token.load(Ordering::Acquire) {
                return Err(super::api_error(AppError::Cancelled));
            }
            let scan = engine
                .start_snapshot(
                    root.clone(),
                    DirectoryOptions {
                        sort,
                        group,
                        descending: request.descending,
                        case_sensitive: false,
                        include_hidden: request.include_hidden,
                        directories_first: request.folders_first,
                        name_contains: (!request.query.is_empty()).then_some(request.query),
                        ..Default::default()
                    },
                    token.clone(),
                )
                .map_err(|_| super::api_error(AppError::Busy))?;
            let deadline = Instant::now() + Duration::from_secs(30);
            loop {
                let _ = scan.recv_timeout(Duration::from_millis(10));
                if let Some(result) = scan.completion() {
                    let summary = result.map_err(failure)?;
                    if token.load(Ordering::Acquire) {
                        engine.release(scan.id);
                        return Err(super::api_error(AppError::Cancelled));
                    }
                    if summary.root_metadata.object_id != identity {
                        engine.release(scan.id);
                        return Err(failure(PlatformError::new(
                            PlatformErrorKind::Unavailable,
                            "list",
                        )));
                    }
                    break;
                }
                if token.load(Ordering::Acquire) || Instant::now() > deadline {
                    scan.cancel();
                    // Publication may have raced the preceding completion check.
                    engine.release(scan.id);
                    return Err(super::api_error(AppError::Cancelled));
                }
            }
            let id = scan.id;
            let mut entries = cache.0.lock().map_err(|_| invalid())?;
            let retired = if entries.len() >= 4 {
                entries.pop_front()
            } else {
                None
            };
            entries.push_back(BrowseRoot {
                provider: provider.clone(),
                search_watch: Default::default(),
                lease,
                id,
                owner,
                path: root.clone(),
                identity,
            });
            drop(entries);
            if let Some(old) = retired {
                engine.release(old.id);
                // Watcher teardown may wait for a provider. Never hold the roots lock here.
                drop(old);
            }
            (id, root, provider)
        };
        let page = engine
            .page_at(id, request.offset, 256)
            .map_err(|_| super::api_error(AppError::Internal))?;
        let native = explorer_platform::to_path(&root).map_err(|_| invalid())?;
        let entries = page
            .entries
            .into_iter()
            .map(|entry| {
                let name = explorer_application::filesystem::display_name(&entry.name);
                let child = explorer_platform::to_path(&entry.name)
                    .map(|name| native.join(name))
                    .map(|path| explorer_platform::from_path(&path))
                    .map(encode)
                    .unwrap_or_else(|_| encode(root.clone()));
                let meta = entry.metadata.as_ref().ok();
                use explorer_application::filesystem::CloudStatus;
                use explorer_contracts::CloudReview;
                BrowseEntry {
                    cloud_review: meta.filter(|m| m.cloud_reviewable()).and_then(|m| {
                        match m.cloud_status {
                            Some(CloudStatus::ICloudCurrent) => Some(CloudReview::Finder),
                            Some(CloudStatus::WindowsCurrent) => Some(CloudReview::Explorer),
                            _ => None,
                        }
                    }),
                    availability: Some({
                        use explorer_application::platform::Knowledge;
                        use explorer_contracts::Availability::*;
                        match meta {
                            Some(m) if m.cloud_status == Some(CloudStatus::Error) => SyncError,
                            Some(m) if m.syncing => Syncing,
                            Some(m) if m.cloud_placeholder == Knowledge::Yes => CloudOnly,
                            Some(m)
                                if m.resident() && m.cloud_status == Some(CloudStatus::Pinned) =>
                            {
                                Pinned
                            }
                            Some(m) if m.resident() => Local,
                            _ => Unknown,
                        }
                    }),
                    id: format!("{}:{}", id, entry.id.ordinal),
                    name,
                    path: child,
                    kind: meta
                        .map(|m| {
                            use explorer_application::platform::Knowledge;
                            if m.application_bundle == Knowledge::Yes {
                                "Application".into()
                            } else if m.kind
                                == explorer_application::filesystem::FileKind::Directory
                                && m.package == Knowledge::Yes
                            {
                                "Package".into()
                            } else {
                                format!("{:?}", m.kind)
                            }
                        })
                        .unwrap_or_else(|| "Unknown".into()),
                    bytes: meta.and_then(|m| m.logical_size).map(|n| n.to_string()),
                    modified: meta.and_then(|m| m.modified).map(|t| t.seconds),
                    created: meta.and_then(|m| m.created).map(|t| t.seconds),
                    read_only: meta.map(|m| m.permissions.read_only),
                    permissions: meta
                        .and_then(|m| m.permissions.unix_mode)
                        .map(|mode| format!("{:04o}", mode & 0o7777)),
                    error: entry.metadata.err().map(|e| e.to_string()),
                }
            })
            .collect();
        Ok(BrowsePage {
            provider,
            snapshot: id.to_string(),
            location: native.to_string_lossy().into_owned(),
            path: encode(root),
            parent: native
                .parent()
                .map(explorer_platform::from_path)
                .map(encode),
            entries,
            offset: request.offset,
            total: page.summary.entries,
            partial: page.summary.truncated || page.summary.error_count > 0,
            errors: page.summary.error_count.to_string(),
        })
    })
    .await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn idle_shutdown_rechecks_both_worker_groups_before_stopping() {
        let drain = Drain::default();
        let lease = drain.enter().unwrap();
        assert!(drain.busy());
        assert!(!drain.try_stop_idle(|| panic!("must leave scheduler open")));
        drop(lease);
        assert!(!drain.try_stop_idle(|| false));
        assert!(drain.enter().is_some());
        assert!(drain.try_stop_idle(|| true));
        assert!(drain.enter().is_none());
    }

    #[test]
    fn shutdown_stops_queued_admission_and_drains_workers() {
        let state = BrowseState::default();
        let token = state.admit(("main".into(), "q".into()), false).unwrap();
        let lease = state.2.enter().unwrap();
        state.2.stop();
        state.cancel_owner(None);
        assert!(token.load(Ordering::Acquire));
        assert!(state.2.enter().is_none());
        assert!(state.admit(("main".into(), "b".into()), false).is_err());
        drop(lease);
        state.2.wait();
    }

    #[test]
    fn timed_out_mounts_leave_room_for_home_and_cached_pages() {
        let cache = BrowseState::default();
        let key = |name: &str| ("main".to_owned(), name.to_owned());
        let a = cache.admit(key("a"), false).unwrap();
        let b = cache.admit(key("b"), false).unwrap();
        assert!(cache.admit(key("home"), false).is_err());
        assert!(cache.admit(key("page"), true).is_ok());
        a.store(true, Ordering::Release);
        b.store(true, Ordering::Release);
        assert!(cache.admit(key("home"), false).is_ok());
        let c = cache.admit(key("c"), false).unwrap();
        c.store(true, Ordering::Release);
        assert!(cache.admit(key("d"), false).is_err());
    }
}
