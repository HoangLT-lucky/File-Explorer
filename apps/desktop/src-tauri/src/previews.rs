//! Snapshot-scoped preview broker. Only PNG and validated media leave via the scheme.
pub(crate) mod image;
pub mod sidecar;
use crate::{
    api_error,
    browsing::BrowseState,
    thumbnails::{reserve_volume, resolve, version},
};
use explorer_application::{
    AppError,
    filesystem::{FileKind, FilesystemEngine},
    jobs::{JobContext, JobId, JobKind, JobManager, JobSpec, Priority, ResourceClass, Step},
    preview::{Content, Failure, Input, Result as PreviewResult},
    validate_request,
};
use explorer_contracts::{ApiError, FoundationRequest, PreviewRequest, PreviewView};
use explorer_platform::{preview, thumbnail::open_source};
use std::{
    collections::HashMap,
    fs::File,
    io::{Read, Seek, SeekFrom},
    sync::{
        Arc, Mutex,
        atomic::{AtomicUsize, Ordering},
        mpsc,
    },
    time::{Duration, Instant},
};
use tauri::{
    Manager, State, WebviewWindow,
    http::{self, StatusCode, header},
};

type Key = (String, String);
enum Slot {
    Pending(JobId),
    Ready(Instant, Arc<Resource>),
}
struct Resource {
    target: Target,
    observed: Vec<u8>,
    data: Data,
}
impl Resource {
    fn ttl(&self) -> Duration {
        Duration::from_secs(match self.data {
            Data::Png(_) => 30,
            Data::Media(_) => 1800,
        })
    }
}
impl Slot {
    fn bytes(&self) -> usize {
        if let Slot::Ready(_, r) = self
            && let Data::Png(png) = &r.data
        {
            return png.len();
        }
        0
    }
}

