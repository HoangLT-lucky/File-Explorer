//! Snapshot-authorized thumbnail jobs and local resource delivery.
use crate::browsing::BrowseState;
use explorer_application::{
    AppError,
    filesystem::{FileKind, FilesystemEngine},
    jobs::{JobContext, JobId, JobKind, JobManager, JobSpec, Priority, Step},
    validate_request,
};
use explorer_contracts::{ApiError, FoundationRequest};
use explorer_infrastructure::{
    cache::{CacheConfig, CacheLimit},
    storage::worker::{StorageHandle, StorageWorker},
    thumbnail_cache::{ThumbnailCacheKey, ThumbnailSize},
};
use explorer_platform::thumbnail;
use serde::Deserialize;
use std::{
    collections::{HashMap, VecDeque},
    fs::File,
    sync::{Arc, Mutex, mpsc},
    time::{Duration, Instant},
};
use tauri::{Manager, State, WebviewWindow, http};

pub fn cache_config() -> CacheConfig {
    CacheConfig {
        thumbnails: CacheLimit {
            entries: 4096,
            bytes: 128 * 1024 * 1024,
            ttl: Duration::from_secs(600),
        },
        disk: CacheLimit {
            entries: 60_000,
            bytes: 2 * 1024 * 1024 * 1024,
            ttl: Duration::from_secs(86400),
        },
        ..Default::default()
    }
}

const OUTPUT_LIMIT: usize = 2 * 1024 * 1024;
use explorer_platform::preview::worker::{self as decoder, DECODER_BUDGET};
type Work = (String, String);

#[derive(Default)]
pub struct ThumbnailJobs(Mutex<HashMap<Work, JobId>>);

impl ThumbnailJobs {
    pub fn close(&self, owner: &str, manager: &JobManager) {
        if let Ok(mut pending) = self.0.lock() {
            pending.retain(|(window, _), job| {
                if window != owner {
                    return true;
                }
                let _ = manager.cancel(*job);
                false
            });
        }
    }
}

const RESOURCE_BUDGET: usize = 32 * 1024 * 1024;
const RESOURCE_TTL: Duration = Duration::from_secs(30);

struct Resource {
    owner: String,
    key: String,
    snapshot: u64,
    png: Arc<[u8]>,
    created: Instant,
}

#[derive(Default)]
pub struct ThumbnailResources(Mutex<VecDeque<Resource>>);

impl ThumbnailResources {
    pub(crate) fn publish(
        &self,
        owner: &str,
        snapshot: u64,
        key: String,
        png: Vec<u8>,
    ) -> Option<String> {
        self.insert(Resource {
            owner: owner.into(),
            key: key.clone(),
            snapshot,
            png: png.into(),
            created: Instant::now(),
        })
        .then_some(key)
    }
    fn insert(&self, resource: Resource) -> bool {
        let Ok(mut slots) = self.0.lock() else {
            return false;
        };
        slots.retain(|old| {
            old.created.elapsed() < RESOURCE_TTL
                && (old.owner != resource.owner || old.key != resource.key)
        });
        let mut bytes: usize = slots.iter().map(|entry| entry.png.len()).sum();
        while slots.len() >= 256 || bytes + resource.png.len() > RESOURCE_BUDGET {
            let Some(old) = slots.pop_front() else {
                return false;
            };
            bytes -= old.png.len();
        }
        slots.push_back(resource);
        true
    }

    fn take(&self, owner: &str, key: &str) -> Option<Resource> {
        let mut slots = self.0.lock().ok()?;
        let index = slots
            .iter()
            .position(|entry| entry.owner == owner && entry.key == key)?;
        slots
            .remove(index)
            .filter(|entry| entry.created.elapsed() < RESOURCE_TTL)
    }

    pub fn close(&self, owner: &str) {
        if let Ok(mut slots) = self.0.lock() {
            slots.retain(|entry| entry.owner != owner);
        }
    }
}

