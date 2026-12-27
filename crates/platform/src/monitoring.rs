//! Native notifications are hints. Reconcile immediate children without following links.
use crate::{NativePlatform, to_path};
use explorer_application::{
    filesystem::{FileKind, FilesystemProvider},
    operations::Native,
    platform::VolumeProvider,
};
use notify::{RecommendedWatcher, RecursiveMode, Watcher};
use std::{
    collections::{HashMap, HashSet},
    fs,
    hash::{DefaultHasher, Hash, Hasher},
    path::{Path, PathBuf},
    sync::{
        Arc,
        atomic::{AtomicUsize, Ordering},
    },
    time::{Duration, Instant, SystemTime},
};

const LIMIT: usize = 4096;
const OVERFLOW: usize = 1024;
#[derive(Debug, PartialEq, Eq)]
pub enum Change {
    Created(PathBuf, bool),
    Removed(PathBuf, bool),
    Modified(PathBuf),
    Renamed(PathBuf, PathBuf),
    Rescan,
    Mounted(PathBuf),
    Unmounted(PathBuf),
}

#[derive(Hash, Eq, PartialEq)]
struct Stamp {
    directory: bool,
    size: u64,
    modified: Option<SystemTime>,
    created: Option<SystemTime>,
    readonly: bool,
    #[cfg(unix)]
    status: (i64, i64),
    #[cfg(windows)]
    attributes: u32,
    id: Option<(u64, u128)>,
}
#[derive(Default, PartialEq, Eq)]
struct Snapshot {
    identity: Option<(u64, u128)>,
    entries: HashMap<PathBuf, Stamp>,
    digest: u64,
    large: bool,
}
fn scan(root: &Path) -> std::io::Result<Snapshot> {
    let native = NativePlatform::default();
    let meta = native
        .inspect(&crate::from_path(root))
        .map_err(std::io::Error::other)?;
    if meta.kind != FileKind::Directory || !meta.resident() {
        return Err(std::io::ErrorKind::NotADirectory.into());
    }
    let mut snapshot = Snapshot {
        identity: meta.object_id.map(|v| (v.volume, v.file)),
        ..Default::default()
    };
    for item in fs::read_dir(root)? {
        let item = item?;
        let m = match item.metadata() {
            Ok(meta) => meta,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => continue,
            Err(_) => {
                // Keep readable siblings observable even when one entry is restricted.
                let mut hash = DefaultHasher::new();
                item.file_name().hash(&mut hash);
                snapshot.digest = snapshot.digest.wrapping_add(hash.finish());
                snapshot.large = true;
                snapshot.entries.clear();
                continue;
            }
        };
        let name = PathBuf::from(item.file_name());
        let stamp = Stamp {
            directory: m.is_dir(),
            size: m.len(),
            modified: m.modified().ok(),
            created: m.created().ok(),
            readonly: m.permissions().readonly(),
            #[cfg(unix)]
            status: {
                use std::os::unix::fs::MetadataExt;
                (m.ctime(), m.ctime_nsec())
            },
            #[cfg(windows)]
            attributes: std::os::windows::fs::MetadataExt::file_attributes(&m),
            id: native
                .identity(&item.path(), &m)
                .ok()
                .map(|v| (v.volume, v.file)),
        };
        let mut hash = DefaultHasher::new();
        (&name, &stamp).hash(&mut hash);
        snapshot.digest = snapshot.digest.wrapping_add(hash.finish());
        if snapshot.entries.len() == LIMIT {
            snapshot.large = true;
            snapshot.entries.clear();
        }
        if !snapshot.large {
            snapshot.entries.insert(name, stamp);
        }
    }
    Ok(snapshot)
}

fn changes(before: &Snapshot, after: &Snapshot) -> Vec<Change> {
    if before.large || after.large {
        return if before.digest == after.digest {
            vec![]
        } else {
            vec![Change::Rescan]
        };
    }
    let mut removed = HashMap::new();
    let mut out = Vec::new();
    for (name, old) in &before.entries {
        if let Some(new) = after.entries.get(name) {
            if old != new {
                out.push(Change::Modified(name.clone()));
            }
        } else if let Some(id) = old.id {
            removed
                .entry(id)
                .and_modify(|v| *v = None)
                .or_insert(Some(name));
        }
    }
    let mut paired = HashSet::new();
    for (name, new) in &after.entries {
        if before.entries.contains_key(name) {
            continue;
        }
        if let Some(old) = new.id.and_then(|id| removed.remove(&id)).flatten()
            && before.entries[old].created == new.created
        {
            paired.insert(old);
            out.push(Change::Renamed(old.clone(), name.clone()));
        } else {
            out.push(Change::Created(name.clone(), new.directory));
        }
    }
    for (name, old) in &before.entries {
        if !after.entries.contains_key(name) && !paired.contains(name) {
            out.push(Change::Removed(name.clone(), old.directory));
        }
    }
    if out.len() > OVERFLOW {
        vec![Change::Rescan]
    } else {
        out
    }
}

