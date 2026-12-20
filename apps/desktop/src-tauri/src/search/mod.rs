//! Window-scoped search broker. The renderer never supplies a search root or a hit to open.
mod extract;
use crate::{
    api_error,
    browsing::{BrowseState, encode},
};
use explorer_application::{
    AppError,
    search::{Clause, Entry, Policy, Query, Result as SearchResult, Text},
    validate_request,
};
use explorer_contracts::{
    ApiError, FoundationRequest, SearchHit, SearchMode, SearchPage, SearchRequest,
};
use explorer_infrastructure::search::Catalog;
use explorer_platform::{
    from_path,
    search::{Candidate, Scope},
    to_path,
};
use extract::Extractor;
use std::{
    path::PathBuf,
    sync::{
        Arc, Mutex, OnceLock,
        atomic::{AtomicBool, Ordering},
    },
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use tauri::{Emitter, Manager, State, WebviewWindow, ipc::Channel};

pub type WatchSlot = Arc<OnceLock<Mutex<Box<dyn Send>>>>;
struct Running {
    owner: String,
    id: String,
    stop: Arc<AtomicBool>,
}
pub struct Service {
    base: PathBuf,
    active: Mutex<Option<Running>>,
}
impl Service {
    pub fn new(base: PathBuf) -> Self {
        Self {
            base,
            active: Mutex::new(None),
        }
    }
}
#[tauri::command]
pub fn cancel_search(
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

#[tauri::command]
pub async fn file_search(
    window: WebviewWindow,
    browse: State<'_, Arc<BrowseState>>,
    service: State<'_, Arc<Service>>,
    request: SearchRequest,
    progress: Channel<SearchPage>,
) -> Result<SearchPage, ApiError> {
    validate_request(window.label(), request.version, &request.request_id).map_err(api_error)?;
    let invalid = || api_error(AppError::InvalidRequest);
    if (request.include_subfolders == Some(false) && request.mode != SearchMode::Direct)
        || request.offset > 10_000_000
        || request.query.len() > 1024
        || request.marks.len() > 4096
        || request
            .marks
            .iter()
            .any(|m| m.key.len() > 2048 || m.tags.len() > 256 || m.rating > 5)
    {
        return Err(invalid());
    }
    let id = request.snapshot.parse::<u64>().map_err(|_| invalid())?;
    let (path, identity, slot) = browse
        .0
        .lock()
        .map_err(|_| invalid())?
        .iter()
        .find(|r| r.owner == window.label() && r.id == id)
        .filter(|r| r.provider.as_ref().is_none_or(|p| p.search))
        .and_then(|r| Some((r.path.clone(), r.identity?, Arc::downgrade(&r.search_watch))))
        .ok_or_else(|| api_error(AppError::Forbidden))?;
    let stop = Arc::new(AtomicBool::new(false));
    {
        let mut active = service.active.lock().map_err(|_| invalid())?;
        if active.is_some() {
            return Err(api_error(AppError::Busy));
        }
        *active = Some(Running {
            owner: window.label().into(),
            id: request.request_id.clone(),
            stop: stop.clone(),
        });
    }
    let drain = browse.2.clone();
    let service = service.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        struct Guard(Arc<Service>);
        impl Drop for Guard {
            fn drop(&mut self) {
                if let Ok(mut active) = self.0.active.lock() {
                    *active = None;
                }
            }
        }
        let _guard = Guard(service.clone());
        let _lease = drain.enter().ok_or_else(|| api_error(AppError::Cancelled))?;
        let cancel = || drain.stopped() || stop.load(Ordering::Acquire) || slot.strong_count() == 0;
        let run = || -> SearchResult<SearchPage> {
            let root = to_path(&path).map_err(|_| "Invalid folder.")?;
            let policy = Policy::new(request.exclusions.clone(), request.content)?;
            let scope = if matches!(request.mode, SearchMode::Direct) {
                Scope::for_direct_file_search(&root, identity, policy)?
            } else {
                Scope::new(&root, identity, policy)?
            };
            let catalog = Catalog::new(
                &service.base,
                scope.path().as_os_str().as_encoded_bytes(),
                format!("{identity:?}/{:?}", scope.policy).as_bytes(),
            );
            let _lock = if matches!(request.mode, SearchMode::Direct | SearchMode::Native) {
                None
            } else {
                Some(catalog.lock()?)
            };
            let mut watching = false;
            if matches!(
                request.mode,
                SearchMode::Indexed | SearchMode::Rebuild | SearchMode::Refresh
            ) && let Some(slot) = slot.upgrade()
            {
                if slot.get().is_none() {
                    let label = window.label().to_string();
                    let handle = window.clone();
                    let last_event = Mutex::new(None::<Instant>);
                    if let Ok(watch) = explorer_platform::search::watch(scope.path(), move || {
                        if let Ok(mut last) = last_event.lock()
                            && last.is_none_or(|t| t.elapsed() >= Duration::from_millis(500))
                        {
                            *last = Some(Instant::now());
                            let _ = handle.emit_to(
                                label.as_str(),
                                "directory-changed",
                                [id.to_string()],
                            );
                        }
                    }) {
                        let _ = slot.set(Mutex::new(Box::new(watch)));
                    }
                }
                watching = slot.get().is_some();
            }
            let page = execute(&scope, &request, &catalog, watching, &cancel, &|page| {
                progress.send(page).is_ok()
            })?;
            if request.mode == SearchMode::Native && window.state::<crate::RuntimeState>().smoke {
                tracing::info!(event = "search.probe", source = %page.source, hits = page.hits.len(), "Native search fixture");
            }
            Ok(page)
        };
        run().map_err(|message| ApiError {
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

struct Output<'a> {
    page: SearchPage,
    scope: &'a Scope,
    report: &'a dyn Fn(SearchPage) -> bool,
    last: Instant,
    offset: usize,
}
impl Output<'_> {
    fn tick(&mut self) -> SearchResult<()> {
        self.page.visited += 1;
        if self.last.elapsed() >= Duration::from_millis(150) {
            if !(self.report)(self.page.clone()) {
                return Err("Cancelled.");
            }
            self.last = Instant::now();
        }
        Ok(())
    }
    fn push(&mut self, e: Entry) -> SearchResult<bool> {
        if self.offset > 0 {
            self.offset -= 1;
            return Ok(true);
        }
        if self.page.hits.len() == 50 {
            self.page.more = true;
            return Ok(false);
        }
        let path = self.scope.path().join(&e.path);
        let parent = encode(from_path(path.parent().ok_or("Invalid path.")?));
        self.page.hits.push(SearchHit {
            kind: e.kind().into(),
            relative: e.path,
            parent,
            bytes: e.size.to_string(),
            modified: e.modified,
            rating: e.rating,
        });
        if self.page.hits.len() == 1 && !(self.report)(self.page.clone()) {
            return Err("Cancelled.");
        }
        Ok(true)
    }
}
fn execute(
    scope: &Scope,
    r: &SearchRequest,
    catalog: &Catalog,
    watching: bool,
    cancel: &dyn Fn() -> bool,
    report: &dyn Fn(SearchPage) -> bool,
) -> SearchResult<SearchPage> {
    use SearchMode::*;
    let mut out = Output {
        scope,
        report,
        offset: r.offset,
        last: Instant::now(),
        page: SearchPage {
            watching,
            ..Default::default()
        },
    };
    if r.mode == Clear {
        catalog.clear()?;
        out.page.source = "Index removed".into();
        return Ok(out.page);
    }
    if matches!(r.mode, Refresh | Rebuild) {
        out.page.source = "Indexing".into();
        let extractor = Extractor::new(&r.marks, r.content, None);
        let snapshot = catalog.refresh(r.mode == Rebuild, cancel, |work| {
            let mut failures = 0;
            let skipped = scope.walk(cancel, |file| {
                out.tick()?;
                work.observe(file.entry.clone(), &extractor.stamp(&file), |e| {
                    if !extractor.enrich(&file, e, cancel) {
                        e.incomplete = true;
                        failures += 1;
                    }
                    Ok(())
                })?;
                Ok(true)
            })?;
            Ok(skipped + failures)
        })?;
        out.page.skipped = snapshot.skipped;
        out.page.changed = snapshot.changed;
        out.page.updated = Some(snapshot.updated);
        out.page.source = "Index ready".into();
        return Ok(out.page);
    }
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|_| "Invalid clock.")?
        .as_secs();
    let q = Query::parse(&r.query, now)?;
    if !r.content
        && q.0
            .iter()
            .any(|c| matches!(c, Clause::Contains(Text::Content, _)))
    {
        return Err("Enable document text to search content.");
    }
    if r.mode == Indexed {
        let snapshot = catalog.read()?;
        out.page.updated = Some(snapshot.updated);
        out.page.skipped = snapshot.skipped;
        out.page.source = "Tantivy".into();
        snapshot.index.reader()?.visit(&q, cancel, |e| {
            out.tick()?;
            let Ok(file) = scope.resolve(&e.path) else {
                out.page.skipped += 1;
                return Ok(true);
            };
            if file.entry.size != e.size || file.entry.modified != e.modified {
                out.page.skipped += 1;
                return Ok(true);
            }
            out.push(e)
        })?;
    } else {
        let extractor = Extractor::new(&r.marks, r.content, Some(&q));
        let needle = if r.mode == Native {
            q.0.iter().find_map(|c| match c {
                Clause::Contains(Text::Name | Text::Extension, v) => Some(v.as_str()),
                _ => None,
            })
        } else {
            None
        };
        out.page.source = if needle.is_some() {
            explorer_platform::search::NATIVE_NAME
        } else if r.mode == Native {
            "Direct fallback"
        } else {
            "Direct"
        }
        .into();
        let visit = |out: &mut Output, file: Candidate| {
            out.tick()?;
            let mut e = file.entry.clone();
            if !extractor.enrich(&file, &mut e, cancel) {
                out.page.skipped += 1;
            }
            if q.matches(&e) { out.push(e) } else { Ok(true) }
        };
        if let Some(v) = needle {
            let native =
                explorer_platform::search::native(scope, v, cancel, |file| visit(&mut out, file));
            // Some volumes are outside index coverage. Switch providers only
            // before the first accepted candidate, so pages never mix sources.
            if out.page.visited > 0 || cancel() {
                out.page.skipped += native?;
                return Ok(out.page);
            }
            out.page.source = "Direct fallback".into();
        }
        let skipped = if r.include_subfolders == Some(false) {
            scope.walk_shallow(cancel, |file| visit(&mut out, file))?
        } else {
            scope.walk(cancel, |file| visit(&mut out, file))?
        };
        out.page.skipped += skipped;
    }
    Ok(out.page)
}

#[cfg(test)]
mod tests {
    use super::*;
    use explorer_application::operations::Native;
    use explorer_platform::NativePlatform;
    use std::{cell::Cell, fs, path::Path};

    fn folder(path: &Path) -> Scope {
        let id = NativePlatform::default()
            .identity(path, &fs::symlink_metadata(path).unwrap())
            .unwrap();
        Scope::new(path, id, Policy::new(vec!["ignored".into()], true).unwrap()).unwrap()
    }
    #[cfg(target_os = "macos")]
    #[test]
    fn camera_and_tags_from_isolated_helper() {
        use std::process::Command;
        let scratch = tempfile::Builder::new()
            .prefix("camera-fixture")
            .tempdir_in(std::env::current_dir().unwrap())
            .unwrap();
        let fixture = scratch.path().join("generate");
        assert!(
            Command::new("clang")
                .args([
                    "-fobjc-arc",
                    "../../../scripts/viewer-fixture.m",
                    "-framework",
                    "Foundation",
                    "-framework",
                    "ImageIO",
                    "-framework",
                    "CoreGraphics",
                    "-o"
                ])
                .arg(&fixture)
                .status()
                .unwrap()
                .success()
        );
        let path = scratch.path().join("holiday.jpg");
        assert!(
            Command::new(fixture)
                .args(["320", "200", "jpg"])
                .arg(&path)
                .status()
                .unwrap()
                .success()
        );
        // ImageIO can drop custom XMP fields on JPEG export. Put the rating into
        // the fixture's existing packet, consuming its padding without changing APP1 length.
        let mut jpeg = fs::read(&path).unwrap();
        let marker = b"<rdf:Description ";
        let pos = jpeg
            .windows(marker.len())
            .position(|s| s == marker)
            .unwrap()
            + marker.len();
        let attr = br#"xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmp:Rating="4" "#;
        let padding = jpeg[pos..]
            .windows(attr.len())
            .position(|s| s.iter().all(|b| *b == b' '))
            .unwrap()
            + pos;
        jpeg.copy_within(pos..padding, pos + attr.len());
        jpeg[pos..pos + attr.len()].copy_from_slice(attr);
        fs::write(&path, jpeg).unwrap();
        let file = folder(scratch.path()).resolve("holiday.jpg").unwrap();
        let mut e = file.entry.clone();
        assert!(Extractor::new(&[], false, None).enrich(&file, &mut e, &|| false));
        assert!(
            Query::parse("camera:Fixture tag:mountain meta:200 rating:>=4", 0)
                .unwrap()
                .matches(&e),
            "{e:?}"
        );
        assert!(!e.metadata.contains("GPS"));
        let key =
            serde_json::to_string(&(e.name().as_bytes(), e.size.to_string(), e.modified)).unwrap();
        let marks = [explorer_contracts::SearchMark {
            key,
            rating: 5,
            tags: "Pick".into(),
        }];
        let mut marked = file.entry.clone();
        Extractor::new(&marks, false, None).enrich(&file, &mut marked, &|| false);
        assert!(
            Query::parse("tag:pick rating:5", 0)
                .unwrap()
                .matches(&marked)
        );
    }

    #[test]
    fn direct_drive_root_is_read_only_and_protected_scope_stays_denied() {
        let cwd = std::env::current_dir().unwrap();
        let root = cwd.ancestors().last().unwrap();
        let id = NativePlatform::default()
            .identity(root, &fs::symlink_metadata(root).unwrap())
            .unwrap();
        let policy = || Policy::new(vec![], false).unwrap();
        assert!(Scope::new(root, id, policy()).is_err());
        assert!(Scope::for_cleanup(root, id, policy()).is_err());
        let direct = Scope::for_direct_file_search(root, id, policy()).unwrap();
        assert!(direct.check().is_ok());
        assert!(direct.resolve("../protected").is_err());
        // No whole-drive traversal is performed by this test.
    }

    #[test]
    fn filesystem_to_projection_and_back() {
        let dir = tempfile::Builder::new()
            .prefix("search-fixture")
            .tempdir_in(std::env::current_dir().unwrap())
            .unwrap();
        let root = dir.path().join("Photos");
        let cache = dir.path().join("cache");
        for name in ["Trips", "ignored", "System", ".ssh"] {
            fs::create_dir_all(root.join(name)).unwrap();
            fs::write(root.join(name).join("notes.txt"), "holiday budget").unwrap();
        }
        for i in 0..55 {
            fs::write(root.join(format!("file{i}.txt")), "sample").unwrap();
        }
        #[cfg(unix)]
        {
            std::os::unix::fs::symlink(&root, root.join("loop")).unwrap();
            std::os::unix::fs::symlink(root.join("ignored/notes.txt"), root.join("alias.txt"))
                .unwrap();
        }
        let scope = folder(&root);
        assert!(scope.resolve("../Photos/file1.txt").is_err());
        assert!(scope.resolve("ignored/notes.txt").is_err());
        assert!(scope.resolve("loop/file2.txt").is_err());
        let mut immediate = Vec::new();
        scope
            .walk_shallow(&|| false, |candidate| {
                immediate.push(candidate.entry.path);
                Ok(true)
            })
            .unwrap();
        assert_eq!(immediate.len(), 55);
        assert!(immediate.iter().all(|name| !name.contains('/')));
        let catalog = Catalog::new(&cache, b"folder", b"policy");
        let pulses = Cell::new(0);
        let run = |mode, query: &str, offset, cancelled| {
            execute(
                &scope,
                &SearchRequest {
                    mode,
                    query: query.into(),
                    offset,
                    version: 1,
                    request_id: "test".into(),
                    snapshot: "1".into(),
                    exclusions: vec![],
                    content: true,
                    include_subfolders: None,
                    marks: vec![],
                },
                &catalog,
                false,
                &|| cancelled,
                &|_| {
                    pulses.set(pulses.get() + 1);
                    true
                },
            )
        };
        use SearchMode::*;
        assert!(run(Direct, "notes", 0, true).is_err());
        let native = run(Native, "name:notes", 0, false).unwrap();
        assert_eq!(native.hits.len(), 1);
        assert_eq!(native.hits[0].relative, "Trips/notes.txt");
        assert!(run(Indexed, "notes", 0, false).is_err());
        assert_eq!(run(Refresh, "", 0, false).unwrap().changed, 56);
        assert_eq!(run(Refresh, "", 0, false).unwrap().changed, 0);
        for mode in [Direct, Indexed] {
            let page = run(mode, "ext:txt", 0, false).unwrap();
            assert_eq!(page.hits.len(), 50);
            assert!(page.more);
            assert_eq!(run(mode, "ext:txt", 50, false).unwrap().hits.len(), 6);
            let page = run(mode, "content:budget path:trips", 0, false).unwrap();
            assert_eq!(page.hits.len(), 1);
            assert_eq!(page.hits[0].relative, "Trips/notes.txt");
            assert!(page.skipped >= 3);
        }
        assert!(pulses.get() >= 6);
        fs::write(root.join("Trips/notes.txt"), "updated").unwrap();
        fs::remove_file(root.join("file1.txt")).unwrap();
        assert!(
            run(Indexed, "content:budget", 0, false)
                .unwrap()
                .hits
                .is_empty()
        );
        assert_eq!(run(Refresh, "", 0, false).unwrap().changed, 2);
        assert_eq!(
            run(Indexed, "content:updated", 0, false)
                .unwrap()
                .hits
                .len(),
            1
        );
        assert_eq!(run(Rebuild, "", 0, false).unwrap().changed, 55);
        run(Clear, "", 0, false).unwrap();
        assert!(run(Indexed, "notes", 0, false).is_err());
        fs::rename(&root, dir.path().join("moved")).unwrap();
        fs::create_dir(&root).unwrap();
        assert!(scope.check().is_err());
    }
}