pub fn protocol(
    app: &tauri::AppHandle,
    owner: &str,
    request: http::Request<Vec<u8>>,
) -> http::Response<Vec<u8>> {
    let response = || -> Option<Vec<u8>> {
        if request.method() != http::Method::GET || request.uri().query().is_some() {
            return None;
        }
        let key = request.uri().path().strip_prefix('/')?;
        validate_request(owner, 1, key).ok()?;
        let resources = app.state::<Arc<ThumbnailResources>>();
        let entry = resources.take(owner, key)?;
        let browse = app.state::<Arc<BrowseState>>();
        let live = browse
            .0
            .lock()
            .ok()?
            .iter()
            .any(|root| root.id == entry.snapshot && root.owner == owner);
        live.then(|| entry.png.to_vec())
    };
    let (status, body) = match response() {
        Some(bytes) => (http::StatusCode::OK, bytes),
        None => (http::StatusCode::NOT_FOUND, Vec::new()),
    };
    http::Response::builder()
        .status(status)
        .header(http::header::CONTENT_TYPE, "image/png")
        .header(http::header::CACHE_CONTROL, "no-store")
        .header("X-Content-Type-Options", "nosniff")
        .body(body)
        .expect("valid thumbnail response")
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Request {
    version: u8,
    request_id: String,
    snapshot: String,
    index: usize,
    pixels: u16,
    prefetch: bool,
}

pub(crate) struct Source {
    pub root: std::path::PathBuf,
    pub root_id: explorer_application::filesystem::ObjectId,
    pub entry: explorer_application::filesystem::DirectoryEntry,
}

// Scheduling hint only. Each decoder must still resolve and verify the
// authorized snapshot after admission, including after a yield.
pub(crate) fn reserve_volume(
    context: &JobContext,
    browse: &BrowseState,
    owner: &str,
    snapshot: u64,
) -> Result<bool, explorer_application::jobs::JobError> {
    let volume = browse
        .0
        .lock()
        .map_err(|_| explorer_application::jobs::JobError::Permanent)?
        .iter()
        .find(|root| root.id == snapshot && root.owner == owner)
        .and_then(|root| root.identity.map(|id| id.volume));
    context.try_volume(volume)
}

pub(crate) fn resolve(
    browse: &BrowseState,
    engine: &FilesystemEngine,
    owner: &str,
    snapshot: u64,
    index: usize,
) -> Option<Source> {
    let (root, root_id) = {
        let roots = browse.0.lock().ok()?;
        let root = roots
            .iter()
            .find(|root| root.id == snapshot && root.owner == owner)?;
        if root.provider.as_ref().is_some_and(|p| !p.read) {
            return None;
        }
        (explorer_platform::to_path(&root.path).ok()?, root.identity?)
    };
    let entry = engine
        .page_at(snapshot, index, 1)
        .ok()?
        .entries
        .into_iter()
        .next()?;
    Some(Source {
        root,
        root_id,
        entry,
    })
}

fn mode(ext: &str) -> i32 {
    match ext {
        "jpg" | "jpeg" | "jpe" | "png" | "webp" | "tif" | "tiff" | "bmp" | "gif" | "heic"
        | "heif" | "avif" => 0,
        ext if explorer_platform::preview::is_raw(ext) => 1,
        "docx" | "xlsx" | "pptx" | "odt" | "ods" | "odp" => 3,
        "pdf" => 4,
        "mov" | "mp4" | "m4v" => 5,
        _ => 2,
    }
}

fn worker(
    file: Option<File>,
    size: ThumbnailSize,
    ext: &str,
    mode: i32,
    cancelled: impl Fn() -> bool,
) -> Option<Vec<u8>> {
    decoder::run(file, size.pixels(), ext, mode, cancelled).filter(|bytes| valid_png(bytes, size))
}

fn valid_png(bytes: &[u8], size: ThumbnailSize) -> bool {
    bytes.len() <= OUTPUT_LIMIT && decoder::valid_png(bytes, size.pixels())
}

fn cached(
    cache: &StorageHandle,
    key: Arc<ThumbnailCacheKey>,
    size: ThumbnailSize,
) -> Option<Arc<[u8]>> {
    let bytes = cache
        .submit(move |s| key.get(&mut s.caches))
        .ok()?
        .recv_timeout(Duration::from_millis(150))
        .ok()?
        .ok()??;
    (bytes.is_empty() || valid_png(&bytes, size)).then_some(bytes)
}

fn remember(cache: &StorageHandle, key: Arc<ThumbnailCacheKey>, bytes: Arc<[u8]>) {
    let _ = cache.submit(move |s| key.put(&mut s.caches, bytes));
}

pub(crate) fn version(file: &File) -> Option<Vec<u8>> {
    let meta = file.metadata().ok()?;
    let mut version = meta.len().to_be_bytes().to_vec();
    use std::time::UNIX_EPOCH;
    for instant in [meta.modified().ok()?, meta.created().unwrap_or(UNIX_EPOCH)] {
        let (before, duration) = instant
            .duration_since(UNIX_EPOCH)
            .map_or_else(|e| (1, e.duration()), |d| (0, d));
        version.push(before);
        version.extend(duration.as_secs().to_be_bytes());
        version.extend(duration.subsec_nanos().to_be_bytes());
    }
    #[cfg(target_os = "macos")]
    {
        use std::os::unix::fs::MetadataExt;
        version.extend(meta.ctime().to_be_bytes());
        version.extend(meta.ctime_nsec().to_be_bytes());
    }
    Some(version)
}

fn render_image(
    source: &Source,
    leaf: &std::path::Path,
    ext: &str,
    size: ThumbnailSize,
    cache: &StorageHandle,
    cancelled: &impl Fn() -> bool,
) -> Option<(Arc<[u8]>, bool)> {
    if cancelled() {
        return None;
    }
    let metadata = source.entry.metadata.as_ref().ok()?;
    if metadata.kind != FileKind::File || !metadata.resident() {
        return None;
    }
    let id = metadata.object_id?;
    let file = thumbnail::open_source(&source.root, leaf, source.root_id, id).ok()?;
    let observed = version(&file)?;
    let mut identity = id.volume.to_be_bytes().to_vec();
    identity.extend(id.file.to_be_bytes());
    let revision = if matches!(mode(ext), 1 | 5) { 3 } else { 2 };
    let policy = format!("native-v{revision}-{}-{ext}", std::env::consts::OS);
    let key = Arc::new(ThumbnailCacheKey::new(
        &identity,
        &observed,
        size,
        policy.as_bytes(),
    ));
    let still_current = || {
        !cancelled()
            && thumbnail::open_source(&source.root, leaf, source.root_id, id)
                .ok()
                .and_then(|fresh| version(&fresh))
                .is_some_and(|fresh| fresh == observed)
    };
    let result = cached(cache, key.clone(), size);
    if cancelled() {
        return None;
    }
    if let Some(result) = result {
        return (!result.is_empty() && still_current()).then_some((result, true));
    }
    let copy = file.try_clone().ok()?;
    let result = worker(Some(copy), size, ext, mode(ext), cancelled).map(Arc::<[u8]>::from);
    if !still_current() {
        return None;
    }
    if let Some(bytes) = &result {
        remember(cache, key, bytes.clone());
    } else {
        let _ = cache.submit(move |s| {
            key.mark_negative(&mut s.caches);
            Ok(())
        });
    }
    result.map(|bytes| (bytes, false))
}

fn generate(
    source: Source,
    size: ThumbnailSize,
    cache: &StorageHandle,
    cancelled: impl Fn() -> bool,
) -> Option<Arc<[u8]>> {
    let metadata = source.entry.metadata.as_ref().ok()?;
    if metadata.kind == FileKind::Directory {
        return None;
    }
    let leaf = explorer_platform::to_path(&source.entry.name).ok()?;
    let ext = leaf
        .extension()
        .and_then(|x| x.to_str())
        .filter(|x| x.len() <= 24 && x.bytes().all(|b| b.is_ascii_alphanumeric()))
        .unwrap_or("")
        .to_ascii_lowercase();
    // Return content only. An empty result leaves the renderer's format-specific
    // artwork intact; an OS type icon must not masquerade as a decoded preview.
    let provider = mode(&ext);
    if provider == 2 || (cfg!(windows) && matches!(provider, 4 | 5)) || cancelled() {
        return None;
    }
    render_image(&source, &leaf, &ext, size, cache, &cancelled).map(|(image, _)| image)
}

#[tauri::command]
pub async fn thumbnail_request(
    window: WebviewWindow,
    request: Request,
    jobs: State<'_, Arc<JobManager>>,
    pending: State<'_, Arc<ThumbnailJobs>>,
    browse: State<'_, Arc<BrowseState>>,
    engine: State<'_, Arc<FilesystemEngine>>,
    storage: State<'_, StorageWorker>,
) -> Result<bool, ApiError> {
    let error = super::api_error;
    validate_request(window.label(), request.version, &request.request_id).map_err(error)?;
    let size = match request.pixels {
        128 => ThumbnailSize::Small,
        256 => ThumbnailSize::Medium,
        512 => ThumbnailSize::Large,
        _ => return Err(error(AppError::InvalidRequest)),
    };
    let snapshot = request
        .snapshot
        .parse()
        .map_err(|_| error(AppError::InvalidRequest))?;
    let owner = window.label().to_owned();
    let token = (owner.clone(), request.request_id);
    let resources = window.state::<Arc<ThumbnailResources>>().inner().clone();
    let browse = browse.inner().clone();
    let engine = engine.inner().clone();
    let jobs = jobs.inner().clone();
    let pending = pending.inner().clone();
    let storage = storage.handle().map_err(|_| error(AppError::Internal))?;
    let mut spec = JobSpec::new(JobKind::Thumbnail);
    spec.priority = if request.prefetch {
        Priority::Background
    } else {
        Priority::Interactive
    };
    spec.memory_bytes = DECODER_BUDGET;
    spec.discardable = true;
    let (send, receive) = mpsc::sync_channel(1);
    let id = {
        let mut active = pending.0.lock().map_err(|_| error(AppError::Internal))?;
        let background_full = request.prefetch && active.len() >= 8;
        if active.len() >= 32 || background_full || active.contains_key(&token) {
            return Err(error(AppError::Busy));
        }
        let id = jobs
            .submit(spec, move |context: &JobContext| {
                if !reserve_volume(context, &browse, &owner, snapshot)? {
                    return Ok(Step::Yield);
                }
                let result = resolve(&browse, &engine, &owner, snapshot, request.index)
                    .and_then(|source| {
                        context.describe_source(&source.entry.name);
                        generate(source, size, &storage, || {
                            context.cancellation.is_cancelled()
                        })
                    })
                    .filter(|_| {
                        !context.cancellation.is_cancelled()
                            && resolve(&browse, &engine, &owner, snapshot, request.index).is_some()
                    });
                let _ = send.send(result);
                Ok(Step::Complete)
            })
            .map_err(error)?;
        active.insert(token.clone(), id);
        id
    };
    tauri::async_runtime::spawn_blocking(move || {
        let result = receive.recv_timeout(Duration::from_secs(14));
        if result.is_err() {
            let _ = jobs.cancel(id);
        }
        if let Ok(mut active) = pending.0.lock() {
            active.remove(&token);
        }
        result.ok().flatten().is_some_and(|png| {
            resources.insert(Resource {
                owner: token.0,
                key: token.1,
                snapshot,
                png,
                created: Instant::now(),
            })
        })
    })
    .await
    .map_err(|_| error(AppError::Internal))
}

#[tauri::command]
pub fn cancel_thumbnail(
    window: WebviewWindow,
    request: FoundationRequest,
    jobs: State<'_, Arc<JobManager>>,
    pending: State<'_, Arc<ThumbnailJobs>>,
) -> Result<(), ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    let token = (window.label().to_owned(), request.request_id);
    if let Ok(active) = pending.0.lock()
        && let Some(id) = active.get(&token)
    {
        let _ = jobs.cancel(*id);
    }
    Ok(())
}

