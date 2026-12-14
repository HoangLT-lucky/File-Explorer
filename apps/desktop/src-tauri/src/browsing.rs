//! Bounded snapshot bridge to the existing filesystem engine. No synthetic fallback.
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
        atomic::{AtomicBool, AtomicUsize, Ordering},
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
    pub identity: Option<explorer_application::filesystem::ObjectId>,
}
#[derive(Default)]
pub struct BrowseState(
    pub Mutex<VecDeque<BrowseRoot>>,
    Mutex<HashMap<String, Arc<AtomicBool>>>,
);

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
        .get(&request.request_id)
    {
        token.store(true, Ordering::Release);
    }
    Ok(())
}
#[tauri::command]
pub fn release_browse(
    window: WebviewWindow,
    engine: State<'_, Arc<FilesystemEngine>>,
    cache: State<'_, Arc<BrowseState>>,
    request: explorer_contracts::FoundationRequest,
) -> Result<(), ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    let id = request.request_id.parse::<u64>().map_err(|_| invalid())?;
    let mut roots = cache.0.lock().map_err(|_| invalid())?;
    if let Some(index) = roots
        .iter()
        .position(|r| r.id == id && r.owner == window.label())
    {
        roots.remove(index);
        engine.release(id);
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
    if request.location.len() > 4096 || request.query.len() > 1024 || request.offset > 200_000 {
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
    static ACTIVE: AtomicUsize = AtomicUsize::new(0);
    if ACTIVE
        .try_update(Ordering::AcqRel, Ordering::Acquire, |n| {
            (n < 2).then_some(n + 1)
        })
        .is_err()
    {
        return Err(super::api_error(AppError::Busy));
    }
    let registry = registry.inner().clone();
    let owner = window.label().to_owned();
    let engine = engine.inner().clone();
    let cache = cache.inner().clone();
    let token = Arc::new(AtomicBool::new(false));
    cache
        .1
        .lock()
        .map_err(|_| invalid())?
        .insert(request.request_id.clone(), token.clone());
    tauri::async_runtime::spawn_blocking(move || {
        struct Guard(Arc<BrowseState>, String);
        impl Drop for Guard {
            fn drop(&mut self) {
                if let Ok(mut requests) = self.0.1.lock() {
                    requests.remove(&self.1);
                }
                ACTIVE.fetch_sub(1, Ordering::AcqRel);
            }
        }
        let _guard = Guard(cache.clone(), request.request_id.clone());
        let (id, root) = if let Some(snapshot) = request.snapshot {
            let id = snapshot.parse::<u64>().map_err(|_| invalid())?;
            let root = cache
                .0
                .lock()
                .map_err(|_| invalid())?
                .iter()
                .find(|r| r.id == id && r.owner == owner)
                .map(|r| r.path.clone())
                .ok_or_else(invalid)?;
            (id, root)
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
                        .map_err(|_| invalid())?
                } else {
                    explorer_platform::from_path(std::path::Path::new(&request.location))
                }
            };
            let native = explorer_platform::to_path(&root).map_err(|_| invalid())?;
            if !native.is_absolute() || native.as_os_str().len() > 65536 {
                return Err(invalid());
            }
            use explorer_application::operations::Native;
            let identity = std::fs::symlink_metadata(&native)
                .and_then(|m| explorer_platform::NativePlatform::default().identity(&native, &m))
                .ok();
            use explorer_application::filesystem::{FileKind, FilesystemProvider};
            if explorer_platform::NativePlatform::default()
                .inspect(&root)
                .map_err(|_| invalid())?
                .kind
                != FileKind::Directory
            {
                return Err(invalid());
            }
            let lease = registry
                .register(&native)
                .ok_or_else(|| super::api_error(AppError::Busy))?;
            let scan = engine
                .start(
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
                )
                .map_err(|_| super::api_error(AppError::Busy))?;
            let deadline = Instant::now() + Duration::from_secs(30);
            loop {
                let _ = scan.recv_timeout(Duration::from_millis(50));
                if let Some(result) = scan.completion() {
                    result.map_err(|_| super::api_error(AppError::Internal))?;
                    break;
                }
                if token.load(Ordering::Acquire) || Instant::now() > deadline {
                    scan.cancel();
                    return Err(super::api_error(AppError::Cancelled));
                }
            }
            let id = scan.id;
            let mut entries = cache.0.lock().map_err(|_| invalid())?;
            while entries.len() >= 4 {
                if let Some(old) = entries.pop_front() {
                    engine.release(old.id);
                }
            }
            entries.push_back(BrowseRoot {
                search_watch: Default::default(),
                lease,
                id,
                owner,
                path: root.clone(),
                identity,
            });
            (id, root)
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
                BrowseEntry {
                    id: format!("{}:{}", id, entry.id.ordinal),
                    name,
                    path: child,
                    kind: meta
                        .map(|m| format!("{:?}", m.kind))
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
    .map_err(|_| super::api_error(AppError::Internal))?
}
