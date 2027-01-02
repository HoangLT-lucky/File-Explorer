use super::*;
use crate::{
    filesystem::{
        DirectoryStream, FileKind, FilesystemProvider, ObjectId, Observation, path_bytes,
    },
    jobs::{JobContext, JobError, JobTask, Progress, Step},
    platform::{PlatformError, PlatformErrorKind, PlatformResult},
};
use std::{
    cmp::Reverse,
    collections::{BinaryHeap, HashSet, VecDeque},
    sync::{Arc, Mutex},
};

#[derive(Clone, Debug, Default)]
pub struct UsageOptions {
    pub conservative: bool,
    pub exclusions: Vec<String>,
}
impl UsageOptions {
    fn excludes(&self, name: &str) -> bool {
        (self.conservative && excluded_component(name))
            || self
                .exclusions
                .iter()
                .any(|item| name.eq_ignore_ascii_case(item))
    }
}

impl UsageNode {
    fn new(
        name: String,
        path: NativePath,
        parent: Option<usize>,
        identity: Option<ObjectId>,
    ) -> Self {
        Self {
            name,
            path,
            parent,
            identity,
            bytes: 0,
            allocated: 0,
            unknown_allocation: 0,
            files: 0,
            directories: 0,
            direct_bytes: 0,
            children: vec![],
        }
    }
}

impl UsageResult {
    fn issue(&mut self, parent: usize, leaf: Option<&NativePath>, kind: PlatformErrorKind) {
        self.partial = true;
        self.errors += 1;
        if kind == PlatformErrorKind::PermissionDenied {
            self.permission_errors += 1;
        }
        if self.issues.len() < 32 {
            let root = &self.nodes[parent].path;
            let path = leaf.and_then(|n| join(root, n));
            self.issues.push(format!(
                "{kind:?} · {}",
                display_name(path.as_ref().unwrap_or(root))
            ));
        }
    }
    fn limit(&mut self, reason: &str) {
        self.partial = true;
        exclude(self, reason, 0);
    }
}

const WIDTH: usize = 4;
const BATCH: usize = 256;
const TREE_BUDGET: usize = 64 * 1024 * 1024;
const CATALOG_BUDGET: usize = 32 * 1024 * 1024;
const ID_BUDGET: usize = 250_000;

struct Cursor {
    index: usize,
    stream: Option<DirectoryStream>,
}
struct Batch {
    cursor: Cursor,
    entries: Vec<PlatformResult<Observation>>,
    directory: Option<FsMetadata>,
    path: NativePath,
}
impl Cursor {
    fn read(
        mut self,
        provider: &dyn FilesystemProvider,
        path: &NativePath,
        expected: Option<ObjectId>,
        volume: Option<u64>,
        context: &JobContext,
    ) -> PlatformResult<Option<Batch>> {
        let mut root = None;
        if self.stream.is_none() {
            // Recheck queued directories before descending, including the selected root.
            let m = provider.inspect(path)?;
            if m.kind != FileKind::Directory
                || !m.resident()
                || (expected.is_some() && m.object_id != expected)
                || (volume.is_some() && m.volume_id != volume)
            {
                return Err(PlatformError::new(
                    PlatformErrorKind::InvalidPath,
                    "usage_directory",
                ));
            }
            if self.index == 0 {
                let volume = m.volume_id.or_else(|| m.object_id.map(|id| id.volume));
                match context.try_volume(volume) {
                    Ok(true) => (),
                    Ok(false) => return Ok(None),
                    Err(_) => {
                        return Err(PlatformError::new(
                            PlatformErrorKind::Unavailable,
                            "usage_volume",
                        ));
                    }
                }
            }
            if context.cancellation.is_cancelled() {
                return Err(PlatformError::new(
                    PlatformErrorKind::Cancelled,
                    "usage_directory",
                ));
            }
            root = Some(m);
            self.stream = Some(provider.usage_directory(path)?);
        }
        let mut entries = Vec::with_capacity(BATCH);
        for _ in 0..BATCH {
            if context.cancellation.is_cancelled() {
                break;
            }
            match self.stream.as_mut().unwrap().next() {
                Some(item) => entries.push(item),
                None => {
                    self.stream = None;
                    break;
                }
            }
        }
        Ok(Some(Batch {
            cursor: self,
            entries,
            directory: root,
            path: path.clone(),
        }))
    }
}