pub fn smoke_fixture(scratch: &std::path::Path) -> std::io::Result<std::path::PathBuf> {
    use std::io::Write;
    std::fs::create_dir_all(scratch)?;
    let directory = scratch.join(format!("thumbnail-smoke-{}", std::process::id()));
    std::fs::create_dir(&directory)?;
    let mut bmp = vec![0; 54 + 256 * 128 * 3];
    bmp[..2].copy_from_slice(b"BM");
    let size = bmp.len() as u32;
    bmp[2..6].copy_from_slice(&size.to_le_bytes());
    bmp[10..14].copy_from_slice(&54u32.to_le_bytes());
    bmp[14..18].copy_from_slice(&40u32.to_le_bytes());
    bmp[18..22].copy_from_slice(&256u32.to_le_bytes());
    bmp[22..26].copy_from_slice(&128u32.to_le_bytes());
    bmp[26..28].copy_from_slice(&1u16.to_le_bytes());
    bmp[28..30].copy_from_slice(&24u16.to_le_bytes());
    bmp[54..].fill(150);
    std::fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(directory.join("fixture.bmp"))?
        .write_all(&bmp)?;
    std::fs::write(directory.join("fixture.txt"), "Safe <script>test</script>")?;
    std::fs::copy(directory.join("fixture.txt"), directory.join("second.bin"))?;
    // A seek near the end crosses the 2 MiB delivery boundary.
    let rate = 44100u32;
    let frames = rate * 60;
    let mut wav = b"RIFF".to_vec();
    wav.extend((frames + 36).to_le_bytes());
    wav.extend(b"WAVEfmt ");
    wav.extend(16u32.to_le_bytes());
    wav.extend([1, 0, 1, 0]);
    wav.extend(rate.to_le_bytes());
    wav.extend(rate.to_le_bytes());
    wav.extend([1, 0, 8, 0]);
    wav.extend(b"data");
    wav.extend(frames.to_le_bytes());
    wav.resize(44 + frames as usize, 128);
    std::fs::write(directory.join("fixture.wav"), wav)?;
    directory.canonicalize()
}

