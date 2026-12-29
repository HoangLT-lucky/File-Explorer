//! Shell dispatch is scoped to one live, resident directory entry. No caller-supplied paths.
use crate::{api_error, browsing::BrowseState, providers::failure, thumbnails::resolve};
use explorer_application::{
    AppError,
    filesystem::{FileKind, FilesystemEngine, FsMetadata},
    platform::{FollowLinks, Knowledge, MetadataProvider, NativePath, Ownership, ShellProvider},
    validate_request,
};
use explorer_contracts::ApiError;
use explorer_platform::{NativePlatform, desktop, from_path, to_path};
use serde_json::json;
use std::{
    path::Path,
    sync::{
        Arc,
        atomic::{AtomicUsize, Ordering},
    },
};
use tauri::{State, WebviewWindow, ipc::Response};

#[derive(serde::Deserialize, Copy, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
enum Action {
    Describe,
    Icon,
    Reveal,
    ReviewCloud,
    Open,
    Preview,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Request {
    version: u8,
    request_id: String,
    snapshot: String,
    index: usize,
    entry_id: String,
    action: Action,
}

fn invalid() -> ApiError {
    api_error(AppError::InvalidRequest)
}
fn denied() -> ApiError {
    api_error(AppError::Forbidden)
}

fn selected(
    r: &Request,
    owner: &str,
    cache: &BrowseState,
    engine: &FilesystemEngine,
) -> Result<(NativePath, FsMetadata), ApiError> {
    if r.index >= 200_000 || r.snapshot.len() > 20 || r.entry_id.len() > 48 {
        return Err(invalid());
    }
    let id = r.snapshot.parse().map_err(|_| invalid())?;
    let source = resolve(cache, engine, owner, id, r.index).ok_or_else(invalid)?;
    if r.entry_id != format!("{}:{}", id, source.entry.id.ordinal) {
        return Err(invalid());
    }
    let old = source.entry.metadata.map_err(|_| denied())?;
    if !old.resident()
        || old.object_id.is_none()
        || !matches!(old.kind, FileKind::File | FileKind::Directory)
    {
        return Err(denied());
    }
    let leaf = to_path(&source.entry.name).map_err(failure)?;
    if leaf.file_name() != Some(leaf.as_os_str()) {
        return Err(denied());
    }
    let backend = engine.provider();
    let root = from_path(&source.root);
    let parent = backend.inspect(&root).map_err(failure)?;
    if parent.kind != FileKind::Directory
        || !parent.resident()
        || parent.object_id != Some(source.root_id)
    {
        return Err(denied());
    }
    let path = from_path(&source.root.join(leaf));
    let now = backend.inspect(&path).map_err(failure)?;
    if !now.resident()
        || (r.action == Action::ReviewCloud
            && (!old.cloud_reviewable()
                || !now.cloud_reviewable()
                || old.cloud_status != now.cloud_status))
        || old.kind != now.kind
        || old.object_id != now.object_id
        || old.modified != now.modified
        || old.logical_size != now.logical_size
        || old.application_bundle != now.application_bundle
    {
        return Err(denied());
    }
    Ok((path, now))
}

fn document(path: &Path) -> bool {
    matches!(
        path.extension()
            .and_then(|v| v.to_str())
            .unwrap_or_default()
            .to_ascii_lowercase()
            .as_str(),
        "txt"
            | "md"
            | "csv"
            | "pdf"
            | "jpg"
            | "jpeg"
            | "png"
            | "gif"
            | "heic"
            | "webp"
            | "tif"
            | "tiff"
            | "avif"
            | "mp3"
            | "wav"
            | "m4a"
            | "mov"
            | "mp4"
            | "m4v"
            | "docx"
            | "xlsx"
            | "pptx"
            | "odt"
            | "ods"
            | "odp"
    )
}

pub(crate) fn on_ui<T: Send + 'static>(
    window: &WebviewWindow,
    work: impl FnOnce() -> T + Send + 'static,
) -> Result<T, ApiError> {
    #[cfg(target_os = "macos")]
    {
        let (send, recv) = std::sync::mpsc::sync_channel(1);
        window
            .run_on_main_thread(move || {
                let _ = send.send(work());
            })
            .map_err(|_| denied())?;
        recv.recv().map_err(|_| denied())
    }
    #[cfg(windows)]
    {
        let _ = window;
        Ok(work())
    }
}