pub struct UsageScan {
    provider: Arc<dyn FilesystemProvider>,
    pub result: Arc<Mutex<UsageResult>>,
    queue: VecDeque<usize>,
    streams: VecDeque<Cursor>,
    root_volume: Option<u64>,
    seen: HashSet<ObjectId>,
    clones: HashSet<(u64, u64, u64, u64)>,
    smallest: BinaryHeap<Reverse<(u64, usize)>>,
    tree_cost: usize,
    catalog_limit: usize,
}

impl UsageScan {
    /// Previous callers use the conservative policy. Explicit scans can opt into full coverage.
    pub fn new(provider: Arc<dyn FilesystemProvider>, root: NativePath) -> Self {
        Self::with_options(
            provider,
            root,
            UsageOptions {
                conservative: true,
                ..Default::default()
            },
        )
    }
    pub fn with_options(
        provider: Arc<dyn FilesystemProvider>,
        root: NativePath,
        options: UsageOptions,
    ) -> Self {
        let mut queue = VecDeque::from([0]);
        let mut result = UsageResult {
            nodes: vec![UsageNode::new(display_name(&root), root, None, None)],
            started_at: now(),
            options,
            ..Default::default()
        };
        if result.options.conservative && excluded_path(&result.nodes[0].path) {
            result.limit("Protected root");
            queue.clear();
        }
        Self {
            provider,
            result: Arc::new(Mutex::new(result)),
            queue,
            streams: VecDeque::new(),
            root_volume: None,
            seen: HashSet::new(),
            clones: HashSet::new(),
            smallest: BinaryHeap::new(),
            tree_cost: 0,
            catalog_limit: 50_000,
        }
    }

    /// Explicit volume scans must never silently switch to a replacement mount.
    pub fn expect_root(self, identity: ObjectId) -> Self {
        self.result.lock().expect("new scan result").expected_root = Some(identity);
        self
    }

    fn ingest(&mut self, r: &mut UsageResult, index: usize, entry: PlatformResult<Observation>) {
        r.observed += 1;
        let entry = match entry {
            Ok(v) => v,
            Err(e) => return r.issue(index, None, e.kind),
        };
        let meta = match entry.metadata {
            Ok(m) => m,
            Err(e) => return r.issue(index, Some(&entry.name), e.kind),
        };
        let bytes = meta.logical_size.unwrap_or_default();
        let name = match &entry.name {
            NativePath::Unix(bytes) => String::from_utf8_lossy(bytes),
            NativePath::Windows(_) => std::borrow::Cow::Owned(display_name(&entry.name)),
        };
        let reason = if r.options.excludes(&name) {
            Some("Excluded names or protected content")
        } else if !meta.resident() {
            Some("Cloud-only or unknown residency")
        } else if !matches!(meta.kind, FileKind::Directory | FileKind::File) {
            Some("Link, reparse point or special file")
        } else if self.root_volume.is_none() && meta.kind == FileKind::Directory {
            r.partial = true;
            Some("Cannot establish filesystem boundary")
        } else if self.root_volume.is_some() && meta.volume_id != self.root_volume {
            if meta.volume_id.is_none() {
                r.partial = true;
            }
            Some("Filesystem boundary or unavailable volume ID")
        } else {
            None
        };
        if let Some(reason) = reason {
            return exclude(r, reason, bytes);
        }
        if meta.kind == FileKind::Directory {
            let Some(path) = join(&r.nodes[index].path, &entry.name) else {
                return r.issue(index, Some(&entry.name), PlatformErrorKind::InvalidPath);
            };
            let cost = path_bytes(&path) + name.len() + 2 * size_of::<UsageNode>() + 64;
            if self.tree_cost + cost > TREE_BUDGET || path_bytes(&path) > 8192 {
                return r.limit("Folder memory or path limit");
            }
            if let Some(id) = meta.object_id {
                if self.seen.contains(&id) {
                    return exclude(r, "Repeated directory", 0);
                }
                if self.seen.len() >= ID_BUDGET {
                    return r.limit("Identity limit");
                }
                self.seen.insert(id);
            }
            self.tree_cost += cost;
            let child = r.nodes.len();
            r.nodes.push(UsageNode::new(
                name.into_owned(),
                path,
                Some(index),
                meta.object_id,
            ));
            r.nodes[index].children.push(child);
            self.queue.push_back(child);
            let mut ancestor = Some(index);
            while let Some(i) = ancestor {
                r.nodes[i].directories += 1;
                ancestor = r.nodes[i].parent;
            }
            return;
        }
        // Single-link objects need no retained identity, even on very large volumes.
        if meta.link_count != Some(1) {
            if let Some(id) = meta.object_id {
                if self.seen.contains(&id) {
                    r.hard_links += 1;
                    return;
                }
                if self.seen.len() >= ID_BUDGET {
                    return r.limit("Identity limit");
                }
                self.seen.insert(id);
            } else {
                r.unknown_identity += 1;
            }
        }
        let mut allocated = meta.allocated_size.unwrap_or_default();
        if let (Some(volume), Some(id), Some(size), Some(blocks)) = (
            meta.volume_id,
            meta.clone_id,
            meta.logical_size,
            meta.allocated_size,
        ) {
            let stream = (volume, id, size, blocks);
            if self.clones.contains(&stream) {
                allocated = 0;
                r.shared_clones += 1;
            } else if self.clones.len() < ID_BUDGET {
                self.clones.insert(stream);
            } else {
                return r.limit("Clone tracking limit");
            }
        }
        if let (Some(1), Some(private)) = (meta.link_count, meta.private_size) {
            r.private_bytes = r.private_bytes.saturating_add(private);
        } else {
            r.private_unknown += 1;
        }
        r.files += 1;
        if meta.logical_size.is_none() {
            r.partial = true;
        }
        let age = match meta
            .modified
            .map(|t| r.started_at.saturating_sub(t.seconds))
        {
            Some(s) if s >= 0 => match s / 86400 {
                0..=29 => "Under 30 days",
                30..=179 => "30–179 days",
                180..=364 => "180–364 days",
                _ => "1 year or more",
            },
            _ => "Unknown or future",
        };
        for (map, key) in [(&mut r.categories, category(&name)), (&mut r.ages, age)] {
            let Some(totals) = map.get_mut(key) else {
                map.insert(key.to_owned(), (bytes, 1));
                continue;
            };
            totals.0 = totals.0.saturating_add(bytes);
            totals.1 += 1;
        }
        r.nodes[index].direct_bytes = r.nodes[index].direct_bytes.saturating_add(bytes);
        let mut ancestor = Some(index);
        while let Some(i) = ancestor {
            let node = &mut r.nodes[i];
            node.bytes = node.bytes.saturating_add(bytes);
            node.allocated = node.allocated.saturating_add(allocated);
            node.unknown_allocation += u64::from(meta.allocated_size.is_none());
            node.files += 1;
            ancestor = node.parent;
        }
        self.retain(r, index, entry.name, meta);
    }