#[cfg(target_os = "macos")]
pub fn benchmark(args: &[std::ffi::OsString]) -> Result<(), Box<dyn std::error::Error>> {
    use explorer_application::filesystem::{DirectoryEntry, EntryId, FilesystemProvider};
    use std::sync::atomic::{AtomicUsize, Ordering};
    let [root, scratch] = args else {
        return Err("Supply an image directory and a disposable cache directory".into());
    };
    let root = std::fs::canonicalize(root)?;
    let scratch = std::path::PathBuf::from(scratch);
    let native = explorer_platform::NativePlatform::default();
    let root_id = native
        .inspect(&explorer_platform::from_path(&root))?
        .object_id
        .ok_or("No root ID")?;
    let mut paths = std::fs::read_dir(&root)?
        .filter_map(Result::ok)
        .map(|e| e.path())
        .collect::<Vec<_>>();
    paths.sort();
    let sources = paths
        .into_iter()
        .filter_map(|path| {
            let ext = path.extension()?.to_str()?.to_ascii_lowercase();
            if !matches!(mode(&ext), 0 | 1) {
                return None;
            }
            let meta = native.inspect(&explorer_platform::from_path(&path)).ok()?;
            if meta.kind != FileKind::File {
                return None;
            }
            let leaf = std::path::PathBuf::from(path.file_name()?);
            Some((
                Source {
                    root: root.clone(),
                    root_id,
                    entry: DirectoryEntry {
                        id: EntryId {
                            snapshot: 0,
                            ordinal: 0,
                        },
                        name: explorer_platform::from_path(&leaf),
                        metadata: Ok(meta),
                        filesystem_boundary: explorer_application::platform::Knowledge::Unknown,
                    },
                },
                leaf,
                ext,
            ))
        })
        .collect::<Vec<_>>();
    if sources.is_empty() {
        return Err("No images found".into());
    }
    for (phase, count) in [
        ("cold", sources.len()),
        ("disk-warm", sources.len()),
        ("viewport-memory-warm", sources.len().min(128)),
    ] {
        let sources = &sources[..count];
        let started = Instant::now();
        let storage =
            StorageWorker::start(scratch.join("data"), scratch.join("cache"), cache_config())?;
        let handle = storage.handle()?;
        let first = Mutex::new(None);
        let next = AtomicUsize::new(0);
        let hits = AtomicUsize::new(0);
        let success = AtomicUsize::new(0);
        let sweep = || {
            std::thread::scope(|scope| {
                for _ in 0..2 {
                    scope.spawn(|| {
                        loop {
                            let index = next.fetch_add(1, Ordering::Relaxed);
                            let Some((source, leaf, ext)) = sources.get(index) else {
                                break;
                            };
                            if let Some((_, hit)) = render_image(
                                source,
                                leaf,
                                ext,
                                ThumbnailSize::Medium,
                                &handle,
                                &|| false,
                            ) {
                                first
                                    .lock()
                                    .expect("first completion")
                                    .get_or_insert_with(|| started.elapsed());
                                success.fetch_add(1, Ordering::Relaxed);
                                if hit {
                                    hits.fetch_add(1, Ordering::Relaxed);
                                }
                            }
                        }
                    });
                }
            });
        };
        if phase == "viewport-memory-warm" {
            sweep();
            next.store(0, Ordering::Relaxed);
            success.store(0, Ordering::Relaxed);
            hits.store(0, Ordering::Relaxed);
            *first.lock().expect("first completion") = None;
        }
        let before_stats = handle
            .submit(|s| Ok(s.caches.thumbnails.stats()))?
            .recv()??;
        let before_process = thumbnail::process_usage()?;
        let measured = Instant::now();
        sweep();
        let after_process = thumbnail::process_usage()?;
        let cpu_seconds = after_process.cpu_seconds - before_process.cpu_seconds;
        let elapsed = measured.elapsed().as_secs_f64();
        let complete = success.load(Ordering::Relaxed);
        let cache_hits = hits.load(Ordering::Relaxed);
        let first = first.into_inner().ok().flatten().map(|t| {
            t.saturating_sub(measured.duration_since(started))
                .as_secs_f64()
                * 1000.0
        });
        let cache = handle
            .submit(|s| Ok((s.caches.thumbnails.stats(), s.caches.disk.stats().bytes)))?
            .recv()??;
        println!(
            "{}",
            serde_json::json!({
                "phase": phase, "items": sources.len(), "jpegAndRaster": sources.iter().filter(|(_, _, ext)| mode(ext) == 0).count(),
                "raw": sources.iter().filter(|(_, _, ext)| mode(ext) == 1).count(),
                "firstMs": first, "seconds": elapsed, "success": complete, "perSec": complete as f64 / elapsed,
                "hitRate": cache_hits as f64 / sources.len() as f64, "memoryCacheBytes": cache.0.bytes, "diskCacheBytes": cache.1,
                "memoryHitRate": (cache.0.hits - before_stats.hits) as f64 / sources.len() as f64,
                "cpuPercentOneCore": 100.0 * cpu_seconds / elapsed,
                "parentPeakRssBytes": after_process.parent_peak_rss,
                "childPeakRssBytes": after_process.child_peak_rss,
            })
        );
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn local_image_resources_are_single_use_and_window_scoped() {
        let resources = ThumbnailResources::default();
        let resource = Resource {
            owner: "main".into(),
            key: "pending".into(),
            snapshot: 7,
            png: Arc::from(&b"test"[..]),
            created: Instant::now(),
        };
        assert!(resources.insert(resource));
        assert!(resources.take("workspace-other", "pending").is_none());
        assert_eq!(resources.take("main", "pending").unwrap().snapshot, 7);
        assert!(resources.take("main", "pending").is_none());
    }
}
