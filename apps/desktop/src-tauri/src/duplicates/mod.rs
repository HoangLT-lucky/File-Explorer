//! Only an owned live browse snapshot and server-side group indices cross this boundary.
pub mod cleanup;
mod source;
use crate::{
    api_error, browsing::BrowseState, operations::Operations, thumbnails::ThumbnailResources,
};
use explorer_application::{
    AppError,
    duplicates::{self as engine, CHANGED, Kind, Report, Rules, Source},
    search::{Policy, Result as ScanResult},
    validate_request,
};
use explorer_contracts::{
    ApiError, DuplicateAction, DuplicateItem, DuplicatePage, DuplicateRequest, FoundationRequest,
};
use explorer_platform::{search::Scope, to_path};
use source::Folder;
use std::{
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, AtomicU64, Ordering},
    },
    time::{Duration, Instant},
};
use tauri::{State, WebviewWindow, ipc::Channel};

const EXPIRED: &str = "Comparison expired. Scan the folder again.";
static NEXT: AtomicU64 = AtomicU64::new(1);
fn token() -> String {
    format!("dup-{}", NEXT.fetch_add(1, Ordering::Relaxed))
}
struct Proposal {
    id: String,
    created: Instant,
    group: usize,
    left: usize,
    right: usize,
}
type ActivityProbe = fn() -> explorer_application::cleanup::activity::Activity;
fn check_before_trash(probe: ActivityProbe, cancel: &dyn Fn() -> bool) -> ScanResult<()> {
    probe().check()?;
    if cancel() {
        return Err("Cancelled.");
    }
    Ok(())
}
struct Session {
    activity: ActivityProbe,
    owner: String,
    snapshot: u64,
    id: String,
    folder: Folder,
    report: Report,
    proposal: Option<Proposal>,
}
struct Running {
    owner: String,
    id: String,
    stop: Arc<AtomicBool>,
    cleanup_pause: Option<(u64, Arc<AtomicBool>)>,
}
#[derive(Default)]
pub struct Service {
    pub(crate) archive: Mutex<Option<crate::archives::Session>>,
    active: Mutex<Option<Running>>,
    session: Mutex<Option<Session>>,
    cleanup: Mutex<Option<cleanup::Review>>,
}
struct Guard(Arc<Service>);
impl Drop for Guard {
    fn drop(&mut self) {
        if let Ok(mut active) = self.0.active.lock() {
            *active = None;
        }
    }
}
#[tauri::command]
pub fn cancel_duplicates(
    window: WebviewWindow,
    service: State<'_, Arc<Service>>,
    request: FoundationRequest,
) -> Result<(), ApiError> {
    validate_request(window.label(), request.version, &request.request_id).map_err(api_error)?;
    if let Ok(active) = service.active.lock()
        && let Some(job) = active.as_ref()
        && job.owner == window.label()
        && job.id == request.request_id
    {
        job.stop.store(true, Ordering::Release);
    }
    Ok(())
}
struct View<'a> {
    resources: &'a ThumbnailResources,
    cancel: &'a dyn Fn() -> bool,
    preview: bool,
}
impl Session {
    fn page(
        &mut self,
        group: usize,
        left: usize,
        right: usize,
        view: View<'_>,
    ) -> ScanResult<DuplicatePage> {
        self.proposal = None;
        let report = &self.report;
        let mut page = DuplicatePage {
            scan: self.id.clone(),
            group,
            visited: report.files.len(),
            skipped: report.skipped,
            sampled: report.sampled,
            hashed: report.hashed,
            ..Default::default()
        };
        for g in &report.groups {
            match g.kind {
                Kind::Exact => page.exact += 1,
                Kind::Similar => page.similar += 1,
                Kind::Name => page.name += 1,
                Kind::Links => page.links += 1,
            }
        }
        if report.groups.is_empty() {
            return Ok(page);
        }
        let (a, b) = report.pair(group, left, right)?;
        let g = &report.groups[group];
        page.members = g.members.len();
        page.distance = g.distance;
        for (index, i) in [(left, a), (right, b)] {
            let file = &report.files[i];
            let mut item = DuplicateItem {
                index,
                path: file.path.clone(),
                bytes: file.size.to_string(),
                modified: file.modified.seconds,
                links: file.links,
                dimensions: report
                    .photos
                    .get(&i)
                    .map(|p| format!("{} × {}", p.width, p.height)),
                picture: None,
                excerpt: None,
            };
            if view.preview {
                if Folder::image(file) {
                    if let Ok((png, w, h)) = self.folder.raster(file, view.cancel) {
                        item.dimensions = Some(format!("{w} × {h}"));
                        item.picture =
                            view.resources
                                .publish(&self.owner, self.snapshot, token(), png);
                    }
                } else {
                    item.excerpt = self.folder.excerpt(file).ok();
                }
            }
            self.folder.check(file)?;
            page.pair.push(item);
        }
        if (view.cancel)() {
            return Err("Cancelled.");
        }
        if g.kind == Kind::Exact {
            if let Err(reason) = explorer_application::cleanup_safety::keeper(&report.files[a])
                .and_then(|_| self.folder.scope.check_removal(&report.files[b]))
                .and_then(|_| (self.activity)().check())
            {
                page.blocked_reason = Some(reason.into());
                return Ok(page);
            }
            let id = token();
            page.proposal = Some(id.clone());
            self.proposal = Some(Proposal {
                id,
                created: Instant::now(),
                group,
                left,
                right,
            });
        }
        Ok(page)
    }
    fn trash(
        &mut self,
        proposal: &str,
        confirmation: &str,
        ops: &Operations,
        cancel: &dyn Fn() -> bool,
    ) -> ScanResult<DuplicatePage> {
        let p = self.proposal.take().ok_or(EXPIRED)?;
        if confirmation != "TRASH"
            || p.id != proposal
            || p.created.elapsed() > Duration::from_secs(600)
            || cancel()
        {
            return Err(EXPIRED);
        }
        let (_, b) = self.report.pair(p.group, p.left, p.right)?;
        let file = &self.report.files[b];
        self.folder.check(file)?;
        (self.activity)().check()?;
        ops.trash_verified(&self.owner, &self.folder.scope, file, "dup", &|| {
            self.report
                .revalidate(&self.folder, p.group, p.left, p.right, cancel)
                .and_then(|_| check_before_trash(self.activity, cancel))
                .map_err(std::io::Error::other)
        })
        .map_err(
            |_| "Could not verify or move this copy to Trash. Check storage and scan again.",
        )?;
        Ok(DuplicatePage {
            trashed: true,
            ..Default::default()
        })
    }
}
pub(crate) struct Context<'a> {
    pub(crate) owner: String,
    pub(crate) snapshot: u64,
    pub(crate) path: explorer_application::platform::NativePath,
    pub(crate) identity: explorer_application::filesystem::ObjectId,
    pub(crate) service: &'a Service,
    pub(crate) cancel: &'a dyn Fn() -> bool,
    pub(crate) stage: &'a dyn Fn(&str),
}

