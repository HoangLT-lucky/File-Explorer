//! No-follow traversal and native candidate discovery. All callers run on blocking workers.
use crate::{NativePlatform, from_path};
use explorer_application::{
    filesystem::{FileKind, FilesystemProvider, FsMetadata, ObjectId},
    operations::Native,
    platform::{Knowledge, NativePath},
    search::{Entry, Policy, Result},
};
use std::{
    fs::{self, File},
    path::{Component, Path, PathBuf},
};

const DENIED: &str = "Choose an accessible, local folder outside protected system directories.";
pub type Listing<'a> = dyn Fn(&NativePath, &FsMetadata) -> Option<Vec<NativePath>> + 'a;
type Paths = std::iter::Peekable<Box<dyn Iterator<Item = std::io::Result<PathBuf>>>>;

// Open the directory even on a hit. Current list permission is mandatory.
// Never accept an empty-folder claim from cached observations.
fn listing(path: &Path, meta: &FsMetadata, lookup: Option<&Listing<'_>>) -> std::io::Result<Paths> {
    let live = fs::read_dir(path)?;
    let root = from_path(path);
    let cached = lookup
        .and_then(|get| get(&root, meta))
        .filter(|v| !v.is_empty());
    let iter: Box<dyn Iterator<Item = std::io::Result<PathBuf>>> = match cached {
        Some(names) => Box::new(names.into_iter().map(move |name| {
            let full = explorer_application::disk_usage::join(&root, &name)
                .ok_or(std::io::ErrorKind::InvalidData)?;
            crate::to_path(&full).map_err(|_| std::io::ErrorKind::InvalidData.into())
        })),
        None => Box::new(live.map(|entry| entry.map(|e| e.path()))),
    };
    Ok(iter.peekable())
}
pub struct Scope {
    root: PathBuf,
    id: ObjectId,
    pub policy: Policy,
    cleanup: bool,
}
pub struct Candidate {
    pub entry: Entry,
    pub stamp: String,
    path: PathBuf,
    parent: ObjectId,
    meta: FsMetadata,
}
fn inspect(path: &Path) -> Result<FsMetadata> {
    let meta = NativePlatform::default()
        .inspect(&from_path(path))
        .map_err(|_| DENIED)?;
    if !matches!(meta.kind, FileKind::Directory | FileKind::File)
        || !meta.resident()
        || meta.object_id.is_none()
    {
        return Err(DENIED);
    }
    Ok(meta)
}
impl Candidate {
    pub fn metadata(&self) -> &FsMetadata {
        &self.meta
    }
    pub fn allocation(&self) -> Option<u64> {
        #[cfg(target_os = "macos")]
        {
            let mut facts = self.meta.clone();
            crate::macos::allocation_facts(&self.path, &mut facts);
            if let Some(private) = facts.private_size {
                return Some(private.min(facts.allocated_size?));
            }
            if facts.clone_id.is_some() {
                return None;
            }
        }
        self.meta.allocated_size
    }
    pub fn snapshot(&self) -> Result<explorer_application::duplicates::File> {
        Ok(explorer_application::duplicates::File {
            path: self.entry.path.clone(),
            id: self.meta.object_id.ok_or(DENIED)?,
            parent: self.parent,
            size: self.meta.logical_size.ok_or(DENIED)?,
            modified: self.meta.modified.ok_or(DENIED)?,
            created: self.meta.created,
            links: self.meta.link_count,
            read_only: self.meta.permissions.read_only,
        })
    }
    pub fn source(&self) -> Result<File> {
        let current = inspect(&self.path)?;
        if current.object_id != self.meta.object_id || current.modified != self.meta.modified {
            return Err(DENIED);
        }
        let file = crate::thumbnail::open_source(
            self.path.parent().ok_or(DENIED)?,
            Path::new(self.path.file_name().ok_or(DENIED)?),
            self.parent,
            current.object_id.ok_or(DENIED)?,
        )
        .map_err(|_| DENIED)?;
        if !crate::preview::matches_snapshot(
            &self.path,
            &file.metadata().map_err(|_| DENIED)?,
            &self.meta,
        ) {
            return Err(DENIED);
        }
        Ok(file)
    }
}
fn protected_folder_hint(path: &Path) -> bool {
    use explorer_application::cleanup::rules;
    let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
        return false;
    };
    let parent = path
        .parent()
        .and_then(|p| p.file_name())
        .and_then(|s| s.to_str())
        .unwrap_or_default();
    rules::developer_directory(name).is_some()
        || rules::media_directory(parent, name).is_some()
        || explorer_application::cleanup::gaming::directory(parent, name).is_some()
}

