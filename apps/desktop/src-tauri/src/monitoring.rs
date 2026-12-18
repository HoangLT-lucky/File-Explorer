//! Snapshot leases own subscriptions. Only opaque snapshot IDs cross the window boundary.
use crate::browsing::BrowseState;
use explorer_infrastructure::storage::worker::StorageHandle;
use explorer_platform::{
    from_path,
    monitoring::{Change, Mounts, Watch},
};
use std::{
    collections::{HashMap, HashSet},
    path::{Path, PathBuf},
    sync::{
        Arc, Mutex, OnceLock,
        atomic::{AtomicBool, AtomicU64, Ordering},
    },
    time::{Duration, Instant},
};
use tauri::{Emitter, Manager};

#[derive(Default)]
struct Slot {
    watch: OnceLock<Mutex<Watch>>,
    generation: AtomicU64,
    idle_ticks: AtomicU64,
}
#[derive(Default)]
pub struct Lease(Arc<Slot>, u64);
#[derive(Default)]
pub struct Registry(Mutex<HashMap<PathBuf, Arc<Slot>>>);
impl Registry {
    pub fn register(&self, path: &Path) -> Option<Lease> {
        let slot = {
            let mut roots = self.0.lock().ok()?;
            // Four retained snapshots plus two concurrent scans.
            if roots.len() >= 6 && !roots.contains_key(path) {
                let idle = roots
                    .iter()
                    .find(|(_, s)| Arc::strong_count(s) == 1)
                    .map(|(p, _)| p.clone())?;
                roots.remove(&idle);
            }
            roots.entry(path.to_owned()).or_default().clone()
        };
        slot.idle_ticks.store(0, Ordering::Relaxed);
        slot.watch
            .get_or_init(|| Mutex::new(Watch::new(path.to_owned())));
        let generation = slot.generation.load(Ordering::Acquire);
        Some(Lease(slot, generation))
    }
    fn poll(&self, mounts: &[Change]) -> Option<HashSet<PathBuf>> {
        let current = {
            let mut roots = self.0.lock().ok()?;
            // Bridge the renderer's release/reload delay without missing new hints.
            roots.retain(|_, slot| {
                Arc::strong_count(slot) > 1 || slot.idle_ticks.fetch_add(1, Ordering::Relaxed) < 8
            });
            roots.clone()
        };
        let mut paths = HashSet::new();
        let mut lost = !mounts.is_empty();
        for (root, slot) in current {
            let Some(watch) = slot.watch.get() else {
                continue;
            };
            let affected = mounts.iter().any(|event| match event {
                Change::Mounted(p) | Change::Unmounted(p) => root.starts_with(p),
                _ => false,
            });
            let mut watch = watch.lock().unwrap_or_else(|e| e.into_inner());
            let batch = if affected {
                watch.reconcile(true)
            } else {
                watch.poll()
            };
            if batch.is_empty() {
                continue;
            }
            slot.generation.fetch_add(1, Ordering::Release);
            paths.insert(root.clone());
            for change in batch {
                match change {
                    Change::Renamed(a, b) => {
                        paths.insert(root.join(a));
                        paths.insert(root.join(b));
                    }
                    Change::Created(p, _) | Change::Removed(p, _) | Change::Modified(p) => {
                        paths.insert(root.join(p));
                    }
                    _ => lost = true,
                }
                if paths.len() > 256 {
                    lost = true;
                    break;
                }
            }
        }
        (!lost).then_some(paths)
    }
}