fn dispatch(
    window: &WebviewWindow,
    r: Request,
    cache: &BrowseState,
    engine: &FilesystemEngine,
) -> Result<Response, ApiError> {
    let check = || selected(&r, window.label(), cache, engine);
    let (path, stat) = check()?;
    let platform = NativePlatform::default();
    let local = to_path(&path).map_err(failure)?;
    let app = stat.application_bundle == Knowledge::Yes;
    let regular = stat.kind == FileKind::File;
    let label = |p: &NativePath| to_path(p).ok()?.file_name()?.to_str().map(str::to_owned);
    let handler = || platform.association(&path).ok().flatten();
    let safe = |s: &str| {
        !s.chars().any(|c| {
            c.is_control() || matches!(c, '\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}')
        })
    };
    let can_preview = || {
        regular
            && document(&local)
            && desktop::preview_available(&path)
            && engine
                .provider()
                .provider_info(&from_path(local.parent().unwrap_or(&local)))
                .is_ok_and(|p| p.capabilities.preview)
    };
    match r.action {
        Action::Describe => {
            let association = if regular {
                handler()
                    .and_then(|a| label(&a.application))
                    .filter(|s| safe(s))
            } else {
                None
            };
            let metadata = platform.metadata(&path, FollowLinks::No).ok();
            let owner = metadata.as_ref().map(|m| match &m.ownership {
                Ownership::Unix { user, group } => format!("UID {user} · GID {group}"),
                Ownership::Windows { owner_sid, .. } => owner_sid.clone(),
            });
            let permissions = metadata.as_ref().map(|m| match m.permissions.unix_mode {
                Some(mode) => format!("POSIX mode {:04o}", mode & 0o7777),
                None => match m.permissions.acl_present {
                    Knowledge::Yes => "DACL present".into(),
                    Knowledge::No => "No DACL reported".into(),
                    Knowledge::Unknown => "DACL unknown".into(),
                },
            });
            let details = json!({
                "viewer": if cfg!(windows) { "Explorer" } else { "Finder" },
                "preview": can_preview(),
                "canOpen": app || (document(&local) && association.is_some()),
                "association": association,
                "owner": owner,
                "permissions": permissions,
                "readOnly": stat.permissions.read_only
            });
            return Ok(Response::new(details.to_string()));
        }
        Action::Icon => {
            // Do not run shell icon providers for shortcuts, executables or unknown file types.
            if regular && !document(&local) {
                return Err(denied());
            }
            let png = on_ui(window, move || desktop::icon_png(&path))?.map_err(failure)?;
            return Ok(Response::new(png));
        }
        Action::Reveal | Action::ReviewCloud => platform.reveal_file(&path).map_err(failure)?,
        Action::Preview if can_preview() => {
            check()?;
            on_ui(window, move || desktop::preview(&path))?.map_err(failure)?;
        }
        Action::Open => {
            let association = if app {
                None
            } else if regular && document(&local) {
                Some(handler().ok_or_else(denied)?)
            } else {
                return Err(denied());
            };
            let target = if let Some(a) = &association {
                let name = label(&a.application)
                    .filter(|s| safe(s))
                    .ok_or_else(denied)?;
                format!("Open with {name}")
            } else {
                "Launch this application".to_string()
            };
            let display = local.to_str().filter(|s| safe(s)).ok_or_else(denied)?;
            let message = format!("{target}?\n{display}\n\nOnly open items you trust.");
            if !on_ui(window, move || desktop::confirm_open(&message))? {
                return Err(api_error(AppError::Cancelled));
            }
            // A modal prompt can outlive both the snapshot and the selected file.
            if association.is_some() && association != handler() {
                return Err(denied());
            }
            check()?;
            platform.open_file(&path).map_err(failure)?;
        }
        _ => return Err(denied()),
    }
    Ok(Response::new("null".to_owned()))
}