fn cleanup_allowed(path: &Path, meta: &FsMetadata) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        // FILE_ATTRIBUTE_SYSTEM and all reparse points.
        if !fs::symlink_metadata(path).is_ok_and(|m| m.file_attributes() & 0x404 == 0) {
            return false;
        }
    }
    let Some(name) = path.file_name().and_then(|s| s.to_str()) else {
        return false;
    };
    let lower = name.trim_end_matches([' ', '.']).to_lowercase();
    let parent = path
        .parent()
        .and_then(|p| p.file_name())
        .and_then(|s| s.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase();
    if !explorer_application::cleanup::gaming::child_allowed(&parent, &lower)
        || (parent == "shadercache" && (name != lower || meta.kind != FileKind::Directory))
        || (lower == "shadercache" && parent != "steamapps")
        || (parent == "steamapps" && lower != "shadercache" && meta.kind != FileKind::File)
    {
        return false;
    }
    !(meta.kind == FileKind::Directory
        && explorer_application::cleanup::rules::media_container(&lower))
        && !explorer_application::cleanup::general::private_store(&lower)
        && !meta.hidden
        && meta.package == Knowledge::No
        && meta.application_bundle != Knowledge::Yes
        && !name.chars().any(char::is_control)
        && !name.contains([
            '\u{202a}', '\u{202b}', '\u{202c}', '\u{202d}', '\u{202e}', '\u{2066}', '\u{2067}',
            '\u{2068}', '\u{2069}',
        ])
        && !matches!(
            lower.as_str(),
            "application support"
                | "applications"
                | "opt"
                | "cores"
                | "net"
                | "efi"
                | "bootcamp"
                | "perflogs"
                | "windows.old"
                | "msocache"
                | "program files (arm)"
                | "documents and settings"
                | "system32"
                | "syswow64"
                | "winsxs"
                | "drivers"
                | "volumes"
                | "containers"
                | "group containers"
                | "backups.backupdb"
        )
        && ![
            ".bundle",
            ".framework",
            ".plugin",
            ".kext",
            ".photoslibrary",
            ".photolibrary",
            ".systemextension",
            ".sparsebundle",
            ".sys",
            ".dll",
            ".dylib",
        ]
        .iter()
        .any(|suffix| lower.ends_with(suffix))
}
impl Scope {
    pub fn for_cleanup(path: &Path, id: ObjectId, policy: Policy) -> Result<Self> {
        let mut scope = Self::new(path, id, policy)?;
        for ancestor in scope.root.ancestors().take_while(|p| p.parent().is_some()) {
            #[cfg(target_os = "macos")]
            if ancestor == Path::new("/Volumes") {
                continue;
            }
            if ancestor
                .file_name()
                .is_some_and(|s| s.eq_ignore_ascii_case("shadercache"))
                || protected_folder_hint(ancestor)
                || !cleanup_allowed(ancestor, &inspect(ancestor)?)
            {
                return Err(DENIED);
            }
        }
        scope.cleanup = true;
        scope.check()?;
        Ok(scope)
    }
    pub fn new(path: &Path, id: ObjectId, policy: Policy) -> Result<Self> {
        Self::new_scoped(path, id, policy, false)
    }
    /// Drive roots are allowed only for direct, read-only file search. Duplicate and
    /// cleanup scopes retain the original root prohibition.
    pub fn for_direct_file_search(path: &Path, id: ObjectId, policy: Policy) -> Result<Self> {
        Self::new_scoped(path, id, policy, true)
    }
    fn new_scoped(
        path: &Path,
        id: ObjectId,
        policy: Policy,
        allow_drive_root: bool,
    ) -> Result<Self> {
        if !crate::paths::valid_root(path) || path.components().any(|c| c == Component::ParentDir) {
            return Err(DENIED);
        }
        if inspect(path)?.object_id != Some(id) {
            return Err(DENIED);
        }
        let root = fs::canonicalize(path).map_err(|_| DENIED)?;
        let protected = root.components().any(|part| match part {
            Component::Normal(name) => name.to_str().is_none_or(Policy::protected),
            _ => false,
        });
        if (!allow_drive_root && root.parent().is_none())
            || protected
            || root.as_os_str().len() > 4096
        {
            return Err(DENIED);
        }
        let scope = Self {
            root,
            id,
            policy,
            cleanup: false,
        };
        scope.check()?;
        Ok(scope)
    }
    pub fn path(&self) -> &Path {
        &self.root
    }
    pub fn check(&self) -> Result<()> {
        let meta = inspect(&self.root)?;
        if meta.object_id != Some(self.id)
            || meta.kind != FileKind::Directory
            || (self.cleanup
                && (!cleanup_allowed(&self.root, &meta)
                    || fs::canonicalize(&self.root).map_err(|_| DENIED)? != self.root))
        {
            return Err(DENIED);
        }
        Ok(())
    }
    // A previously opened ReadDir can outlive a rename. Check the path again
    // before using a child name obtained from that directory stream.
    fn verify_parent(path: &Path, expected: ObjectId) -> Result<()> {
        let parent = path.parent().ok_or(DENIED)?;
        let stat = fs::symlink_metadata(parent).map_err(|_| DENIED)?;
        if !stat.is_dir()
            || NativePlatform::default().identity(parent, &stat).ok() != Some(expected)
            || crate::filesystem::base_metadata(parent, &stat).cloud_placeholder != Knowledge::No
        {
            return Err(DENIED);
        }
        Ok(())
    }
    fn child(&self, path: &Path) -> Result<FsMetadata> {
        let name = path.file_name().and_then(|s| s.to_str()).ok_or(DENIED)?;
        if self.policy.excludes(name)
            || name.chars().any(char::is_control)
            || path.as_os_str().len() > 4096
        {
            return Err(DENIED);
        }
        let m = inspect(path)?;
        if (self.cleanup && !cleanup_allowed(path, &m))
            || m.hidden
            || m.object_id.is_none_or(|k| k.volume != self.id.volume)
        {
            return Err(DENIED);
        }
        Ok(m)
    }
    fn candidate(&self, path: &Path, parent: ObjectId, meta: FsMetadata) -> Result<Candidate> {
        let relative = path
            .strip_prefix(&self.root)
            .map_err(|_| DENIED)?
            .to_str()
            .ok_or(DENIED)?;
        let entry = Entry {
            path: relative.replace(std::path::MAIN_SEPARATOR, "/"),
            size: meta.logical_size.unwrap_or(0),
            modified: meta.modified.and_then(|m| m.seconds.try_into().ok()),
            metadata: if meta.permissions.read_only {
                "read-only"
            } else {
                "writable"
            }
            .into(),
            ..Default::default()
        };
        let stamp = format!(
            "{:?}/{:?}/{}/{}",
            meta.object_id, meta.modified, entry.size, entry.metadata
        );
        Ok(Candidate {
            entry,
            stamp,
            path: path.into(),
            parent,
            meta,
        })
    }
    pub fn check_removal_root(&self) -> Result<()> {
        self.check()?;
        self.check_protected_components()?;
        crate::cleanup_safety::check_storage(&self.root, &self.root)
    }