    fn retain(
        &mut self,
        r: &mut UsageResult,
        parent: usize,
        name: NativePath,
        metadata: FsMetadata,
    ) {
        let size = metadata.logical_size.unwrap_or_default();
        let cost = size_of::<UsageFile>() + path_bytes(&name);
        // Maintain a true top K. Slot identity can change, so expose a separate serial to IPC.
        if r.catalog_bytes + cost > CATALOG_BUDGET {
            // Very long names can exhaust the byte budget first. Reduce K permanently
            // so a later large file still displaces the smallest retained file.
            r.catalog_partial = true;
            self.catalog_limit = r.catalog.len() * 3 / 4;
            r.catalog
                .sort_unstable_by_key(|f| Reverse(f.metadata.logical_size));
            r.catalog.truncate(self.catalog_limit);
            self.smallest.clear();
            r.catalog_bytes = 0;
            for (i, f) in r.catalog.iter().enumerate() {
                self.smallest
                    .push(Reverse((f.metadata.logical_size.unwrap_or_default(), i)));
                r.catalog_bytes += size_of::<UsageFile>() + path_bytes(&f.name);
            }
        }
        let slot = if r.catalog.len() >= self.catalog_limit {
            r.catalog_partial = true;
            let Some(&Reverse((min, slot))) = self.smallest.peek() else {
                return;
            };
            if size <= min {
                return;
            }
            let old = size_of::<UsageFile>() + path_bytes(&r.catalog[slot].name);
            if r.catalog_bytes - old + cost > CATALOG_BUDGET {
                r.partial = true;
                return;
            }
            self.smallest.pop();
            r.catalog_bytes -= old;
            slot
        } else {
            r.catalog.len()
        };
        let downloads = display_name(&r.nodes[parent].path)
            .split(['/', '\\'])
            .any(|p| p.eq_ignore_ascii_case("downloads"));
        let file = UsageFile {
            serial: r.observed,
            name,
            parent,
            metadata,
            downloads,
        };
        r.catalog_bytes += cost;
        if slot == r.catalog.len() {
            r.catalog.push(file);
        } else {
            r.catalog[slot] = file;
        }
        self.smallest.push(Reverse((size, slot)));
    }
}