// Keep one expensive folder or archive job running across workspaces.
pub(crate) async fn scoped<T: Send + 'static>(
    owner: String,
    browse: State<'_, Arc<BrowseState>>,
    service: State<'_, Arc<Service>>,
    snapshot: String,
    request_id: String,
    progress: Channel<String>,
    work: impl FnOnce(Context<'_>) -> ScanResult<T> + Send + 'static,
) -> Result<T, ApiError> {
    let invalid = || api_error(AppError::InvalidRequest);
    let snapshot = snapshot.parse::<u64>().map_err(|_| invalid())?;
    let (path, identity, lease) = browse
        .0
        .lock()
        .map_err(|_| invalid())?
        .iter()
        .find(|r| r.owner == owner && r.id == snapshot)
        .and_then(|r| Some((r.path.clone(), r.identity?, Arc::downgrade(&r.search_watch))))
        .ok_or_else(|| api_error(AppError::Forbidden))?;
    let stop = Arc::new(AtomicBool::new(false));
    {
        let mut active = service.active.lock().map_err(|_| invalid())?;
        if active.is_some() {
            return Err(api_error(AppError::Busy));
        }
        *active = Some(Running {
            owner: owner.clone(),
            id: request_id,
            stop: stop.clone(),
            cleanup_pause: None,
        });
    }
    let drain = browse.2.clone();
    let guard = Guard(service.inner().clone());
    tauri::async_runtime::spawn_blocking(move || {
        let _worker = drain
            .enter()
            .ok_or_else(|| api_error(AppError::Cancelled))?;
        let cancel =
            || drain.stopped() || stop.load(Ordering::Acquire) || lease.strong_count() == 0;
        let stage = |name: &str| {
            if progress.send(name.into()).is_err() {
                stop.store(true, Ordering::Release);
            }
        };
        if cancel() {
            return Err(api_error(AppError::Cancelled));
        }
        work(Context {
            owner,
            snapshot,
            path,
            identity,
            service: &guard.0,
            cancel: &cancel,
            stage: &stage,
        })
        .map_err(|message| ApiError {
            message: message.into(),
            ..api_error(if cancel() {
                AppError::Cancelled
            } else {
                AppError::InvalidRequest
            })
        })
    })
    .await
    .map_err(|_| api_error(AppError::Internal))?
}
#[tauri::command]
pub async fn duplicates(
    window: WebviewWindow,
    browse: State<'_, Arc<BrowseState>>,
    service: State<'_, Arc<Service>>,
    operations: State<'_, Arc<Operations>>,
    resources: State<'_, Arc<ThumbnailResources>>,
    request: DuplicateRequest,
    progress: Channel<String>,
) -> Result<DuplicatePage, ApiError> {
    let owner = window.label().to_string();
    validate_request(&owner, request.version, &request.request_id).map_err(api_error)?;
    let ops = operations.inner().clone();
    let resources = resources.inner().clone();
    scoped(
        owner,
        browse,
        service,
        request.snapshot,
        request.request_id,
        progress,
        move |Context {
                  owner,
                  snapshot,
                  path,
                  identity,
                  service,
                  cancel,
                  stage,
              }| {
            let mut slot = service.session.lock().map_err(|_| EXPIRED)?;
            let view = |preview| View {
                resources: &resources,
                cancel,
                preview,
            };
            if cancel() {
                return Err(EXPIRED);
            }
            match request.action {
                DuplicateAction::Scan {
                    exclusions,
                    threshold,
                    folder,
                    format,
                    oldest,
                    resolution,
                } => {
                    if threshold.is_some_and(|t| t > 16) || folder.len() > 4096 || format.len() > 32
                    {
                        return Err("Invalid scan options.");
                    }
                    let policy = Policy::new(exclusions, false)?;
                    let root = to_path(&path).map_err(|_| CHANGED)?;
                    let folder_source = Folder::new(Scope::new(&root, identity, policy)?);
                    *slot = None;
                    stage("Reading folder");
                    let (files, skipped) = folder_source.list(cancel)?;
                    let rules = Rules {
                        folder: folder.trim_matches('/').into(),
                        format: format.trim_start_matches('.').into(),
                        oldest,
                        resolution,
                    };
                    let mut report =
                        engine::scan(&folder_source, files, threshold, &rules, cancel, stage)?;
                    report.skipped += skipped;
                    folder_source.scope.check()?;
                    let session = slot.insert(Session {
                        activity: explorer_platform::cleanup_activity::sample,
                        owner,
                        snapshot,
                        id: token(),
                        folder: folder_source,
                        report,
                        proposal: None,
                    });
                    session.page(0, 0, 1, view(false))
                }
                action => {
                    let session = slot
                        .as_mut()
                        .filter(|s| s.snapshot == snapshot && s.owner == owner)
                        .ok_or(EXPIRED)?;
                    session.folder.scope.check()?;
                    match action {
                        DuplicateAction::Compare {
                            scan,
                            group,
                            left,
                            right,
                            preview,
                        } if session.id == scan => session.page(group, left, right, view(preview)),
                        DuplicateAction::Trash {
                            scan,
                            proposal,
                            confirmation,
                        } if session.id == scan => {
                            let result = session.trash(&proposal, &confirmation, &ops, cancel);
                            *slot = None;
                            result
                        }
                        _ => Err(EXPIRED),
                    }
                }
            }
        },
    )
    .await
}

#[cfg(test)]
mod tests;