    fn check_protected_components(&self) -> Result<()> {
        for part in self.root.components() {
            if let Component::Normal(name) = part {
                explorer_application::cleanup_safety::component(name.to_str().ok_or(DENIED)?)?;
            }
        }
        Ok(())
    }

    /// Rebuild the stricter cleanup scope even for a duplicate comparison.
    /// Use the original root identity, not the current occupant of the path.
    pub fn check_removal(&self, file: &explorer_application::duplicates::File) -> Result<()> {
        use explorer_application::cleanup_safety;
        cleanup_safety::target(file)?;
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map_err(|_| DENIED)?
            .as_secs() as i64;
        explorer_application::cleanup::general::retention(file, now)?;
        self.check_protected_components()?;
        let scope = Self::for_cleanup(
            &self.root,
            self.id,
            Policy {
                excluded: self.policy.excluded.clone(),
                content: false,
            },
        )?;
        let candidate = scope.resolve(&file.path)?;
        if candidate.snapshot()? != *file {
            return Err(DENIED);
        }
        crate::cleanup_safety::check(&candidate.path)?;
        if scope.resolve(&file.path)?.snapshot()? != *file {
            return Err(DENIED);
        }
        Ok(())
    }

    /// Recheck every ancestor of indexed and native hits before disclosing a path.
    pub fn resolve(&self, relative: &str) -> Result<Candidate> {
        self.check()?;
        let mut path = self.root.clone();
        let mut parent = self.id;
        if relative.split('/').count() > 64 {
            return Err(DENIED);
        }
        let mut parts = Path::new(relative).components().peekable();
        while let Some(Component::Normal(name)) = parts.next() {
            path.push(name);
            let m = self.child(&path)?;
            if parts.peek().is_none() && m.kind == FileKind::File {
                let candidate = self.candidate(&path, parent, m)?;
                if candidate.entry.path != relative {
                    return Err(DENIED);
                }
                return Ok(candidate);
            }
            if m.kind != FileKind::Directory {
                return Err(DENIED);
            }
            parent = m.object_id.ok_or(DENIED)?;
        }
        Err(DENIED)
    }
    pub fn walk(
        &self,
        cancel: &dyn Fn() -> bool,
        visit: impl FnMut(Candidate) -> Result<bool>,
    ) -> Result<u64> {
        self.walk_entries(cancel, false, visit)
    }
    pub fn walk_entries(
        &self,
        cancel: &dyn Fn() -> bool,
        include_empty: bool,
        visit: impl FnMut(Candidate) -> Result<bool>,
    ) -> Result<u64> {
        self.walk_with_depth(cancel, include_empty, true, None, visit)
    }
    pub fn walk_cleanup(
        &self,
        cancel: &dyn Fn() -> bool,
        lookup: Option<&Listing<'_>>,
        visit: impl FnMut(Candidate) -> Result<bool>,
    ) -> Result<u64> {
        if !self.cleanup {
            return Err(DENIED);
        }
        self.walk_with_depth(cancel, true, true, lookup, visit)
    }
    /// A nonrecursive, read-only search visits files immediately within the scope.
    pub fn walk_shallow(
        &self,
        cancel: &dyn Fn() -> bool,
        visit: impl FnMut(Candidate) -> Result<bool>,
    ) -> Result<u64> {
        self.walk_with_depth(cancel, false, false, None, visit)
    }
    fn walk_with_depth(
        &self,
        cancel: &dyn Fn() -> bool,
        include_empty: bool,
        recursive: bool,
        lookup: Option<&Listing<'_>>,
        mut visit: impl FnMut(Candidate) -> Result<bool>,
    ) -> Result<u64> {
        self.check()?;
        let mut stack = vec![(
            listing(&self.root, &inspect(&self.root)?, lookup).map_err(|_| DENIED)?,
            self.id,
        )];
        let mut skipped = 0;
        while let Some((dir, parent)) = stack.last_mut() {
            if cancel() {
                return Err("Cancelled.");
            }
            let Some(next) = dir.next() else {
                stack.pop();
                continue;
            };
            let Ok(path) = next else {
                skipped += 1;
                continue;
            };
            Self::verify_parent(&path, *parent)?;
            // Protected stores are opaque. Observe the directory itself even for
            // target/node_modules, never enter it or override a user exclusion.
            if self.cleanup
                && include_empty
                && let Some(name) = path.file_name().and_then(|s| s.to_str())
                && protected_folder_hint(&path)
            {
                if path.as_os_str().len() <= 4096
                    && self
                        .policy
                        .excluded
                        .binary_search(&name.to_lowercase())
                        .is_err()
                    && let Ok(m) = inspect(&path)
                    && m.kind == FileKind::Directory
                    && m.object_id.is_some_and(|id| id.volume == self.id.volume)
                    && cleanup_allowed(&path, &m)
                {
                    if !visit(self.candidate(&path, *parent, m)?)? {
                        break;
                    }
                } else {
                    skipped += 1;
                }
                continue;
            }
            let Ok(m) = self.child(&path) else {
                skipped += 1;
                continue;
            };
            if m.kind == FileKind::Directory {
                if !recursive {
                    continue;
                }
                let parent_id = *parent;
                if stack.len() < 64
                    && let Ok(mut sub) = listing(&path, &m, lookup)
                    && inspect(&path).is_ok_and(|s| s.object_id == m.object_id)
                {
                    // Any raw entry, even hidden, excluded or unreadable, prevents an empty result.
                    if include_empty && sub.peek().is_none() {
                        if !visit(self.candidate(&path, parent_id, m)?)? {
                            break;
                        }
                    } else {
                        stack.push((sub, m.object_id.ok_or(DENIED)?));
                    }
                } else {
                    skipped += 1
                }
            } else if !visit(self.candidate(&path, *parent, m)?)? {
                break;
            }
        }
        self.check()?;
        Ok(skipped)
    }
}

