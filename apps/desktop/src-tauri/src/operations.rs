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
mod migration;
use migration::{Migration, migration_space};
struct Pending {
    token: String,
    created: std::time::Instant,
    plan: Plan,
    paste: bool,
    migration: bool,
}
#[derive(Default)]
struct Session {
    pending: Option<Pending>,
    verified: Option<Migration>,
    undo: Vec<Receipt>,
    cleanup_undo: bool,
}
#[derive(Default)]
struct Writer {
    windows: HashMap<String, Session>,
    clipboard_owner: Option<String>,
    clipboard: Option<(Action, Vec<(PathBuf, ObjectId)>)>,
}
pub struct Operations {
    dir: PathBuf,
    cache: PathBuf,
    writer: Mutex<Writer>,
    active: Mutex<Option<(String, Arc<Control>)>>,
}
fn invalid() -> Error {
    Error::other("Invalid or expired selection. Refresh and try again.")
}
impl Operations {
    #[cfg(test)]
    pub fn new(dir: PathBuf) -> Self {
        Self::with_cache(dir.clone(), dir)
    }
    pub fn with_cache(dir: PathBuf, cache: PathBuf) -> Self {
        Self {
            dir,
            cache,
            writer: Mutex::default(),
            active: Mutex::default(),
        }
    }
    pub fn busy(&self) -> bool {
        !self.active.try_lock().is_ok_and(|active| active.is_none())
    }
    pub fn cancel_all(&self) {
        if let Ok(active) = self.active.lock()
            && let Some((_, c)) = active.as_ref()
        {
            c.cancel();
        }
    }
    fn protect(&self, path: &std::path::Path, include_ancestors: bool) -> Result<()> {
        let lexical = if include_ancestors {
            Some(
                fs::canonicalize(path.parent().ok_or_else(invalid)?)?
                    .join(path.file_name().ok_or_else(invalid)?),
            )
        } else {
            None
        };
        let actual = match fs::canonicalize(path) {
            Ok(p) => p,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
                fs::canonicalize(path.parent().ok_or_else(invalid)?)?
                    .join(path.file_name().ok_or_else(invalid)?)
            }
            Err(e) => return Err(e),
        };
        for dir in [&self.dir, &self.cache] {
            let protected = fs::canonicalize(dir)?;
            if actual.starts_with(&protected)
                || lexical.as_ref().is_some_and(|p| {
                    p.starts_with(&protected)
                        || protected.starts_with(p)
                        || protected.starts_with(&actual)
                })
            {
                return Err(std::io::ErrorKind::PermissionDenied.into());
            }
        }
        Ok(())
    }
    fn prompt(&self, owner: &str, r: &Request) -> Result<Option<String>> {
        if r.action == "migrationTrash" {
            let state = self.writer.try_lock().map_err(|_| invalid())?;
            let proof = state
                .windows
                .get(owner)
                .and_then(|s| s.verified.as_ref())
                .ok_or_else(invalid)?;
            proof.validate(r)?;
            let (from, to) = proof.copy.paths();
            return Ok(Some(format!(
                "Move the original to Trash after rechecking the copy?\nOriginal: {from:?}\nVerified copy: {to:?}"
            )));
        }
        if r.action != "execute" {
            return Ok(None);
        }
        let state = self.writer.try_lock().map_err(|_| invalid())?;
        let pending = state
            .windows
            .get(owner)
            .and_then(|s| s.pending.as_ref())
            .ok_or_else(invalid)?;
        if r.plan.as_ref() != Some(&pending.token) || pending.created.elapsed().as_secs() > 600 {
            return Err(invalid());
        }
        let delete = pending.plan.action() == Action::Delete;
        if delete && r.confirmation.as_deref() != Some("DELETE") {
            return Err(invalid());
        }
        if !delete && !r.decisions.iter().any(|d| d.choice == "replace") {
            return Ok(None);
        }
        let paths = pending
            .plan
            .preview()
            .filter_map(|(src, dst, conflict)| {
                if delete {
                    src
                } else if conflict {
                    dst
                } else {
                    None
                }
            })
            .collect::<Vec<_>>();
        let verb = if delete {
            "Permanently delete"
        } else {
            "Allow replacement among"
        };
        let mut message = format!(
            "{verb} {} item(s), including any contents? This cannot be undone.",
            paths.len()
        );
        for path in paths.iter().take(5) {
            let display = format!("{path:?}");
            message.push('\n');
            message.extend(display.chars().take(400));
        }
        if paths.len() > 5 {
            message.push_str("\n…");
        }
        Ok(Some(message))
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
        self.protect(root, false)
            .map_err(|_| "Application storage is protected or unavailable.")?;
        work()
    }
    pub(crate) fn trash_verified(
        &self,
        owner: &str,
        scope: &explorer_platform::search::Scope,
        file: &explorer_application::duplicates::File,
        origin: &str,
        verify: &dyn Fn() -> Result<()>,
    ) -> Result<()> {
        let mut state = self.writer.try_lock().map_err(|_| invalid())?;
        scope.check_removal(file).map_err(Error::other)?;
        let path = scope.path().join(&file.path);
        let expected = file.id;
        let mut journal = OperationJournal::open(&self.dir)?;
        self.protect(&path, true)?;
        let native = NativePlatform::default();
        let stat = fs::symlink_metadata(&path)?;
        if !stat.is_file() || native.identity(&path, &stat)? != expected {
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
            plan.execute_verified_trash(&native, &mut journal, &token, &control, &|| {
                verify()?;
                scope.check_removal(file).map_err(Error::other)
            })?;
        let session = state.windows.entry(owner.into()).or_default();
        session.pending = None;
        session.cleanup_undo = false;
        session.undo = receipts;
        Ok(())
    }
    /// Hold the writer and journal across the entire immutable reviewed batch.
    pub(crate) fn cleanup_batch(
        &self,
        owner: &str,
        scope: &explorer_platform::search::Scope,
        files: &[&explorer_application::duplicates::File],
        verify: &dyn Fn(usize) -> Result<()>,
    ) -> Result<TrashBatch> {
        let mut state = self.writer.try_lock().map_err(|_| invalid())?;
        if files.is_empty() || files.len() > explorer_application::cleanup::MAX_PLAN {
            return Err(invalid());
        }
        let native = NativePlatform::default();
        let control = Control::default();
        let mut pairs = Vec::new();
        let mut ids = Vec::new();
        for file in files {
            scope.check_removal(file).map_err(Error::other)?;
            let path = scope.path().join(&file.path);
            self.protect(&path, true)?;
            ids.push(file.id);
            pairs.push((Some(path), None));
        }
        let plan = Plan::new(&native, Action::Trash, pairs, &control)?;
        if !plan.matches_selection(&ids, ids[0]) {
            return Err(invalid());
        }
        let mut journal = OperationJournal::open(&self.dir)?;
        let token = format!(
            "cleanup-{:x}-{}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map_err(Error::other)?
                .as_nanos(),
            std::process::id()
        );
        let mut batch = plan.execute_cleanup(&native, &mut journal, &token, &control, &|i| {
            verify(i)?;
            scope.check_removal(files[i]).map_err(Error::other)
        })?;
        if batch
            .outcomes
            .iter()
            .any(|s| matches!(s, TrashOutcome::Moved | TrashOutcome::Uncertain))
        {
            let session = state.windows.entry(owner.into()).or_default();
            session.pending = None;
            session.cleanup_undo = true;
            session.undo = std::mem::take(&mut batch.receipts);
        }
        Ok(batch)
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
        if r.action == "migrationKeep" {
            if session
                .verified
                .as_ref()
                .is_none_or(|v| r.plan.as_ref() != Some(&v.token))
            {
                return Err(invalid());
            }
            session.verified = None;
            return Ok(json!({"kept":true}));
        }
        if r.action == "migrationTrash" {
            let proof = session.verified.as_ref().ok_or_else(invalid)?;
            proof.validate(&r)?;
            let proof = session.verified.take().unwrap();
            let (src, dst) = proof.copy.paths();
            self.protect(src, true)?;
            self.protect(dst, true)?;
            migration::folders(src, dst)?;
            session.undo = proof.copy.trash(
                &n,
                &mut journal,
                &proof.token,
                c,
                &explorer_platform::providers::migration_removal,
                &|| {
                    explorer_platform::cleanup_activity::sample()
                        .check()
                        .map_err(Error::other)
                },
            )?;
            session.cleanup_undo = false;
            return Ok(json!({"trashed":true}));
        }
        if r.action == "cleanupHistory" {
            let undo = if session.cleanup_undo {
                session
                    .undo
                    .last()
                    .and_then(|r| r.restore(&n, c).ok())
                    .map(|_| "Restore from Trash")
            } else {
                None
            };
            return Ok(json!({"history":journal.cleanup_history()?,"undo":undo}));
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
                token,
                plan,
                paste,
                migration,
                ..
            } = session.pending.take().unwrap();
            let action = plan.action();
            for (src, dst, _) in plan.preview() {
                for p in src.into_iter().chain(dst) {
                    self.protect(p, true)?;
                    let root = explorer_platform::from_path(p.parent().ok_or_else(invalid)?);
                    let caps = engine
                        .provider()
                        .provider_info(&root)
                        .map_err(Error::other)?
                        .capabilities;
                    let allowed = if Some(p) == dst {
                        caps.write
                    } else {
                        match action {
                            Action::Trash => caps.trash,
                            Action::Delete => caps.delete,
                            Action::Rename | Action::Move | Action::Restore => caps.rename,
                            _ => caps.read,
                        }
                    };
                    if !allowed {
                        return Err(std::io::ErrorKind::PermissionDenied.into());
                    }
                }
            }
            if migration {
                if !decisions.is_empty() || r.confirmation.is_some() {
                    return Err(invalid());
                }
                let available = migration_space(&plan)?;
                let copy = plan.migrate(&n, &mut journal, &token, c, available)?;
                let files = copy.files();
                let mut removal = None;
                if explorer_platform::cleanup_activity::sample()
                    .check()
                    .is_ok()
                    && copy
                        .check_sources(c, &explorer_platform::providers::migration_removal)
                        .is_ok()
                {
                    let token = format!("original-{token}");
                    removal = Some(token.clone());
                    session.verified = Some(Migration {
                        token,
                        copy,
                        created: std::time::Instant::now(),
                    });
                }
                c.checkpoint()?;
                return Ok(json!({"verifiedFiles":files,"removal":removal}));
            }
            let receipts = plan.execute(&n, &mut journal, &token, &decisions, confirmed, c)?;
            if paste && action == Action::Move {
                state.clipboard = None
            }
            if action == Action::Restore {
                session.undo.pop();
            } else {
                session.cleanup_undo = false;
                session.undo = receipts
            }
            return Ok(json!({"done":true}));
        }
        if r.action == "cleanupRestore" && !session.cleanup_undo {
            return Err(invalid());
        }
        let plan = if matches!(r.action.as_str(), "undo" | "cleanupRestore") {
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
                    state.clipboard_owner = Some(owner.clone());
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
                "paste" | "migration" => {
                    let (action, items) = state
                        .clipboard
                        .as_ref()
                        .ok_or_else(|| Error::other("Copy or cut items first"))?;
                    if r.action == "migration" {
                        session.verified = None;
                        if *action != Action::Copy
                            || items.len() != 1
                            || state.clipboard_owner.as_ref() != Some(&owner)
                        {
                            return Err(invalid());
                        }
                        migration::folders(
                            &items[0].0,
                            &root.join(items[0].0.file_name().ok_or_else(invalid)?),
                        )?;
                    }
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
            for p in pairs.iter().flat_map(|(a, b)| a.iter().chain(b.iter())) {
                self.protect(p, true)?;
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
        let token = if plan.action() == Action::Restore && session.cleanup_undo {
            format!("recovery-{token}")
        } else {
            token
        };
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
        let available = if r.action == "migration" {
            let bytes = migration_space(&plan)?;
            plan.validate_migration(bytes)?;
            Some(bytes.to_string())
        } else {
            None
        };
        let result = json!({
            "available":available,
            "plan":token,"items":items,"operation":format!("{:?}",plan.action()),
            "transferBytes":plan.transfer_bytes().to_string()
        });
        session.pending = Some(Pending {
            created: std::time::Instant::now(),
            token,
            plan,
            paste: r.action == "paste",
            migration: r.action == "migration",
        });
        Ok(result)
    }
}
impl Request {
    fn valid(&self) -> bool {
        matches!(
            self.action.as_str(),
            "history"
                | "cleanupHistory"
                | "cleanupRestore"
                | "pause"
                | "resume"
                | "cancel"
                | "status"
                | "execute"
                | "undo"
                | "file"
                | "folder"
                | "duplicate"
                | "rename"
                | "link"
                | "trash"
                | "delete"
                | "cut"
                | "copy"
                | "paste"
                | "migration"
                | "migrationTrash"
                | "migrationKeep"
        ) && self
            .snapshot
            .as_ref()
            .is_none_or(|s| s.len() <= 20 && s.parse::<u64>().is_ok())
            && self.confirmation.as_ref().is_none_or(|s| s.len() <= 16)
            && self.plan.as_ref().is_none_or(|s| s.len() <= 64)
            && self.indices.len() <= 256
            && self.indices.iter().all(|&i| i < 200_000)
            && self.names.len() <= 256
            && self.names.iter().all(|s| s.len() <= 255)
            && self.decisions.len() <= 256
            && self.decisions.iter().all(|d| {
                d.index < 256
                    && d.name.as_ref().is_none_or(|s| s.len() <= 255)
                    && matches!(d.choice.as_str(), "skip" | "replace" | "both" | "rename")
            })
    }
}

use explorer_contracts::{ApiError, ErrorCode};
fn operation_error(error: Error) -> ApiError {
    use std::io::ErrorKind::*;
    let (code, message) = match error.kind() {
        StorageFull | QuotaExceeded => (
            ErrorCode::StorageUnavailable,
            "Free space on the destination and check the journal before retrying.",
        ),
        PermissionDenied => (
            ErrorCode::Forbidden,
            "Access denied. Check permissions and refresh the folder.",
        ),
        ReadOnlyFilesystem => (ErrorCode::ReadOnly, "Choose a writable destination."),
        NotFound | NotConnected | NetworkDown | StaleNetworkFileHandle => (
            ErrorCode::StorageUnavailable,
            "Item missing or storage disconnected. Reconnect and refresh.",
        ),
        Interrupted => (ErrorCode::Cancelled, "Operation cancelled."),
        AlreadyExists => (
            ErrorCode::InvalidRequest,
            "Destination exists. Choose another name.",
        ),
        InvalidInput => (
            ErrorCode::InvalidRequest,
            "Check names, selection and conflict choices.",
        ),
        _ => (
            ErrorCode::Internal,
            "Operation stopped. Refresh the folder and review the journal.",
        ),
    };
    ApiError {
        code,
        message: message.into(),
        retryable: false,
    }
}
#[tauri::command]
pub async fn file_operation(
    window: WebviewWindow,
    ops: State<'_, Arc<Operations>>,
    cache: State<'_, Arc<BrowseState>>,
    engine: State<'_, Arc<FilesystemEngine>>,
    request: Request,
) -> std::result::Result<Value, ApiError> {
    use explorer_application::AppError;
    let busy = || crate::api_error(AppError::Busy);
    let owner = window.label().to_owned();
    validate_request(&owner, request.version, &request.request_id).map_err(crate::api_error)?;
    if !request.valid() {
        return Err(crate::api_error(AppError::InvalidRequest));
    }
    let c = Arc::new(Control::default());
    {
        let mut active = ops.active.lock().map_err(|_| busy())?;
        if matches!(
            request.action.as_str(),
            "pause" | "resume" | "cancel" | "status"
        ) {
            let Some((label, control)) = active.as_ref() else {
                return Ok(json!({}));
            };
            if label != &owner {
                return Err(crate::api_error(AppError::Forbidden));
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
        if active.is_some() || cache.2.stopped() {
            return Err(busy());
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
        if let Some(message) = ops.prompt(&owner, &request).map_err(operation_error)?
            && !crate::native::on_ui(&window, move || {
                explorer_platform::desktop::confirm_destructive(&message)
            })
            .unwrap_or(false)
        {
            return Err(operation_error(std::io::ErrorKind::Interrupted.into()));
        }
        let _lease = cache
            .2
            .enter()
            .ok_or_else(|| operation_error(std::io::ErrorKind::Interrupted.into()))?;
        ops.work(owner, request, &cache, &engine, &c)
            .map_err(operation_error)
    });
    let mut last = 0;
    loop {
        match tokio::time::timeout(std::time::Duration::from_secs(60), &mut worker).await {
            Ok(result) => return result.map_err(|_| crate::api_error(AppError::Internal))?,
            Err(_) => {
                let (activity, paused) = monitor.activity();
                if activity == last && !paused {
                    monitor.cancel();
                    return Err(ApiError { code:ErrorCode::TimedOut, message:"Storage stopped responding. Cancellation requested. Check the journal before retrying.".into(), retryable:false });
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
        transfer_fixture(false)
    }
    #[test]
    fn migration_requires_copy_then_separate_approval() {
        transfer_fixture(true)
    }

    fn transfer_fixture(migration: bool) {
        let dir = tempfile::Builder::new()
            .prefix("migration-fixture")
            .tempdir_in(std::env::current_dir().unwrap())
            .unwrap();
        let source = dir.path().join("source");
        let target = dir.path().join("destination");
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
        if migration {
            let review = json!({"action":"migration","snapshot":b});
            assert!(run("main", review.clone()).is_err());
            run("main", json!({"action":"copy","snapshot":a,"indices":[0]})).unwrap();
            assert!(run("workspace-1", review.clone()).is_err());
            assert!(run("main", json!({"action":"migration","snapshot":a})).is_err());
            let plan = run("main", review.clone()).unwrap();
            let execute = json!({"action":"execute","plan":plan["plan"]});
            let result = run("main", execute.clone()).unwrap();
            assert_eq!(result["verifiedFiles"], 1);
            assert!(run("main", execute).is_err());
            assert_eq!(fs::read(target.join("a")).unwrap(), b"unchanged");
            assert_eq!(fs::read(source.join("a")).unwrap(), b"unchanged");
            assert!(
                run(
                    "main",
                    json!({"action":"migrationTrash","plan":result["removal"]})
                )
                .is_err()
            );
            if result["removal"].is_string() {
                let trash = json!({"action":"migrationTrash","plan":result["removal"],"confirmation":"TRASH","version":1,"requestId":"test"});
                assert!(
                    ops.prompt("main", &serde_json::from_value(trash.clone()).unwrap())
                        .unwrap()
                        .is_some()
                );
                assert!(run("workspace-1", trash.clone()).is_err());
                fs::write(target.join("a"), b"changed").unwrap();
                assert!(run("main", trash).is_err());
            }
            assert!(run("main", review).is_err());
            assert_eq!(fs::read(source.join("a")).unwrap(), b"unchanged");
            return;
        }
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
        let proposal = run(
            "main",
            json!({"action":"delete","snapshot":browse(&source),"indices":[0]}),
        )
        .unwrap();
        let request = |confirmation: &str| {
            serde_json::from_value::<Request>(json!({"version":1,"requestId":"test","action":"execute","plan":proposal["plan"],"confirmation":confirmation})).unwrap()
        };
        assert!(ops.prompt("workspace-1", &request("DELETE")).is_err());
        assert!(ops.prompt("main", &request("")).is_err());
        assert!(
            ops.prompt("main", &request("DELETE"))
                .unwrap()
                .unwrap()
                .contains("Permanently delete 1")
        );
        assert!(source.join("a").exists());
    }

    #[test]
    fn interrupted_batch_rename_reopens_without_replaying_any_item() -> Result<()> {
        const WORKER: &str = "EXPLORER_RENAME_CRASH_PARENT";
        if let Some(parent) = std::env::var_os(WORKER) {
            let fixture = tempfile::tempdir_in(parent)?;
            let root = fixture.path();
            struct ExitOnSecond(OperationJournal);
            impl Journal for ExitOnSecond {
                fn record(
                    &mut self,
                    id: &str,
                    index: usize,
                    phase: &str,
                    paths: &[&std::path::Path],
                ) -> Result<()> {
                    self.0.record(id, index, phase, paths)?;
                    if index == 1 && phase == "published" {
                        std::process::exit(73);
                    }
                    Ok(())
                }
            }
            let mut items = Vec::new();
            for name in ["one", "two", "three"] {
                let from = root.join(name);
                fs::write(&from, name)?;
                items.push((Some(from), Some(root.join(format!("new-{name}")))));
            }
            let n = NativePlatform::default();
            let c = Control::default();
            let plan = Plan::new(&n, Action::Rename, items, &c)?;
            let mut journal = ExitOnSecond(OperationJournal::open(root)?);
            plan.execute(&n, &mut journal, "batch", &[], false, &c)?;
            panic!("expected interruption after second rename");
        }
        let parent = tempfile::tempdir()?;
        let child = std::process::Command::new(std::env::current_exe()?)
            .args([
                "--exact",
                "operations::tests::interrupted_batch_rename_reopens_without_replaying_any_item",
            ])
            .env(WORKER, parent.path())
            .output()?;
        assert_eq!(child.status.code(), Some(73), "{child:?}");
        let root = fs::read_dir(parent.path())?.next().unwrap()?.path();
        for _ in 0..3 {
            let db = OperationJournal::open(&root)?;
            assert_eq!(db.interrupted()?, 2);
            let rows = db.recent()?;
            assert_eq!(rows.len(), 3);
            assert!(rows[0].contains("batch #2 · published"));
            assert!(rows[1].contains("Only the plan was recorded") && rows[1].contains("three"));
            assert!(rows[2].contains("batch #1 · completed"));
            for name in ["one", "two"] {
                assert_eq!(fs::read_to_string(root.join(format!("new-{name}")))?, name);
                assert!(!root.join(name).exists());
            }
            assert_eq!(fs::read_to_string(root.join("three"))?, "three");
            assert!(!root.join("new-three").exists());
        }
        Ok(())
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

#[cfg(test)]
mod security_tests {
    use super::*;
    #[test]
    fn rejects_invalid_payload_and_redacts_os_errors() {
        let mut request = json!({"version":1,"requestId":"a","action":"execute"});
        for (field, value) in [
            ("path", json!("/private")),
            ("action", json!("shell")),
            ("plan", json!("x".repeat(65))),
            (
                "decisions",
                json!([{"index":257,"choice":"replace","remaining":false}]),
            ),
        ] {
            request[field] = value;
            assert!(!serde_json::from_value::<Request>(request.clone()).is_ok_and(|r| r.valid()));
            request.as_object_mut().unwrap().remove(field);
            request["action"] = json!("execute");
        }
        for kind in [
            std::io::ErrorKind::NotConnected,
            std::io::ErrorKind::PermissionDenied,
            std::io::ErrorKind::StorageFull,
        ] {
            let e = operation_error(Error::new(kind, "/private/my-secret"));
            assert!(!e.retryable && !e.message.contains("private"));
        }
    }
    #[test]
    fn denies_application_storage_and_ancestors() {
        let dir = tempfile::tempdir().unwrap();
        let data = dir.path().join("data");
        let cache = dir.path().join("cache");
        fs::create_dir(&data).unwrap();
        fs::create_dir(&cache).unwrap();
        let ops = Operations::with_cache(data.clone(), cache.clone());
        for path in [&data, &cache] {
            assert!(ops.protect(&path.join("new"), true).is_err());
            assert!(ops.archive_access(path, || Ok(())).is_err());
        }
        assert!(ops.protect(dir.path(), true).is_err());
        assert!(ops.protect(&dir.path().join("data2"), true).is_ok());
    }
}

#[cfg(all(test, target_os = "macos"))]
#[test]
#[ignore = "uses native Trash with two generated disposable files"]
fn native_cleanup_batch_recovery() {
    use explorer_application::search::Policy;
    use explorer_platform::search::Scope;
    let dir = tempfile::Builder::new()
        .prefix("recovery-fixture")
        .tempdir_in(std::env::current_dir().unwrap())
        .unwrap();
    let journal = tempfile::tempdir().unwrap();
    let ops = Operations::new(journal.path().into());
    let n = Arc::new(NativePlatform::default());
    let root = dir.path();
    let scope = Scope::for_cleanup(
        root,
        n.identity(root, &fs::metadata(root).unwrap()).unwrap(),
        Policy::new(Vec::new(), false).unwrap(),
    )
    .unwrap();
    let names = ["cleanup-restore-first.txt", "cleanup-restore-second.txt"];
    let files = names.map(|name| {
        fs::write(root.join(name), name).unwrap();
        scope.resolve(name).unwrap().snapshot().unwrap()
    });
    let batch = ops
        .cleanup_batch("main", &scope, &[&files[0], &files[1]], &|i| {
            if fs::read(root.join(names[i]))? != names[i].as_bytes() {
                return Err(invalid());
            }
            Ok(())
        })
        .unwrap();
    assert_eq!(batch.outcomes, [TrashOutcome::Moved; 2]);
    let cache = BrowseState::default();
    let engine = FilesystemEngine::new(n, Default::default()).unwrap();
    let run = |owner: &str, action: &str, plan: Value| {
        ops.work(
            owner.into(),
            serde_json::from_value(
                json!({"version":1,"requestId":"test","action":action,"plan":plan}),
            )
            .unwrap(),
            &cache,
            &engine,
            &Control::default(),
        )
    };
    assert!(run("other", "cleanupRestore", Value::Null).is_err());
    for name in names.into_iter().rev() {
        assert!(!root.join(name).exists());
        let p = run("main", "cleanupRestore", Value::Null).unwrap();
        assert_eq!(p["operation"], "Restore");
        assert_eq!(p["items"][0]["to"], root.join(name).to_str().unwrap());
        run("main", "execute", p["plan"].clone()).unwrap();
        assert!(run("main", "execute", p["plan"].clone()).is_err());
        assert_eq!(fs::read(root.join(name)).unwrap(), name.as_bytes());
    }
    let history = run("main", "cleanupHistory", Value::Null).unwrap();
    assert_eq!(history["history"].as_array().unwrap().len(), 4);
    assert!(history["undo"].is_null());
}