#[tauri::command]
pub async fn native_item(
    window: WebviewWindow,
    request: Request,
    engine: State<'_, Arc<FilesystemEngine>>,
    cache: State<'_, Arc<BrowseState>>,
) -> Result<Response, ApiError> {
    validate_request(window.label(), request.version, &request.request_id).map_err(api_error)?;
    static ACTIVE: AtomicUsize = AtomicUsize::new(0);
    struct Permit;
    impl Drop for Permit {
        fn drop(&mut self) {
            ACTIVE.fetch_sub(1, Ordering::Release);
        }
    }
    ACTIVE
        .try_update(Ordering::AcqRel, Ordering::Acquire, |n| {
            (n < 3).then_some(n + 1)
        })
        .map_err(|_| api_error(AppError::Busy))?;
    let permit = Permit;
    let (engine, cache) = (engine.inner().clone(), cache.inner().clone());
    tauri::async_runtime::spawn_blocking(move || {
        let _permit = permit;
        dispatch(&window, request, &cache, &engine)
    })
    .await
    .map_err(|_| api_error(AppError::Internal))?
}

#[cfg(test)]
mod tests {
    use super::*;
    use explorer_application::filesystem::FilesystemProvider;
    use std::time::Duration;

    #[test]
    fn rejects_paths_scripts_and_unrecognized_verbs() {
        for path in [
            "x.txt.exe",
            "x.ps1",
            "x.command",
            "x.lnk",
            "x.url",
            "x.app",
            "x.js",
            "x.html",
            "x.pdf ",
        ] {
            assert!(!document(Path::new(path)));
        }
        assert!(document(Path::new("a.PDF")));
        let mut payload = json!({"version":1,"requestId":"test","snapshot":"1","index":0,"entryId":"1:1","action":"reveal"});
        assert!(serde_json::from_value::<Request>(payload.clone()).is_ok());
        payload["path"] = json!("/tmp/x");
        assert!(serde_json::from_value::<Request>(payload.clone()).is_err());
        payload.as_object_mut().unwrap().remove("path");
        payload["action"] = json!("execute");
        assert!(serde_json::from_value::<Request>(payload).is_err());
    }

    #[test]
    fn shell_targets_are_live_owned_and_unchanged() {
        let tmp = tempfile::tempdir().unwrap();
        let path = from_path(tmp.path());
        let file = tmp.path().join("note.txt");
        std::fs::write(&file, "hello").unwrap();
        let native = Arc::new(NativePlatform::default());
        let engine = FilesystemEngine::new(native.clone(), Default::default()).unwrap();
        let scan = engine.start(path.clone(), Default::default()).unwrap();
        while scan.recv_timeout(Duration::from_secs(2)).is_ok() {}
        scan.completion().unwrap().unwrap();
        let cache = BrowseState::default();
        cache
            .0
            .lock()
            .unwrap()
            .push_back(crate::browsing::BrowseRoot {
                id: scan.id,
                owner: "main".into(),
                identity: native.inspect(&path).unwrap().object_id,
                path,
                provider: None,
                search_watch: Default::default(),
                lease: Default::default(),
            });
        let ordinal = engine.page_at(scan.id, 0, 1).unwrap().entries[0].id.ordinal;
        let mut r = Request {
            version: 1,
            request_id: "test".into(),
            snapshot: scan.id.to_string(),
            index: 0,
            entry_id: format!("{}:{ordinal}", scan.id),
            action: Action::Open,
        };
        let allowed = |r: &Request, owner: &str| selected(r, owner, &cache, &engine).is_ok();
        assert!(allowed(&r, "main"));
        r.action = Action::ReviewCloud;
        assert!(!allowed(&r, "main"));
        r.action = Action::Open;
        assert!(!allowed(&r, "workspace-other"));
        r.entry_id.push('0');
        assert!(!allowed(&r, "main"));
        r.entry_id.pop();
        let old = tmp.path().join("old.txt");
        std::fs::rename(&file, &old).unwrap();
        std::fs::write(&file, "hello").unwrap();
        assert!(!allowed(&r, "main"));
        std::fs::remove_file(&file).unwrap();
        #[cfg(unix)]
        {
            std::os::unix::fs::symlink(&old, &file).unwrap();
            assert!(!allowed(&r, "main"));
        }
        engine.release(scan.id);
        assert!(!allowed(&r, "main"));
    }
}