enum Data {
    Png(Vec<u8>),
    Media(&'static str),
}

#[derive(Default)]
pub struct Previews {
    decoder: preview::worker::ImageWorker,
    slots: Mutex<HashMap<Key, Slot>>,
    reads: AtomicUsize,
}
impl Previews {
    pub fn close(&self, owner: &str, jobs: &JobManager) {
        if let Ok(mut slots) = self.slots.lock() {
            slots.retain(|(window, _), slot| {
                if window != owner {
                    return true;
                }
                if let Slot::Pending(id) = slot {
                    let _ = jobs.cancel(*id);
                }
                false
            });
        }
    }
}

#[derive(Clone)]
struct Target {
    owner: String,
    snapshot: u64,
    index: usize,
}
impl Target {
    fn open(
        &self,
        app: &tauri::AppHandle,
        job: Option<&JobContext>,
    ) -> PreviewResult<(File, String)> {
        let source = resolve(
            &app.state::<Arc<BrowseState>>(),
            &app.state::<Arc<FilesystemEngine>>(),
            &self.owner,
            self.snapshot,
            self.index,
        )
        .ok_or(Failure::Changed)?;
        if let Some(context) = job {
            context.describe_source(&source.entry.name);
        }
        let meta = source.entry.metadata.map_err(|_| Failure::Unavailable)?;
        if meta.kind != FileKind::File || !meta.resident() {
            return Err(Failure::Unavailable);
        }
        let leaf = explorer_platform::to_path(&source.entry.name).map_err(|_| Failure::Invalid)?;
        let extension = leaf
            .extension()
            .and_then(|x| x.to_str())
            .filter(|x| x.len() <= 16 && x.bytes().all(|c| c.is_ascii_alphanumeric()))
            .ok_or(Failure::Unsupported)?
            .to_ascii_lowercase();
        preview::detect(&extension)?;
        let file = open_source(
            &source.root,
            &leaf,
            source.root_id,
            meta.object_id.ok_or(Failure::Unavailable)?,
        )
        .map_err(|_| Failure::Changed)?;
        let stat = file.metadata()?;
        if !preview::matches_snapshot(&leaf, &stat, &meta) {
            return Err(Failure::Changed);
        }
        Ok((file, extension))
    }
    fn current(&self, app: &tauri::AppHandle, observed: &[u8]) -> PreviewResult<File> {
        let (file, _) = self.open(app, None)?;
        if version(&file).as_deref() != Some(observed) {
            return Err(Failure::Changed);
        }
        Ok(file)
    }
    fn generate(
        &self,
        app: &tauri::AppHandle,
        page: u32,
        image: Option<&explorer_contracts::ImageRequest>,
        job: &JobContext,
    ) -> PreviewResult<(PreviewView, Option<Resource>)> {
        let cancelled = &|| job.cancellation.is_cancelled();
        let (mut file, extension) = self.open(app, Some(job))?;
        let observed = version(&file).ok_or(Failure::Unavailable)?;
        let provider = preview::detect(&extension)?;
        let caps = provider.capabilities();
        let (content, info) = if let Some(request) = image {
            if caps.kind != "image" || page != 1 {
                return Err(Failure::Invalid);
            }
            image::render(
                &app.state::<Arc<Previews>>().decoder,
                file,
                &extension,
                request,
                cancelled,
            )?
        } else {
            (
                provider.generate(&mut Input {
                    file: &mut file,
                    extension: &extension,
                    page,
                    cancelled,
                })?,
                None,
            )
        };
        self.current(app, &observed)?;
        let mut view = PreviewView {
            image: info,
            kind: if image.is_some_and(|r| r.metadata_only) {
                "properties"
            } else {
                caps.kind
            }
            .into(),
            extension,
            searchable: caps.searchable,
            zoom: caps.zoom,
            playback: caps.playback,
            pages: 1,
            text: None,
            rows: None,
            error: None,
        };
        let data = match content {
            Content::Properties => None,
            Content::Text(s) => {
                view.text = Some(s);
                None
            }
            Content::Table(rows) => {
                view.rows = Some(rows);
                None
            }
            Content::Bitmap { pages, png } => {
                view.pages = pages;
                Some(Data::Png(png))
            }
            Content::Playback(mime) => Some(Data::Media(mime)),
        };
        Ok((
            view,
            data.map(|data| Resource {
                target: self.clone(),
                observed,
                data,
            }),
        ))
    }
}
fn fallback(error: Failure) -> PreviewView {
    let message = match error {
        Failure::Unsupported => "No safe preview is available for this format.",
        Failure::Invalid => "This file is damaged or uses an unsupported encoding.",
        Failure::Limit => "This file exceeds the preview limits.",
        Failure::Cancelled => "Preview cancelled or timed out.",
        Failure::Changed => "The file changed or is no longer available. Refresh the folder.",
        Failure::Unavailable => {
            "Preview unavailable. The file may be restricted, damaged, or require another codec."
        }
    };
    PreviewView {
        image: None,
        kind: "properties".into(),
        extension: String::new(),
        searchable: false,
        zoom: false,
        playback: false,
        pages: 0,
        text: None,
        rows: None,
        error: Some(message.into()),
    }
}

#[tauri::command]
pub async fn preview_request(
    window: WebviewWindow,
    request: PreviewRequest,
    jobs: State<'_, Arc<JobManager>>,
    state: State<'_, Arc<Previews>>,
) -> Result<PreviewView, ApiError> {
    validate_request(window.label(), request.version, &request.request_id).map_err(api_error)?;
    if request.index > 200000 || !(1..=100000).contains(&request.page) {
        return Err(api_error(AppError::InvalidRequest));
    }
    let target = Target {
        owner: window.label().into(),
        snapshot: request
            .snapshot
            .parse()
            .map_err(|_| api_error(AppError::InvalidRequest))?,
        index: request.index,
    };
    let key = (target.owner.clone(), request.request_id);
    let jobs = jobs.inner().clone();
    let state = state.inner().clone();
    let app = window.app_handle().clone();
    let (send, receive) = mpsc::sync_channel(1);
    let mut spec = JobSpec::new(JobKind::Preview);
    spec.discardable = true;
    spec.priority = if request
        .image
        .as_ref()
        .is_some_and(|r| r.prefetch || r.metadata_only)
    {
        // One speculative decoder leaves a CPU and disk slot for visible work.
        spec.resources.push(ResourceClass::Memory);
        Priority::Background
    } else {
        Priority::Interactive
    };
    spec.memory_bytes = if request.image.as_ref().is_some_and(|r| r.full_raw) {
        // Occupy the entire scheduler pool. The opt-in sensor worker has a
        // separate higher footprint ceiling and must run alone.
        explorer_application::jobs::Limits::default().memory_bytes
    } else {
        preview::worker::DECODER_BUDGET
    };
    let id = {
        let mut slots = state
            .slots
            .lock()
            .map_err(|_| api_error(AppError::Internal))?;
        slots.retain(|_, slot| match slot {
            Slot::Ready(at, r) => at.elapsed() < r.ttl(),
            Slot::Pending(_) => true,
        });
        if slots.len() >= 12 || slots.contains_key(&key) {
            return Err(api_error(AppError::Busy));
        }
        let id = jobs
            .submit(spec, move |context: &JobContext| {
                if !reserve_volume(
                    context,
                    &app.state::<Arc<BrowseState>>(),
                    &target.owner,
                    target.snapshot,
                )? {
                    return Ok(Step::Yield);
                }
                let result = target.generate(&app, request.page, request.image.as_ref(), context);
                let _ = send.send(if context.cancellation.is_cancelled() {
                    Err(Failure::Cancelled)
                } else {
                    result
                });
                Ok(Step::Complete)
            })
            .map_err(api_error)?;
        slots.insert(key.clone(), Slot::Pending(id));
        id
    };
    tauri::async_runtime::spawn_blocking(move || {
        let result = receive
            .recv_timeout(Duration::from_secs(10))
            .unwrap_or_else(|_| {
                let _ = jobs.cancel(id);
                Err(Failure::Cancelled)
            });
        let mut slots = state
            .slots
            .lock()
            .map_err(|_| api_error(AppError::Internal))?;
        if !matches!(slots.get(&key), Some(Slot::Pending(active)) if *active == id) {
            return Err(api_error(AppError::Cancelled));
        }
        slots.remove(&key);
        match result {
            Err(error) => Ok(fallback(error)),
            Ok((view, resource)) => {
                if let Some(r) = resource {
                    let slot = Slot::Ready(Instant::now(), Arc::new(r));
                    if slots.values().map(Slot::bytes).sum::<usize>() + slot.bytes()
                        > 32 * 1024 * 1024
                    {
                        return Err(api_error(AppError::Busy));
                    }
                    slots.insert(key, slot);
                }
                Ok(view)
            }
        }
    })
    .await
    .map_err(|_| api_error(AppError::Internal))?
}

#[tauri::command]
pub fn cancel_preview(
    window: WebviewWindow,
    request: FoundationRequest,
    jobs: State<'_, Arc<JobManager>>,
    state: State<'_, Arc<Previews>>,
) -> Result<(), ApiError> {
    validate_request(window.label(), request.version, &request.request_id).map_err(api_error)?;
    if let Some(Slot::Pending(id)) = state
        .slots
        .lock()
        .map_err(|_| api_error(AppError::Internal))?
        .remove(&(window.label().into(), request.request_id))
    {
        let _ = jobs.cancel(id);
    }
    Ok(())
}

const CHUNK: u64 = 2 * 1024 * 1024;
fn range(value: Option<&str>, len: u64) -> Option<(u64, u64)> {
    if len == 0 {
        return None;
    }
    let (start, end) = value
        .unwrap_or("bytes=0-")
        .strip_prefix("bytes=")?
        .split_once('-')?;
    let (first, last) = if start.is_empty() {
        (
            len.saturating_sub(end.parse::<u64>().ok()?.min(CHUNK)),
            len - 1,
        )
    } else {
        let first = start.parse::<u64>().ok()?;
        let last = if end.is_empty() {
            len - 1
        } else {
            end.parse::<u64>().ok()?.min(len - 1)
        };
        (first, last.min(first.saturating_add(CHUNK - 1)))
    };
    (first <= last).then_some((first, last))
}
type Response = http::Response<Vec<u8>>;
fn empty(status: StatusCode) -> Response {
    http::Response::builder()
        .status(status)
        .body(vec![])
        .unwrap()
}
fn serve(app: &tauri::AppHandle, owner: String, req: http::Request<Vec<u8>>) -> Option<Response> {
    if !matches!(req.method(), &http::Method::GET | &http::Method::HEAD)
        || req.uri().query().is_some()
    {
        return None;
    }
    let key = req.uri().path().strip_prefix('/')?;
    validate_request(&owner, 1, key).ok()?;
    let key = (owner, key.to_owned());
    let state = app.state::<Arc<Previews>>();
    let resource = {
        let mut slots = state.slots.lock().ok()?;
        let Slot::Ready(at, r) = slots.get_mut(&key)? else {
            return None;
        };
        if at.elapsed() >= r.ttl() {
            slots.remove(&key);
            return None;
        }
        *at = Instant::now();
        let resource = r.clone();
        if matches!(resource.data, Data::Png(_)) && req.method() == http::Method::GET {
            slots.remove(&key);
        }
        resource
    };
    let mut file = resource.target.current(app, &resource.observed).ok()?;
    let response = http::Response::builder()
        .header(header::CACHE_CONTROL, "no-store")
        .header("Content-Security-Policy", "default-src 'none'; sandbox")
        .header("X-Content-Type-Options", "nosniff");
    let head = req.method() == http::Method::HEAD;
    match &resource.data {
        Data::Png(png) => response
            .header(header::CONTENT_TYPE, "image/png")
            .header(header::CONTENT_LENGTH, png.len())
            .body(if head { vec![] } else { png.clone() })
            .ok(),
        Data::Media(mime) => {
            let len = file.metadata().ok()?.len();
            let mut response = response
                .header(header::CONTENT_TYPE, *mime)
                .header(header::ACCEPT_RANGES, "bytes");
            if head {
                return response
                    .header(header::CONTENT_LENGTH, len)
                    .body(vec![])
                    .ok();
            }
            let requested = req.headers().get(header::RANGE);
            let Some((first, last)) = range(requested.and_then(|v| v.to_str().ok()), len) else {
                return response
                    .status(416)
                    .header(header::CONTENT_RANGE, format!("bytes */{len}"))
                    .body(vec![])
                    .ok();
            };
            if requested.is_some() || last + 1 < len {
                response = response
                    .status(206)
                    .header(header::CONTENT_RANGE, format!("bytes {first}-{last}/{len}"));
            }
            let mut bytes = vec![0; (last - first + 1) as usize];
            file.seek(SeekFrom::Start(first)).ok()?;
            file.read_exact(&mut bytes).ok()?;
            if version(&file)? != resource.observed || !state.slots.lock().ok()?.contains_key(&key)
            {
                return None;
            }
            response
                .header(header::CONTENT_LENGTH, bytes.len())
                .body(bytes)
                .ok()
        }
    }
}
pub fn protocol(
    app: tauri::AppHandle,
    owner: String,
    req: http::Request<Vec<u8>>,
    responder: tauri::UriSchemeResponder,
) {
    let state = app.state::<Arc<Previews>>().inner().clone();
    if state.reads.fetch_add(1, Ordering::Relaxed) >= 6 {
        state.reads.fetch_sub(1, Ordering::Relaxed);
        responder.respond(empty(StatusCode::SERVICE_UNAVAILABLE));
        return;
    }
    tauri::async_runtime::spawn_blocking(move || {
        let response = serve(&app, owner, req).unwrap_or_else(|| empty(StatusCode::NOT_FOUND));
        state.reads.fetch_sub(1, Ordering::Relaxed);
        responder.respond(response);
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn media_ranges_are_single_bounded_and_inclusive() {
        assert_eq!(range(Some("bytes=0-1"), 12), Some((0, 1)));
        assert_eq!(range(Some("bytes=-5"), 12), Some((7, 11)));
        assert_eq!(range(Some("bytes=8-"), 12), Some((8, 11)));
        assert_eq!(range(None, CHUNK * 10), Some((0, CHUNK - 1)));
        for invalid in [
            "bytes=12-",
            "bytes=2-1",
            "bytes=-0",
            "bytes=0-2,7-8",
            "bytes=18446744073709551615-",
        ] {
            assert_eq!(range(Some(invalid), 12), None);
        }
    }
}
