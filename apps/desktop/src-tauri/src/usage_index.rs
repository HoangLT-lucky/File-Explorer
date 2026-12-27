//! Build privately on the existing disk-usage job. Only finished generations
//! reach the blocking cleanup worker. A cache failure never fails disk analysis.
use explorer_application::{
    disk_usage::UsageScan,
    filesystem::{FileKind, FilesystemProvider, FsMetadata, ObjectId},
    jobs::{JobContext, JobError, Step},
    platform::NativePath,
};
use explorer_infrastructure::usage_index::UsageIndex;
use explorer_platform::{monitoring::ListingWatch, to_path};
use std::{
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};

const TTL: Duration = Duration::from_secs(300);

pub(crate) struct Generation {
    index: UsageIndex,
    watch: ListingWatch,
    started: Instant,
}
impl Generation {
    pub fn begin(root: &NativePath, expected: Option<ObjectId>) -> Option<Self> {
        let m = explorer_platform::NativePlatform::default()
            .inspect(root)
            .ok()?;
        if !m.resident()
            || m.kind != FileKind::Directory
            || m.object_id.is_none()
            || (expected.is_some() && m.object_id != expected)
        {
            return None;
        }
        let path = to_path(root).ok()?;
        let watch = ListingWatch::start(&path)?;
        Some(Self {
            index: UsageIndex::new().ok()?,
            watch,
            started: Instant::now(),
        })
    }
    #[cfg(test)]
    pub fn observations(&self) -> &UsageIndex {
        &self.index
    }

    pub fn available(&self) -> bool {
        self.started.elapsed() < TTL && self.watch.check_continuity()
    }

    pub fn names(
        &self,
        path: &NativePath,
        meta: &FsMetadata,
        cancel: &dyn Fn() -> bool,
    ) -> Option<Vec<NativePath>> {
        let local = to_path(path).ok()?;
        if self.started.elapsed() >= TTL || !self.watch.unchanged(&local) {
            return None;
        }
        let names = self.index.names(path, meta, cancel)?;
        self.watch.unchanged(&local).then_some(names)
    }
}

type Snapshot = Arc<Mutex<Generation>>;

#[derive(Default, Clone)]
pub(crate) struct SharedIndex(Arc<Mutex<Option<Snapshot>>>);

impl SharedIndex {
    pub fn snapshot(&self) -> Option<Snapshot> {
        self.0.try_lock().ok()?.clone()
    }

    // Timers hold weak references so replacing an index immediately releases
    // its resources once in-flight readers finish. Never drop a watcher on the UI.
    pub fn publish(&self, draft: Option<Generation>, context: &JobContext) -> Result<(), JobError> {
        let mut slot = self.0.lock().map_err(|_| JobError::Permanent)?;
        context.checkpoint()?;
        let Some(generation) = draft.filter(|g| g.started.elapsed() < TTL) else {
            *slot = None;
            return Ok(());
        };
        let remaining = TTL.saturating_sub(generation.started.elapsed());
        let current = Arc::new(Mutex::new(generation));
        let expected = Arc::downgrade(&current);
        *slot = Some(current);
        drop(slot);
        let weak = Arc::downgrade(&self.0);
        tauri::async_runtime::spawn(async move {
            tokio::time::sleep(remaining).await;
            if expected.strong_count() == 0 {
                return;
            }
            let _ = tauri::async_runtime::spawn_blocking(move || {
                if let Some(slot) = weak.upgrade()
                    && let Ok(mut guard) = slot.lock()
                    && guard
                        .as_ref()
                        .is_some_and(|g| std::ptr::eq(Arc::as_ptr(g), expected.as_ptr()))
                {
                    *guard = None;
                }
            })
            .await;
        });
        Ok(())
    }
}

pub(crate) fn indexed_step(
    scan: &mut UsageScan,
    context: &JobContext,
    draft: &mut Option<Generation>,
) -> Result<Step, JobError> {
    scan.step_observed(context, |path, first, entries, last| {
        if let Some(g) = draft
            && g.index.record(path, first, entries, last).is_err()
        {
            *draft = None;
        }
    })
}