#[derive(Default)]
pub struct Stop(Arc<AtomicBool>, Mutex<Vec<std::thread::JoinHandle<()>>>);
impl Stop {
    pub fn shutdown(&self) {
        self.0.store(true, Ordering::Release);
    }
    pub fn join(&self) {
        let mut threads = self.1.lock().unwrap_or_else(|e| e.into_inner());
        let deadline = Instant::now() + Duration::from_secs(2);
        for t in threads.iter() {
            t.thread().unpark();
        }
        for t in threads.drain(..) {
            while !t.is_finished() && Instant::now() < deadline {
                std::thread::sleep(Duration::from_millis(10));
            }
            if t.is_finished() {
                let _ = t.join();
            } else {
                tracing::warn!(
                    event = "monitor.timeout",
                    "Read-only monitor still waiting for the operating system"
                );
            }
        }
    }
}
pub fn start(app: &tauri::App, storage: StorageHandle) -> std::io::Result<()> {
    let stop = Stop::default();
    let done = stop.0.clone();
    let handle = app.handle().clone();
    let registry = Arc::new(Registry::default());
    app.manage(registry.clone());
    let browsing = app.state::<Arc<BrowseState>>().inner().clone();
    // Native volume enumeration can stall on disconnected network providers.
    let (tx, rx) = std::sync::mpsc::sync_channel(1);
    let stopping = done.clone();
    let volume_handle = app.handle().clone();
    let smoke = app.state::<crate::RuntimeState>().smoke;
    let probe = smoke && std::env::var_os("EXPLORER_MOUNT_PROBE").is_some();
    let volume = std::thread::Builder::new()
        .name("volume-monitor".into())
        .spawn(move || {
            let subscription = explorer_platform::monitoring::subscribe_volumes();
            if smoke {
                tracing::info!(
                    event = "volume.subscription",
                    registered = subscription.is_some(),
                    "Native volume notification registration"
                );
            }
            let mut mounts = Mounts::default();
            while !stopping.load(Ordering::Acquire) {
                let delta = mounts.poll();
                if !delta.is_empty() {
                    if probe {
                        let added = delta
                            .iter()
                            .filter(|v| matches!(v, Change::Mounted(_)))
                            .count();
                        tracing::info!(
                            event = "volume.probe",
                            added,
                            removed = delta.len() - added,
                            hints = explorer_platform::monitoring::volume_hints(),
                            "Volume snapshot changed"
                        );
                    }
                    let _ = volume_handle.emit("volumes-changed", ());
                    if tx.send(delta).is_err() {
                        break;
                    }
                }
                std::thread::park_timeout(Duration::from_secs(2));
            }
        })?;
    let filesystem = std::thread::Builder::new()
        .name("filesystem-monitor".into())
        .spawn(move || {
            let mut retry = false;
            let mut sent = HashMap::new();
            while !done.load(Ordering::Acquire) {
                let volumes = rx.try_recv().unwrap_or_default();
                let paths = registry.poll(&volumes);
                if retry || paths.as_ref().is_none_or(|p| !p.is_empty()) {
                    let keys = if retry {
                        None
                    } else {
                        paths.map(|set| set.iter().map(|p| from_path(p)).collect())
                    };
                    retry = !matches!(
                        storage
                            .submit(move |s| s.invalidate_changes(keys))
                            .map(|r| r.recv()),
                        Ok(Ok(Ok(())))
                    );
                    if retry {
                        std::thread::sleep(Duration::from_millis(500));
                    }
                }
                let mut windows = HashMap::<String, Vec<String>>::new();
                if let Ok(roots) = browsing.0.lock() {
                    sent.retain(|id, _| roots.iter().any(|r| r.id == *id));
                    for r in roots.iter() {
                        if r.lease.0.generation.load(Ordering::Acquire) != r.lease.1
                            && sent
                                .get(&r.id)
                                .is_none_or(|t: &Instant| t.elapsed() >= Duration::from_secs(2))
                        {
                            windows
                                .entry(r.owner.clone())
                                .or_default()
                                .push(r.id.to_string());
                            sent.insert(r.id, Instant::now());
                        }
                    }
                }
                for (label, ids) in windows {
                    if let Some(window) = handle.get_webview_window(&label) {
                        let _ = window.emit_to(label.as_str(), "directory-changed", ids);
                    }
                }
                std::thread::sleep(Duration::from_millis(50));
            }
        })?;
    stop.1
        .lock()
        .expect("new monitor")
        .extend([filesystem, volume]);
    app.manage(stop);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn shared_leases_and_bounded_admission() {
        let dir = tempfile::tempdir().unwrap();
        let registry = Registry::default();
        let a = registry.register(dir.path()).unwrap();
        let b = registry.register(dir.path()).unwrap();
        assert!(Arc::ptr_eq(&a.0, &b.0));
        drop(a);
        let extra: Vec<_> = (0..5)
            .map(|i| {
                let p = dir.path().join(i.to_string());
                std::fs::create_dir(&p).unwrap();
                registry.register(&p).unwrap()
            })
            .collect();
        assert!(registry.register(&dir.path().join("extra")).is_none());
        drop(extra);
        let mount = Change::Unmounted(dir.path().to_owned());
        assert!(registry.poll(&[mount]).is_none());
        assert_ne!(b.0.generation.load(Ordering::Acquire), b.1);
        for _ in 0..8 {
            registry.poll(&[]);
        }
        assert_eq!(registry.0.lock().unwrap().len(), 1);
        drop(b);
        for _ in 0..9 {
            registry.poll(&[]);
        }
        assert!(registry.0.lock().unwrap().is_empty());
    }
}