pub fn watch<F: Fn() + Send + 'static>(path: &Path, changed: F) -> Result<impl Send + use<F>> {
    use notify::{Event, EventKind, RecursiveMode, Watcher};
    let mut watcher = notify::recommended_watcher(move |event: notify::Result<Event>| {
        if !matches!(
            event,
            Ok(Event {
                kind: EventKind::Access(_),
                ..
            })
        ) {
            changed();
        }
    })
    .map_err(|_| DENIED)?;
    watcher
        .watch(path, RecursiveMode::Recursive)
        .map_err(|_| DENIED)?;
    Ok(watcher)
}

#[cfg(target_os = "macos")]
pub const NATIVE_NAME: &str = "Spotlight";
#[cfg(windows)]
pub const NATIVE_NAME: &str = "Windows Search";

#[cfg(target_os = "macos")]
pub fn native(
    scope: &Scope,
    needle: &str,
    cancel: &dyn Fn() -> bool,
    mut visit: impl FnMut(Candidate) -> Result<bool>,
) -> Result<u64> {
    use std::{
        io::{BufRead, BufReader, Read},
        process::{Command, Stdio},
        sync::mpsc,
        time::{Duration, Instant},
    };
    const ERROR: &str = "Spotlight unavailable or timed out. Try direct search.";
    if !needle
        .chars()
        .all(|c| c.is_alphanumeric() || " ._-".contains(c))
    {
        return Err("Use a simple name or extension for Spotlight.");
    }
    let mut child = Command::new("/usr/bin/mdfind")
        .args(["-0", "-onlyin"])
        .arg(scope.path())
        .arg(format!("kMDItemFSName == \"*{needle}*\"cd"))
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|_| ERROR)?;
    let output = child.stdout.take().ok_or(ERROR)?;
    let (tx, rx) = mpsc::sync_channel(32);
    let reader = std::thread::spawn(move || {
        let mut stream = BufReader::new(output);
        loop {
            let mut buf = Vec::new();
            if !matches!(
                stream.by_ref().take(4097).read_until(0, &mut buf),
                Ok(1..=4096)
            ) || buf.pop() != Some(0)
            {
                break;
            }
            if tx.send(buf).is_err() {
                break;
            }
        }
    });
    let start = Instant::now();
    let mut skipped = 0;
    let result = loop {
        if cancel() {
            break Err("Cancelled.");
        }
        if start.elapsed() > Duration::from_secs(30) {
            break Err(ERROR);
        }
        match rx.recv_timeout(Duration::from_millis(50)) {
            Ok(bytes) => {
                let hit = std::str::from_utf8(&bytes)
                    .ok()
                    .and_then(|s| Path::new(s).strip_prefix(scope.path()).ok())
                    .and_then(Path::to_str)
                    .and_then(|s| scope.resolve(s).ok());
                let Some(file) = hit else {
                    skipped += 1;
                    continue;
                };
                match visit(file) {
                    Ok(true) => {}
                    Ok(false) => break Ok(skipped),
                    Err(e) => break Err(e),
                }
            }
            Err(mpsc::RecvTimeoutError::Timeout) => continue,
            Err(_) => match child.try_wait() {
                Ok(Some(status)) if status.success() => break Ok(skipped),
                Ok(None) => std::thread::sleep(Duration::from_millis(5)),
                _ => break Err(ERROR),
            },
        }
    };
    drop(rx);
    let _ = child.kill();
    let _ = child.wait();
    let _ = reader.join();
    result
}