impl JobTask for UsageScan {
    fn step(&mut self, context: &JobContext) -> Result<Step, JobError> {
        self.step_observed(context, |_, _, _, _| {})
    }
}

impl UsageScan {
    /// Deliver each bounded raw listing on the job worker, before ranking or
    /// filtering. The first batch carries the directory's opening metadata.
    pub fn step_observed(
        &mut self,
        context: &JobContext,
        mut observe: impl FnMut(&NativePath, Option<&FsMetadata>, &[PlatformResult<Observation>], bool),
    ) -> Result<Step, JobError> {
        context.checkpoint()?;
        let shared = self.result.clone();
        // Check the selected mount on the bounded job worker, before every batch
        // and before declaring completion. Never perform I/O under the result lock.
        let expected = {
            let r = shared.lock().map_err(|_| JobError::Permanent)?;
            r.expected_root.map(|id| (r.nodes[0].path.clone(), id))
        };
        if let Some((path, id)) = &expected
            && !self.provider.inspect(path).is_ok_and(|m| {
                m.kind == FileKind::Directory && m.resident() && m.object_id == Some(*id)
            })
        {
            let mut r = shared.lock().map_err(|_| JobError::Permanent)?;
            r.issue(0, None, PlatformErrorKind::InvalidPath);
            return Err(JobError::Permanent);
        }
        let mut work = Vec::new();
        {
            let mut r = shared.lock().map_err(|_| JobError::Permanent)?;
            while work.len() < WIDTH {
                let Some(cursor) = self.streams.pop_front().or_else(|| {
                    self.queue.pop_front().map(|index| Cursor {
                        index,
                        stream: None,
                    })
                }) else {
                    break;
                };
                let n = &r.nodes[cursor.index];
                let identity = n
                    .identity
                    .or_else(|| (cursor.index == 0).then_some(r.expected_root).flatten());
                work.push((cursor, n.path.clone(), identity));
            }
            if work.is_empty() {
                r.finished = true;
                r.finished_at = Some(now());
                return Ok(Step::Complete);
            }
        }
        // One lane on the scheduled worker, up to three scoped helpers. No I/O under the
        // results lock, no detached producers after yield, cancellation or pause.
        let read = |(cursor, path, expected): (Cursor, NativePath, Option<ObjectId>)| {
            (
                cursor.index,
                cursor.read(
                    self.provider.as_ref(),
                    &path,
                    expected,
                    self.root_volume,
                    context,
                ),
            )
        };
        let batches = std::thread::scope(|scope| {
            let mut it = work.into_iter();
            let first = it.next().unwrap();
            let handles: Vec<_> = it.map(|job| scope.spawn(move || read(job))).collect();
            let mut batches = vec![read(first)];
            for h in handles {
                batches.push(h.join().map_err(|_| JobError::WorkerPanicked)?);
            }
            Ok::<_, JobError>(batches)
        })?;
        for (_, batch) in &batches {
            context.checkpoint()?;
            if let Ok(Some(b)) = batch {
                observe(
                    &b.path,
                    b.directory.as_ref(),
                    &b.entries,
                    b.cursor.stream.is_none(),
                );
            }
        }
        let mut r = shared.lock().map_err(|_| JobError::Permanent)?;
        for (index, batch) in batches {
            let batch = match batch {
                Ok(Some(b)) => b,
                // Only the initial root can contend. No stream is open and no
                // child has been queued yet, so retry with fresh metadata.
                Ok(None) => {
                    self.queue.push_front(0);
                    return Ok(Step::Yield);
                }
                Err(e) => {
                    r.issue(index, None, e.kind);
                    if index == 0 && r.expected_root.is_some() {
                        return Err(JobError::Permanent);
                    }
                    continue;
                }
            };
            if index == 0
                && let Some(root) = batch.directory
            {
                self.root_volume = root.volume_id;
                if let Some(id) = root.object_id {
                    self.seen.insert(id);
                }
                r.nodes[0].identity = root.object_id;
            }
            for entry in batch.entries {
                self.ingest(&mut r, index, entry);
            }
            if batch.cursor.stream.is_some() {
                self.streams.push_back(batch.cursor);
            }
        }
        let completed = r.observed;
        drop(r);
        context.checkpoint()?;
        let _ = context.report(Progress {
            completed,
            total: None,
        });
        Ok(Step::Yield)
    }
}
impl Drop for UsageScan {
    fn drop(&mut self) {
        if let Ok(mut r) = self.result.lock()
            && !r.finished
        {
            r.partial = true;
            r.finished_at = Some(now());
        }
    }
}