pub struct Watch {
    root: PathBuf,
    watcher: Option<RecommendedWatcher>,
    hints: Arc<AtomicUsize>,
    previous: Option<Snapshot>,
    checked: Instant,
    pending: Option<(Instant, Instant, usize)>,
}
impl Watch {
    pub fn new(root: PathBuf) -> Self {
        let mut watch = Self {
            root,
            watcher: None,
            hints: Arc::default(),
            previous: None,
            checked: Instant::now(),
            pending: None,
        };
        watch.attach();
        watch.previous = scan(&watch.root).ok();
        watch
    }
    fn attach(&mut self) {
        let hints = self.hints.clone();
        self.watcher =
            notify::recommended_watcher(move |event: notify::Result<notify::Event>| match event {
                Ok(e) if !e.need_rescan() && !e.paths.is_empty() => {
                    if !e.kind.is_access() {
                        hints.fetch_add(1, Ordering::Relaxed);
                    }
                }
                _ => {
                    hints.store(OVERFLOW, Ordering::Relaxed);
                }
            })
            .ok()
            .and_then(|mut w| {
                w.watch(&self.root, RecursiveMode::NonRecursive).ok()?;
                Some(w)
            });
    }
    pub fn poll(&mut self) -> Vec<Change> {
        let now = Instant::now();
        let n = self.hints.swap(0, Ordering::Relaxed);
        if n != 0 {
            let p = self.pending.get_or_insert((now, now, 0));
            p.1 = now;
            p.2 = p.2.saturating_add(n);
        }
        if let Some((start, last, count)) = self.pending {
            if count >= OVERFLOW
                || start.elapsed() >= Duration::from_millis(600)
                || last.elapsed() >= Duration::from_millis(100)
            {
                self.pending = None;
                return self.reconcile(count >= OVERFLOW);
            }
        } else if self.checked.elapsed()
            >= Duration::from_secs(
                if self.watcher.is_some()
                    && self
                        .previous
                        .as_ref()
                        .is_some_and(|s| s.large || s.entries.len() > 256)
                {
                    15
                } else {
                    2
                },
            )
        {
            return self.reconcile(false);
        }
        vec![]
    }
    pub fn reconcile(&mut self, overflow: bool) -> Vec<Change> {
        let next = scan(&self.root).ok();
        let overflow = overflow
            || matches!((&self.previous,&next),(Some(old),Some(new)) if old.identity!=new.identity);
        let result = match (&self.previous, &next) {
            (Some(old), Some(new)) if !overflow => changes(old, new),
            (None, None) if !overflow => vec![],
            _ => vec![Change::Rescan],
        };
        if next.is_none() {
            self.watcher = None;
        } else if self.watcher.is_none() || overflow {
            self.attach();
        }
        self.previous = next;
        self.checked = Instant::now();
        result
    }
}

#[derive(Default)]
pub struct Mounts(Option<HashSet<PathBuf>>);
impl Mounts {
    pub fn poll(&mut self) -> Vec<Change> {
        #[cfg(target_os = "macos")]
        let result = objc2::rc::autoreleasepool(|_| NativePlatform::default().volumes());
        #[cfg(windows)]
        let result = NativePlatform::default().volumes();
        let Ok(snapshot) = result else {
            return vec![];
        };
        self.update(
            snapshot
                .volumes
                .iter()
                .filter_map(|v| to_path(&v.mount).ok())
                .collect(),
            snapshot.complete,
        )
    }
    fn update(&mut self, mut next: HashSet<PathBuf>, complete: bool) -> Vec<Change> {
        let mut out = vec![];
        if let Some(old) = &self.0 {
            if !complete {
                if next.len() + old.len() > 8192 {
                    return vec![];
                }
                next.extend(old.iter().cloned());
            }
            out.extend(next.difference(old).cloned().map(Change::Mounted));
            out.extend(old.difference(&next).cloned().map(Change::Unmounted));
        }
        self.0 = Some(next);
        out
    }
}