#[cfg(windows)]
pub fn native(
    scope: &Scope,
    needle: &str,
    cancel: &dyn Fn() -> bool,
    mut visit: impl FnMut(Candidate) -> Result<bool>,
) -> Result<u64> {
    use std::time::{Duration, Instant};
    use windows::{
        Storage::{
            Search::{FolderDepth, IndexedState, IndexerOption, QueryOptions},
            StorageFolder,
        },
        Win32::System::WinRT::{RO_INIT_MULTITHREADED, RoInitialize, RoUninitialize},
        core::HSTRING,
    };
    const ERROR: &str = "Windows Search unavailable. Try direct search.";
    if needle.is_empty()
        || !needle
            .chars()
            .all(|c| c.is_alphanumeric() || " ._-".contains(c))
    {
        return Err(ERROR);
    }
    scope.check()?;
    // WinRT uses DOS paths. Keep the canonical verbatim root for identity checks.
    // Decline network scopes and names which cannot round-trip exactly.
    let root = scope.path().to_str().ok_or(ERROR)?;
    let dos = Path::new(root.strip_prefix(r"\\?\").ok_or(ERROR)?);
    if !matches!(dos.components().next(), Some(Component::Prefix(p)) if matches!(p.kind(), std::path::Prefix::Disk(_)))
        || fs::canonicalize(dos).ok().as_deref() != Some(scope.path())
    {
        return Err(ERROR);
    }
    struct Apartment;
    impl Drop for Apartment {
        fn drop(&mut self) {
            // SAFETY: one successful initialization on this worker, after all WinRT objects drop.
            unsafe { RoUninitialize() }
        }
    }
    // SAFETY: no pointers. Apartment conflicts fall back to direct search.
    unsafe { RoInitialize(RO_INIT_MULTITHREADED) }.map_err(|_| ERROR)?;
    let _apartment = Apartment;
    let start = Instant::now();
    macro_rules! wait {
        ($operation:expr) => {{
            let op = $operation.map_err(|_| ERROR)?;
            // AsyncStatus::Started is zero. Never wait on the renderer thread.
            while op.Status().map_err(|_| ERROR)?.0 == 0 {
                if cancel() || start.elapsed() > Duration::from_secs(30) {
                    let _ = op.Cancel();
                    return Err(if cancel() { "Cancelled." } else { ERROR });
                }
                std::thread::sleep(Duration::from_millis(15));
            }
            op.GetResults().map_err(|_| ERROR)?
        }};
    }
    let folder = wait!(StorageFolder::GetFolderFromPathAsync(&HSTRING::from(dos)));
    if wait!(folder.GetIndexedStateAsync()) != IndexedState::FullyIndexed {
        return Err(ERROR);
    }
    let options = QueryOptions::new().map_err(|_| ERROR)?;
    options
        .SetFolderDepth(FolderDepth::Deep)
        .map_err(|_| ERROR)?;
    options
        .SetIndexerOption(IndexerOption::OnlyUseIndexer)
        .map_err(|_| ERROR)?;
    options
        .SetApplicationSearchFilter(&HSTRING::from(format!("System.FileName:~=\"{needle}\"")))
        .map_err(|_| ERROR)?;
    if !folder.AreQueryOptionsSupported(&options).unwrap_or(false) {
        return Err(ERROR);
    }
    let query = folder
        .CreateFileQueryWithOptions(&options)
        .map_err(|_| ERROR)?;
    let mut offset = 0;
    let mut skipped = 0;
    loop {
        if cancel() {
            return Err("Cancelled.");
        }
        if start.elapsed() > Duration::from_secs(30) {
            return Err(ERROR);
        }
        let files = wait!(query.GetFilesAsync(offset, 64));
        let count = files.Size().map_err(|_| ERROR)?;
        if count == 0 {
            return Ok(skipped);
        }
        for i in 0..count {
            if cancel() {
                return Err("Cancelled.");
            }
            let candidate = files
                .GetAt(i)
                .and_then(|file| file.Path())
                .ok()
                .and_then(|path| String::from_utf16(&path).ok())
                .and_then(|path| {
                    Path::new(&path)
                        .strip_prefix(dos)
                        .ok()?
                        .to_str()
                        .map(|s| s.replace('\\', "/"))
                })
                .and_then(|name| scope.resolve(&name).ok());
            if let Some(file) = candidate {
                if !visit(file)? {
                    return Ok(skipped);
                }
            } else {
                skipped += 1;
            }
        }
        offset = offset.checked_add(count).ok_or(ERROR)?;
    }
}
