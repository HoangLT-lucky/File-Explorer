//! Window-bound plans. The renderer supplies snapshot indices and leaf names, never write paths.
use super::browsing::BrowseState;
use explorer_application::{
    filesystem::{FilesystemEngine, ObjectId},
    operations::*,
    validate_request,
};
use explorer_infrastructure::journal::OperationJournal;
use explorer_platform::{NativePlatform, to_path};
use serde::Deserialize;
use serde_json::{Value, json};
use std::{
    collections::HashMap,
    fs,
    io::{Error, Result},
    path::PathBuf,
    sync::{Arc, Mutex},
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::{State, WebviewWindow};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Request {
    version: u8,
    request_id: String,
    action: String,
    snapshot: Option<String>,
    plan: Option<String>,
    confirmation: Option<String>,
    #[serde(default)]
    indices: Vec<usize>,
    #[serde(default)]
    names: Vec<String>,
    #[serde(default)]
    decisions: Vec<Resolution>,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Resolution {
    index: usize,
    choice: String,
    name: Option<String>,
    remaining: bool,
}
struct Pending {
    token: String,
    created: std::time::Instant,
    plan: Plan,
    paste: bool,
}
#[derive(Default)]
struct Session {
    pending: Option<Pending>,
    undo: Vec<Receipt>,
}
#[derive(Default)]
struct Writer {
    windows: HashMap<String, Session>,
    clipboard: Option<(Action, Vec<(PathBuf, ObjectId)>)>,
}
pub struct Operations {
    dir: PathBuf,
    writer: Mutex<Writer>,
    active: Mutex<Option<(String, Arc<Control>)>>,
}
fn invalid() -> Error {
    Error::other("Invalid or expired selection. Refresh and try again.")
}
impl Operations {
    pub fn new(dir: PathBuf) -> Self {
        Self {
            dir,
            writer: Mutex::default(),
            active: Mutex::default(),
        }
    }
    pub fn close(&self, owner: &str) {
        if let Ok(active) = self.active.lock()
            && let Some((label, c)) = active.as_ref()
            && owner == label
        {
            c.cancel()
        }
        if let Ok(mut state) = self.writer.try_lock() {
            state.windows.remove(owner);
        }
    }
    pub(crate) fn archive_access<T>(
        &self,
        root: &std::path::Path,
        work: impl FnOnce() -> std::result::Result<T, &'static str>,
    ) -> std::result::Result<T, &'static str> {
        let _writer = self
            .writer
            .try_lock()
            .map_err(|_| "File operations are busy.")?;
        let protected =
            fs::canonicalize(&self.dir).map_err(|_| "Cannot verify application storage.")?;
        let current = fs::canonicalize(root).map_err(|_| "Directory changed.")?;
        if current.starts_with(&protected) {
            return Err("Application data is protected.");
        }
        work()
    }
    pub(crate) fn trash_verified(
        &self,
        owner: &str,
        path: PathBuf,
        expected: ObjectId,
        origin: &str,
        verify: &dyn Fn() -> Result<()>,
    ) -> Result<()> {
        let mut state = self.writer.try_lock().map_err(|_| invalid())?;
        let mut journal = OperationJournal::open(&self.dir)?;
        let protected = fs::canonicalize(&self.dir)?;
        let native = NativePlatform::default();
        let stat = fs::symlink_metadata(&path)?;
        if !stat.is_file()
            || native.identity(&path, &stat)? != expected
            || path.starts_with(&protected)
            || protected.starts_with(&path)
        {
            return Err(invalid());
        }
        let control = Control::default();
        let plan = Plan::new(&native, Action::Trash, vec![(Some(path), None)], &control)?;
        if !plan.matches_selection(&[expected], expected) {
            return Err(invalid());
        }
        let token = format!(
            "{origin}-{:x}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map_err(Error::other)?
                .as_nanos()
        );
        let receipts =
            plan.execute_verified_trash(&native, &mut journal, &token, &control, verify)?;
        state.windows.entry(owner.into()).or_default().undo = receipts;
        Ok(())
    }
    fn work(
        &self,
        owner: String,
        r: Request,
        cache: &BrowseState,
        engine: &FilesystemEngine,
        c: &Control,
    ) -> Result<Value> {
        let mut state = self
            .writer
            .try_lock()
            .map_err(|_| Error::other("File operations are busy"))?;
        let state = &mut *state;
        let n = NativePlatform::default();
        let mut journal = OperationJournal::open(&self.dir)?;
        let session = state.windows.entry(owner.clone()).or_default();
        if r.action == "cleanupHistory" {
            return Ok(json!({"history":journal.cleanup_history()?}));
        }
        if r.action == "history" {
            session.pending = None;
            let undo = session.undo.last().and_then(|receipt| {
                receipt.restore(&n, c).ok().map(|_| {
                    if receipt.trashed() {
                        "Restore from Trash"
                    } else {
                        "Undo move or rename"
                    }
                })
            });
            return Ok(
                json!({"history":journal.recent()?,"interrupted":journal.interrupted()?,"undo":undo}),
            );
        }
        if r.action == "execute" {
            let pending = session.pending.as_ref().ok_or_else(invalid)?;
            if r.plan.as_ref() != Some(&pending.token) || pending.created.elapsed().as_secs() > 600
            {
                return Err(invalid());
            }
            let confirmed = r.confirmation.as_deref() == Some("DELETE");
            let decisions = r
                .decisions
                .into_iter()
                .map(|d| {
                    Ok(Decision {
                        index: d.index,
                        remaining: d.remaining,
                        choice: match d.choice.as_str() {
                            "skip" => Choice::Skip,
                            "replace" => Choice::Replace,
                            "both" => Choice::KeepBoth,
                            "rename" => Choice::Rename(d.name.ok_or_else(invalid)?),
                            _ => return Err(invalid()),
                        },
                    })
                })
                .collect::<Result<Vec<_>>>()?;
            let Pending {
                token, plan, paste, ..
            } = session.pending.take().unwrap();
            let action = plan.action();
            let receipts = plan.execute(&n, &mut journal, &token, &decisions, confirmed, c)?;
            if paste && action == Action::Move {
                state.clipboard = None
            }
            if action == Action::Restore {
                session.undo.pop();
            } else {
                session.undo = receipts
            }
            return Ok(json!({"done":true}));
        }
        let plan = if r.action == "undo" {
            session.undo.last().ok_or_else(invalid)?.restore(&n, c)?
        } else {
            let id = r
                .snapshot
                .ok_or_else(invalid)?
                .parse::<u64>()
                .map_err(|_| invalid())?;
            let (root, root_id) = cache
                .0
                .lock()
                .map_err(|_| invalid())?
                .iter()
                .find(|r| r.id == id && r.owner == owner)
                .map(|r| (r.path.clone(), r.identity))
                .ok_or_else(invalid)?;
            let info = engine
                .provider()
                .provider_info(&root)
                .map_err(Error::other)?;
            let caps = info.capabilities;
            let allowed = match r.action.as_str() {
                "copy" => caps.read,
                "cut" | "rename" => caps.rename,
                "delete" => caps.delete,
                "trash" => caps.trash,
                _ => caps.write,
            };
            if !allowed {
                return Err(Error::other(
                    "Read-only volume or unsupported operation. Choose another destination.",
                ));
            }
            let root = fs::canonicalize(to_path(&root).map_err(|_| invalid())?)?;
            if Some(n.identity(&root, &fs::symlink_metadata(&root)?)?) != root_id {
                return Err(invalid());
            }
            let mut selected = Vec::new();
            for i in r.indices {
                let entry = engine
                    .page_at(id, i, 1)
                    .map_err(|_| invalid())?
                    .entries
                    .into_iter()
                    .next()
                    .ok_or_else(invalid)?;
                let path = root.join(to_path(&entry.name).map_err(|_| invalid())?);
                if path.parent() != Some(root.as_path()) {
                    return Err(invalid());
                }
                let expected = entry
                    .metadata
                    .map_err(|_| invalid())?
                    .object_id
                    .ok_or_else(invalid)?;
                selected.push((path, expected));
            }
            let action = match r.action.as_str() {
                "file" => Action::File,
                "folder" => Action::Folder,
                "duplicate" => Action::Duplicate,
                "rename" => Action::Rename,
                "link" => Action::Link,
                "trash" => Action::Trash,
                "delete" => Action::Delete,
                "cut" | "copy" => {
                    if selected.is_empty() {
                        return Err(invalid());
                    }
                    state.clipboard = Some((
                        if r.action == "cut" {
                            Action::Move
                        } else {
                            Action::Copy
                        },
                        selected,
                    ));
                    return Ok(json!({"clipboard":true}));
                }
                "paste" => {
                    let (action, items) = state
                        .clipboard
                        .as_ref()
                        .ok_or_else(|| Error::other("Copy or cut items first"))?;
                    selected = items.clone();
                    *action
                }
                _ => return Err(invalid()),
            };
            let expected_ids = selected.iter().map(|(_, id)| *id).collect::<Vec<_>>();
            let mut pairs = Vec::new();
            if matches!(action, Action::File | Action::Folder) {
                pairs.push((
                    None,
                    Some(root.join(leaf(r.names.first().ok_or_else(invalid)?)?)),
                ));
            } else {
                for (i, (p, expected)) in selected.into_iter().enumerate() {
                    if n.identity(&p, &fs::symlink_metadata(&p)?)? != expected {
                        return Err(invalid());
                    }
                    let dst = match action {
                        Action::Trash | Action::Delete => None,
                        Action::Rename | Action::Link => {
                            Some(root.join(leaf(r.names.get(i).ok_or_else(invalid)?)?))
                        }
                        _ => Some(root.join(p.file_name().ok_or_else(invalid)?)),
                    };
                    pairs.push((Some(p), dst))
                }
            }
            let protected = fs::canonicalize(&self.dir)?;
            for p in pairs.iter().flat_map(|(a, b)| a.iter().chain(b.iter())) {
                if protected.starts_with(p) || p.starts_with(&protected) {
                    return Err(Error::other("Application data is protected"));
                }
            }
            let plan = Plan::new(&n, action, pairs, c)?;
            if !plan.matches_selection(&expected_ids, root_id.ok_or_else(invalid)?) {
                return Err(invalid());
            }
            plan
        };
        let token = format!(
            "{:x}-{}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map_err(Error::other)?
                .as_nanos(),
            std::process::id()
        );
        let items = plan
            .preview()
            .map(|(from, to, conflict)| {
                json!({
                    "from":from.map(|p|p.display().to_string()),
                    "to":to.map(|p|p.display().to_string()),
                    "conflict":conflict
                })
            })
            .collect::<Vec<_>>();
        let result = json!({
            "plan":token,"items":items,"operation":format!("{:?}",plan.action()),
            "transferBytes":plan.transfer_bytes().to_string()
        });
        session.pending = Some(Pending {
            created: std::time::Instant::now(),
            token,
            plan,
            paste: r.action == "paste",
        });
        Ok(result)
    }
}
#[tauri::command]
pub async fn file_operation(
    window: WebviewWindow,
    ops: State<'_, Arc<Operations>>,
    cache: State<'_, Arc<BrowseState>>,
    engine: State<'_, Arc<FilesystemEngine>>,
    request: Request,
) -> std::result::Result<Value, String> {
    let owner = window.label().to_owned();
    validate_request(&owner, request.version, &request.request_id).map_err(|e| e.to_string())?;
    if request.indices.len() > 256
        || request.indices.iter().any(|&i| i >= 200000)
        || request.names.len() > 256
        || request.decisions.len() > 256
    {
        return Err("Select up to 256 items".into());
    }
    let c = Arc::new(Control::default());
    {
        let mut active = ops.active.lock().map_err(|_| "Unavailable")?;
        if matches!(
            request.action.as_str(),
            "pause" | "resume" | "cancel" | "status"
        ) {
            let Some((label, control)) = active.as_ref() else {
                return Ok(json!({}));
            };
            if label != &owner {
                return Err("Another window is working".into());
            }
            match request.action.as_str() {
                "cancel" => control.cancel(),
                "pause" => control.pause(true),
                "resume" => control.pause(false),
                _ => {}
            }
            let p = control.progress();
            return Ok(
                json!({"bytes":p.bytes,"total":p.total,"itemsDone":p.items,"count":p.count,"speed":p.speed,"remaining":p.remaining,"paused":p.paused}),
            );
        }
        if active.is_some() {
            return Err("Another file operation is active".into());
        }
        *active = Some((owner.clone(), c.clone()));
    }
    let (ops, cache, engine) = (
        ops.inner().clone(),
        cache.inner().clone(),
        engine.inner().clone(),
    );
    let monitor = c.clone();
    let mut worker = tauri::async_runtime::spawn_blocking(move || {
        struct Reset(Arc<Operations>);
        impl Drop for Reset {
            fn drop(&mut self) {
                *self.0.active.lock().unwrap() = None
            }
        }
        let _reset = Reset(ops.clone());
        ops.work(owner, request, &cache, &engine, &c)
            .map_err(|e| format!("{:?} · {e}", e.kind()))
    });
    let mut last = 0;
    loop {
        match tokio::time::timeout(std::time::Duration::from_secs(60), &mut worker).await {
            Ok(result) => return result.map_err(|_| "File worker stopped".to_owned())?,
            Err(_) => {
                let (activity, paused) = monitor.activity();
                if activity == last && !paused {
                    monitor.cancel();
                    return Err("Storage stopped responding. Cancellation requested. Check the journal before retrying.".into());
                }
                last = activity;
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::browsing::BrowseRoot;
    use std::time::{Duration, Instant};
    #[test]
    fn window_scoped_cut_paste_and_single_use_undo() {
        let dir = tempfile::tempdir().unwrap();
        let source = dir.path().join("source");
        let target = dir.path().join("target");
        fs::create_dir(&source).unwrap();
        fs::create_dir(&target).unwrap();
        fs::write(source.join("a"), b"unchanged").unwrap();
        let ops = Operations::new(dir.path().join("data"));
        let cache = BrowseState::default();
        let n = Arc::new(NativePlatform::default());
        let engine = FilesystemEngine::new(n.clone(), Default::default()).unwrap();
        let browse = |root: &std::path::Path| {
            let path = explorer_platform::from_path(root);
            let scan = engine.start(path.clone(), Default::default()).unwrap();
            let deadline = Instant::now() + Duration::from_secs(5);
            while scan.completion().is_none() {
                assert!(Instant::now() < deadline);
                let _ = scan.recv_timeout(Duration::from_millis(10));
            }
            scan.completion().unwrap().unwrap();
            cache.0.lock().unwrap().push_back(BrowseRoot {
                provider: None,
                search_watch: Default::default(),
                lease: Default::default(),
                id: scan.id,
                owner: "main".into(),
                path,
                identity: Some(n.identity(root, &fs::metadata(root).unwrap()).unwrap()),
            });
            scan.id.to_string()
        };
        let a = browse(&source);
        let b = browse(&target);
        let run = |owner: &str, mut v: Value| {
            v["version"] = json!(1);
            v["requestId"] = json!("test");
            ops.work(
                owner.into(),
                serde_json::from_value(v).unwrap(),
                &cache,
                &engine,
                &Control::default(),
            )
        };
        let cut = json!({"action":"cut","snapshot":a,"indices":[0]});
        assert!(run("workspace-1", cut.clone()).is_err());
        run("main", cut).unwrap();
        let plan = run("main", json!({"action":"paste","snapshot":b})).unwrap();
        assert!(source.join("a").exists());
        let commit = json!({"action":"execute","plan":plan["plan"]});
        assert!(run("workspace-1", commit.clone()).is_err());
        run("main", commit.clone()).unwrap();
        assert!(run("main", commit).is_err());
        assert_eq!(fs::read(target.join("a")).unwrap(), b"unchanged");
        assert!(!source.join("a").exists());
        let undo = run("main", json!({"action":"undo"})).unwrap();
        run("main", json!({"action":"execute","plan":undo["plan"]})).unwrap();
        assert_eq!(fs::read(source.join("a")).unwrap(), b"unchanged");
        assert!(run("main", json!({"action":"undo"})).is_err());
    }

    #[test]
    fn interrupted_replace_never_replays_or_retires_the_backup() {
        const WORKER: &str = "EXPLORER_CRASH_FIXTURE_PARENT";
        if let Some(parent) = std::env::var_os(WORKER) {
            // No existing file is used as a destructive fixture, even in the worker.
            let fixture = tempfile::tempdir_in(parent).unwrap();
            let root = fixture.path();
            let src = root.join("input");
            let dst = root.join("output");
            fs::write(&src, b"new").unwrap();
            fs::write(&dst, b"old").unwrap();
            struct ExitAfterPublish(OperationJournal);
            impl Journal for ExitAfterPublish {
                fn record(
                    &mut self,
                    id: &str,
                    index: usize,
                    phase: &str,
                    paths: &[&std::path::Path],
                ) -> Result<()> {
                    self.0.record(id, index, phase, paths)?;
                    if phase == "published" {
                        // Terminate without Rust destructors or a normal SQLite close.
                        std::process::exit(73);
                    }
                    Ok(())
                }
            }
            let mut db = ExitAfterPublish(OperationJournal::open(root).unwrap());
            let n = NativePlatform::default();
            let c = Control::default();
            let p = Plan::new(&n, Action::Copy, vec![(Some(src), Some(dst))], &c).unwrap();
            let choice = Decision {
                index: 0,
                choice: Choice::Replace,
                remaining: false,
            };
            p.execute(&n, &mut db, "crash", &[choice], false, &c)
                .unwrap();
            panic!("Worker did not reach publication")
        }
        let parent = tempfile::tempdir().unwrap();
        let exit = std::process::Command::new(std::env::current_exe().unwrap())
            .args([
                "--exact",
                "operations::tests::interrupted_replace_never_replays_or_retires_the_backup",
            ])
            .env(WORKER, parent.path())
            .status()
            .unwrap();
        assert_eq!(exit.code(), Some(73));
        let root = fs::read_dir(parent.path())
            .unwrap()
            .next()
            .unwrap()
            .unwrap()
            .path();
        let db = OperationJournal::open(&root).unwrap();
        assert_eq!(db.interrupted().unwrap(), 1);
        assert!(db.recent().unwrap()[0].contains(".explorer-crash-0-previous"));
        assert_eq!(fs::read(root.join("input")).unwrap(), b"new");
        assert_eq!(fs::read(root.join("output")).unwrap(), b"new");
        assert_eq!(
            fs::read(root.join(".explorer-crash-0-previous")).unwrap(),
            b"old"
        );
    }
}