// Exactly one process-wide volume monitor. Unpark coalesces bursts into one snapshot.
static VOLUME_HINTS: AtomicUsize = AtomicUsize::new(0);
pub fn volume_hints() -> usize {
    VOLUME_HINTS.load(Ordering::Relaxed)
}

static VOLUME_MONITOR: std::sync::OnceLock<std::thread::Thread> = std::sync::OnceLock::new();
extern "C" fn volume_hint() {
    VOLUME_HINTS.fetch_add(1, Ordering::Relaxed);
    if let Some(thread) = VOLUME_MONITOR.get() {
        thread.unpark();
    }
}

#[cfg(target_os = "macos")]
pub fn subscribe_volumes() -> Option<impl Drop> {
    unsafe extern "C" {
        fn explorer_watch_mounts(changed: extern "C" fn());
    }
    VOLUME_MONITOR.set(std::thread::current()).ok()?;
    // SAFETY: callback and its thread handle live until process exit, no borrowed context.
    unsafe { explorer_watch_mounts(volume_hint) };
    Some(Box::new(()))
}

#[cfg(windows)]
pub fn subscribe_volumes() -> Option<impl Drop> {
    use windows::Win32::{
        Devices::DeviceAndDriverInstallation::*, System::Ioctl::GUID_DEVINTERFACE_VOLUME,
    };
    unsafe extern "system" fn changed(
        _: HCMNOTIFICATION,
        _: *const std::ffi::c_void,
        _: CM_NOTIFY_ACTION,
        _: *const CM_NOTIFY_EVENT_DATA,
        _: u32,
    ) -> u32 {
        volume_hint();
        0
    }
    struct Subscription(HCMNOTIFICATION);
    impl Drop for Subscription {
        fn drop(&mut self) {
            // SAFETY: owned registration, released once outside the callback.
            unsafe {
                CM_Unregister_Notification(self.0);
            }
        }
    }
    VOLUME_MONITOR.set(std::thread::current()).ok()?;
    let mut handle = HCMNOTIFICATION::default();
    let filter = CM_NOTIFY_FILTER {
        cbSize: size_of::<CM_NOTIFY_FILTER>() as u32,
        FilterType: CM_NOTIFY_FILTER_TYPE_DEVICEINTERFACE,
        u: CM_NOTIFY_FILTER_0 {
            DeviceInterface: CM_NOTIFY_FILTER_0_0 {
                ClassGuid: GUID_DEVINTERFACE_VOLUME,
            },
        },
        ..Default::default()
    };
    // SAFETY: valid filter and output, static callback, no borrowed context.
    let result = unsafe { CM_Register_Notification(&filter, None, Some(changed), &mut handle) };
    if result == CR_SUCCESS {
        Some(Subscription(handle))
    } else {
        None
    }
}

// A checkpoint is only a continuity test. Directory notifications still
// identify changes, and neither source authorizes file operations.
#[cfg(any(windows, test))]
#[derive(Clone, Copy)]
pub(crate) struct JournalCheckpoint {
    id: u64,
    first: i64,
    next: i64,
}
#[cfg(any(windows, test))]
impl JournalCheckpoint {
    pub(crate) fn new(id: u64, first: i64, lowest: i64, next: i64) -> Option<Self> {
        let floor = first.max(lowest);
        (id != 0 && first >= 0 && lowest >= 0 && next >= floor).then_some(Self {
            id,
            first: floor,
            next,
        })
    }
    fn continuous(self, current: Option<Self>) -> bool {
        current
            .is_some_and(|now| now.id == self.id && now.first <= self.next && now.next >= self.next)
    }
}

#[derive(Default)]
struct Invalidations {
    listings: HashSet<PathBuf>,
    subtrees: HashSet<PathBuf>,
}
impl Invalidations {
    // Return None on lost coverage, including FSEvents dropped streams,
    // mount changes and unresolved root renames.
    fn record(&mut self, root: &Path, event: notify::Event) -> Option<()> {
        if event.need_rescan()
            || event.paths.is_empty()
            || matches!(event.info(), Some("root changed" | "mount"))
        {
            return None;
        }
        if event.kind.is_access() {
            return Some(());
        }
        for path in event.paths {
            if self.listings.len() + self.subtrees.len() + 2 > OVERFLOW
                || path == root
                || !path.starts_with(root)
            {
                return None;
            }
            self.listings.insert(path.parent()?.to_owned());
            self.subtrees.insert(path);
        }
        Some(())
    }
    fn unchanged(&self, path: &Path) -> bool {
        !self.listings.contains(path) && !path.ancestors().any(|p| self.subtrees.contains(p))
    }
}

/// Native FSEvents on macOS and ReadDirectoryChangesW on Windows via notify.
pub struct ListingWatch {
    _watch: RecommendedWatcher,
    root: PathBuf,
    dirty: Arc<std::sync::Mutex<Option<Invalidations>>>,
    #[cfg(windows)]
    journal: Option<JournalCheckpoint>,
}
impl ListingWatch {
    pub fn start(root: &Path) -> Option<Self> {
        let root = fs::canonicalize(root).ok()?;
        #[cfg(windows)]
        let journal = crate::windows::journal_checkpoint(&root);
        let dirty = Arc::new(std::sync::Mutex::new(Some(Invalidations::default())));
        let shared = dirty.clone();
        let base = root.clone();
        let mut watcher =
            notify::recommended_watcher(move |event: notify::Result<notify::Event>| {
                let Ok(mut guard) = shared.lock() else { return };
                let Some(set) = guard.as_mut() else { return };
                if event.ok().and_then(|e| set.record(&base, e)).is_none() {
                    *guard = None
                }
            })
            .ok()?;
        watcher.watch(&root, RecursiveMode::Recursive).ok()?;
        Some(Self {
            _watch: watcher,
            root,
            dirty,
            #[cfg(windows)]
            journal,
        })
    }
    /// Run once before consuming a snapshot on the cleanup worker. If the
    /// USN journal was unavailable at admission, keep using Win32 events.
    pub fn check_continuity(&self) -> bool {
        #[cfg(windows)]
        if let Some(start) = self.journal
            && !start.continuous(crate::windows::journal_checkpoint(&self.root))
        {
            if let Ok(mut guard) = self.dirty.lock() {
                *guard = None;
            }
            return false;
        }
        self.dirty.lock().is_ok_and(|state| state.is_some())
    }
    pub fn unchanged(&self, path: &Path) -> bool {
        path.starts_with(&self.root)
            && self
                .dirty
                .lock()
                .is_ok_and(|g| g.as_ref().is_some_and(|set| set.unchanged(path)))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn journal_wrap_reset_and_unreadable_checkpoints_retire_reuse() {
        let start = JournalCheckpoint::new(1, 10, 5, 30).unwrap();
        assert!(start.continuous(JournalCheckpoint::new(1, 30, 5, 60)));
        for current in [
            None,
            JournalCheckpoint::new(2, 10, 5, 60),
            JournalCheckpoint::new(1, 31, 5, 60),
            JournalCheckpoint::new(1, 10, 31, 60),
            JournalCheckpoint::new(1, 10, 5, 29),
        ] {
            assert!(!start.continuous(current));
        }
        assert!(JournalCheckpoint::new(1, 30, 0, 5).is_none());
    }
    #[test]
    fn invalidation_covers_descendants_and_dropped_streams() {
        use notify::{Event, event::Flag};
        let mut changes = Invalidations::default();
        let root = Path::new("disk");
        changes
            .record(root, Event::default().add_path(root.join("photos")))
            .unwrap();
        assert!(!changes.unchanged(root));
        assert!(!changes.unchanged(&root.join("photos/edited")));
        assert!(changes.unchanged(&root.join("music")));
        for event in [
            Event::default().set_flag(Flag::Rescan),
            Event::default().set_info("mount"),
            Event::default().set_info("root changed"),
        ] {
            assert!(
                changes
                    .record(root, event.add_path(root.join("child")))
                    .is_none()
            );
        }
        assert!(
            changes
                .record(root, Event::default().add_path(root.into()))
                .is_none()
        );
    }
    #[test]
    fn partial_volume_list_is_not_an_ejection() {
        let mut mounts = Mounts::default();
        let disk = PathBuf::from("disk");
        mounts.update(HashSet::new(), true);
        assert_eq!(
            mounts.update(HashSet::from([disk.clone()]), true),
            vec![Change::Mounted(disk.clone())]
        );
        assert!(mounts.update(HashSet::new(), false).is_empty());
        assert_eq!(
            mounts.update(HashSet::new(), true),
            vec![Change::Unmounted(disk)]
        );
    }
    #[test]
    fn saturated_callback_forces_reconciliation() {
        let dir = tempfile::tempdir().unwrap();
        let mut watcher = Watch::new(dir.path().into());
        watcher.hints.store(OVERFLOW, Ordering::Relaxed);
        assert_eq!(watcher.poll(), vec![Change::Rescan]);
        assert!(watcher.poll().is_empty());
    }
}
