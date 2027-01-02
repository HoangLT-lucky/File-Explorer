use super::*;
use crate::{platform::Knowledge, scheduler::CancellationToken};
use std::{
    cmp::Ordering as Cmp,
    collections::{HashMap, VecDeque},
    sync::{
        Arc, Condvar, Mutex,
        atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering},
        mpsc::{self, Receiver, SyncSender, TrySendError},
    },
    thread,
    time::{Duration, Instant},
};
const BATCH_BYTES: usize = 1024 * 1024;
const ENTRY_BYTES: usize = 128 * 1024;
#[derive(Clone, Debug)]
pub struct EngineLimits {
    pub workers: usize,
    pub queue_capacity: usize,
    pub snapshots: usize,
    pub snapshot_bytes: usize,
    pub entries_per_snapshot: usize,
    pub snapshot_ttl: Duration,
}
impl Default for EngineLimits {
    fn default() -> Self {
        Self {
            workers: 4,
            queue_capacity: 16,
            snapshots: 8,
            snapshot_bytes: 128 * 1024 * 1024,
            entries_per_snapshot: 200_000,
            snapshot_ttl: Duration::from_secs(300),
        }
    }
}
impl EngineLimits {
    fn validate(&self) -> PlatformResult<()> {
        if !(1..=16).contains(&self.workers)
            || !(1..=1024).contains(&self.queue_capacity)
            || !(1..=64).contains(&self.snapshots)
            || !(4096..=1024 * 1024 * 1024).contains(&self.snapshot_bytes)
            || !(1..=2_000_000).contains(&self.entries_per_snapshot)
            || self.snapshot_ttl.is_zero()
            || self.snapshot_ttl > Duration::from_secs(3600)
        {
            return Err(error(PlatformErrorKind::LimitExceeded, "engine_limits"));
        }
        Ok(())
    }
}
#[derive(Clone, Debug)]
pub struct SnapshotSummary {
    pub id: u64,
    pub entries: usize,
    pub observed: u64,
    pub error_count: u64,
    pub issues: Vec<PlatformError>,
    pub truncated: bool,
    pub changed_during_scan: Knowledge,
    pub root_metadata: FsMetadata,
    pub reserved_bytes: usize,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Cursor {
    snapshot: u64,
    offset: usize,
}
#[derive(Debug)]
pub struct Page {
    pub entries: Vec<DirectoryEntry>,
    pub next: Option<Cursor>,
    pub summary: SnapshotSummary,
}
pub struct ScanHandle {
    pub id: u64,
    receiver: Receiver<Vec<DirectoryEntry>>,
    token: CancellationToken,
    completion: Arc<Mutex<Option<PlatformResult<SnapshotSummary>>>>,
}
impl ScanHandle {
    /// Blocking: call from a consumer worker, never from the UI or an async runtime thread.
    pub fn recv_timeout(
        &self,
        timeout: Duration,
    ) -> Result<Vec<DirectoryEntry>, mpsc::RecvTimeoutError> {
        self.receiver.recv_timeout(timeout)
    }
    pub fn cancel(&self) {
        self.token.cancel();
    }
    pub fn completion(&self) -> Option<PlatformResult<SnapshotSummary>> {
        self.completion.lock().expect("completion lock").clone()
    }
}
impl Drop for ScanHandle {
    fn drop(&mut self) {
        self.token.cancel();
    }
}
enum Delivery {
    Stream,
    Snapshot { cancelled: Arc<AtomicBool> },
}
struct Job {
    id: u64,
    root: NativePath,
    options: DirectoryOptions,
    sender: SyncSender<Vec<DirectoryEntry>>,
    delivery: Delivery,
    token: CancellationToken,
    completion: Arc<Mutex<Option<PlatformResult<SnapshotSummary>>>>,
    manager_token: Option<CancellationToken>,
}
struct Row {
    entry: DirectoryEntry,
    key: String,
}
struct Budget {
    used: Arc<AtomicUsize>,
    limit: usize,
    bytes: usize,
}
impl Budget {
    fn reserve(&mut self, bytes: usize) -> bool {
        let result = self
            .used
            .try_update(Ordering::AcqRel, Ordering::Acquire, |n| {
                n.checked_add(bytes).filter(|n| *n <= self.limit)
            });
        if result.is_ok() {
            self.bytes += bytes;
            true
        } else {
            false
        }
    }
}
impl Drop for Budget {
    fn drop(&mut self) {
        self.used.fetch_sub(self.bytes, Ordering::AcqRel);
    }
}
struct SnapshotData {
    // Small row allocations avoid large contiguous buffers retained by Darwin's allocator after release.
    // See Phase 03 repeated-scan measurements; pointer sorting also avoids moving metadata records.
    #[allow(clippy::vec_box)]
    rows: Vec<Box<Row>>,
    summary: SnapshotSummary,
    _budget: Budget,
}
struct Snapshot {
    data: Arc<SnapshotData>,
    expires: Instant,
}
struct State {
    queue: VecDeque<Job>,
    snapshots: HashMap<u64, Snapshot>,
    tokens: HashMap<u64, CancellationToken>,
    active: usize,
    peak_active: usize,
    shutdown: bool,
}
struct Shared {
    state: Mutex<State>,
    wake: Condvar,
    used: Arc<AtomicUsize>,
    limits: EngineLimits,
}
pub struct FilesystemEngine {
    shared: Arc<Shared>,
    workers: Vec<thread::JoinHandle<()>>,
    executor: Option<Arc<crate::jobs::JobManager>>,
    provider: Arc<dyn FilesystemProvider>,
    managed_ids: Mutex<Vec<crate::jobs::JobId>>,
}
#[derive(Debug)]
pub struct EngineStats {
    pub reserved_bytes: usize,
    pub snapshots: usize,
    pub active: usize,
    pub queued: usize,
    pub peak_active: usize,
}
fn prune(state: &mut State) {
    let now = Instant::now();
    state.snapshots.retain(|_, s| s.expires > now);
}
impl FilesystemEngine {
    pub fn provider(&self) -> &dyn FilesystemProvider {
        self.provider.as_ref()
    }
    pub fn new(
        provider: Arc<dyn FilesystemProvider>,
        limits: EngineLimits,
    ) -> PlatformResult<Self> {
        Self::build(provider, limits, None)
    }
    /// Desktop engines share one job manager; standalone construction remains for probes.
    pub fn with_job_manager(
        provider: Arc<dyn FilesystemProvider>,
        limits: EngineLimits,
        executor: Arc<crate::jobs::JobManager>,
    ) -> PlatformResult<Self> {
        Self::build(provider, limits, Some(executor))
    }
    fn build(
        provider: Arc<dyn FilesystemProvider>,
        limits: EngineLimits,
        executor: Option<Arc<crate::jobs::JobManager>>,
    ) -> PlatformResult<Self> {
        limits.validate()?;
        let shared = Arc::new(Shared {
            state: Mutex::new(State {
                queue: VecDeque::new(),
                snapshots: HashMap::new(),
                tokens: HashMap::new(),
                active: 0,
                peak_active: 0,
                shutdown: false,
            }),
            wake: Condvar::new(),
            used: Arc::new(AtomicUsize::new(0)),
            limits,
        });
        let mut engine = Self {
            shared,
            workers: vec![],
            executor,
            provider: provider.clone(),
            managed_ids: Mutex::new(vec![]),
        };
        if engine.executor.is_some() {
            return Ok(engine);
        }
        for index in 0..engine.shared.limits.workers {
            let shared = engine.shared.clone();
            let provider = provider.clone();
            let worker = thread::Builder::new()
                .name(format!("filesystem-{index}"))
                .spawn(move || worker(shared, provider))
                .map_err(|_| error(PlatformErrorKind::Unavailable, "spawn_worker"))?;
            engine.workers.push(worker);
        }
        Ok(engine)
    }
    /// Admission only: native I/O begins exclusively on dedicated workers.
    pub fn start(&self, root: NativePath, options: DirectoryOptions) -> PlatformResult<ScanHandle> {
        self.enqueue(root, options, Delivery::Stream)
    }
    /// For consumers that only use the final sorted snapshot. The channel closes on
    /// completion as usual, without duplicating rows into discarded preview batches.
    pub fn start_snapshot(
        &self,
        root: NativePath,
        options: DirectoryOptions,
        cancelled: Arc<AtomicBool>,
    ) -> PlatformResult<ScanHandle> {
        self.enqueue(root, options, Delivery::Snapshot { cancelled })
    }
    fn enqueue(
        &self,
        root: NativePath,
        options: DirectoryOptions,
        delivery: Delivery,
    ) -> PlatformResult<ScanHandle> {
        options.validate()?;
        if path_bytes(&root) > 65536 {
            return Err(error(PlatformErrorKind::LimitExceeded, "root"));
        }
        let mut state = self.shared.state.lock().expect("engine lock");
        prune(&mut state);
        if self.executor.is_some() {
            state.tokens.retain(|_, t| !t.is_cancelled());
        }
        if state.shutdown
            || state.queue.len() >= self.shared.limits.queue_capacity
            || state.snapshots.len() + state.tokens.len() >= self.shared.limits.snapshots
        {
            return Err(error(PlatformErrorKind::Busy, "enumeration_admission"));
        }
        static NEXT: AtomicU64 = AtomicU64::new(1);
        let id = NEXT
            .try_update(Ordering::Relaxed, Ordering::Relaxed, |n| n.checked_add(1))
            .map_err(|_| error(PlatformErrorKind::LimitExceeded, "snapshot_id"))?;
        let (sender, receiver) = mpsc::sync_channel(2);
        let token = CancellationToken::default();
        let completion = Arc::new(Mutex::new(None));
        state.tokens.insert(id, token.clone());
        let job = Job {
            id,
            root,
            options,
            sender,
            delivery,
            token: token.clone(),
            completion: completion.clone(),
            manager_token: None,
        };
        if let Some(executor) = &self.executor {
            let mut ids = self.managed_ids.lock().expect("managed IDs");
            ids.retain(|id| match executor.snapshot(*id) {
                Some(snapshot) if snapshot.state.terminal() => executor.forget(*id).is_err(),
                Some(_) => true,
                None => false,
            });
            let mut spec = crate::jobs::JobSpec::new(crate::jobs::JobKind::DirectoryScan);
            spec.source = crate::jobs::JobLabel::from_path(&job.root);
            spec.priority = crate::jobs::Priority::Interactive;
            spec.memory_bytes = self.shared.limits.snapshot_bytes;
            let mut work = ManagedScan {
                shared: self.shared.clone(),
                provider: self.provider.clone(),
                job: Some(job),
            };
            match executor.submit(spec, move |context: &crate::jobs::JobContext| {
                let job = work.job.as_mut().expect("pending scan");
                job.manager_token = Some(context.cancellation.clone());
                {
                    let mut state = work.shared.state.lock().expect("engine lock");
                    state.active += 1;
                    state.peak_active = state.peak_active.max(state.active);
                }
                if matches!(
                    execute(&work.shared, work.provider.as_ref(), job, Some(context)),
                    crate::jobs::Step::Yield
                ) {
                    return Ok(crate::jobs::Step::Yield);
                }
                let job = work.job.take().expect("completed scan");
                match job
                    .completion
                    .lock()
                    .expect("completion lock")
                    .as_ref()
                    .expect("scan result")
                {
                    Ok(summary) => {
                        let _ = context.report(crate::jobs::Progress {
                            completed: summary.observed,
                            total: Some(summary.observed),
                        });
                        Ok(crate::jobs::Step::Complete)
                    }
                    Err(e) if e.kind == PlatformErrorKind::Cancelled => {
                        Err(crate::jobs::JobError::Cancelled)
                    }
                    Err(_) => Err(crate::jobs::JobError::Permanent),
                }
            }) {
                Ok(id) => ids.push(id),
                Err(_) => {
                    state.tokens.remove(&id);
                    return Err(error(PlatformErrorKind::Busy, "job_admission"));
                }
            }
        } else {
            state.queue.push_back(job);
            self.shared.wake.notify_one();
        }
        Ok(ScanHandle {
            id,
            receiver,
            token,
            completion,
        })
    }
    /// Bounded random-access page for the desktop transport; snapshot identity is checked by page().
    pub fn page_at(&self, id: u64, offset: usize, limit: usize) -> PlatformResult<Page> {
        self.page(
            Cursor {
                snapshot: id,
                offset,
            },
            limit,
        )
    }
    pub fn first_page(&self, id: u64, limit: usize) -> PlatformResult<Page> {
        self.page(
            Cursor {
                snapshot: id,
                offset: 0,
            },
            limit,
        )
    }
    pub fn page(&self, cursor: Cursor, limit: usize) -> PlatformResult<Page> {
        if !(1..=256).contains(&limit) {
            return Err(error(PlatformErrorKind::LimitExceeded, "page_limit"));
        }
        let data = {
            let mut state = self.shared.state.lock().expect("engine lock");
            prune(&mut state);
            state
                .snapshots
                .get(&cursor.snapshot)
                .map(|s| s.data.clone())
                .ok_or_else(|| error(PlatformErrorKind::NotFound, "snapshot_expired"))?
        };
        if cursor.offset > data.rows.len() {
            return Err(error(PlatformErrorKind::InvalidPath, "cursor"));
        }
        let mut entries = Vec::with_capacity(limit.min(data.rows.len() - cursor.offset));
        let mut bytes = 0;
        for row in data.rows.iter().skip(cursor.offset).take(limit) {
            let size = entry_cost(&row.entry);
            if bytes + size > BATCH_BYTES {
                break;
            }
            bytes += size;
            entries.push(row.entry.clone());
        }
        let offset = cursor.offset + entries.len();
        let next = (offset < data.rows.len()).then_some(Cursor {
            snapshot: cursor.snapshot,
            offset,
        });
        Ok(Page {
            entries,
            next,
            summary: data.summary.clone(),
        })
    }
    pub fn release(&self, id: u64) -> bool {
        // Destruction of a six-figure snapshot must not hold up other pages.
        let retired = self
            .shared
            .state
            .lock()
            .expect("engine lock")
            .snapshots
            .remove(&id);
        retired.is_some()
    }
    pub fn stats(&self) -> EngineStats {
        let mut state = self.shared.state.lock().expect("engine lock");
        prune(&mut state);
        EngineStats {
            reserved_bytes: self.shared.used.load(Ordering::Acquire),
            snapshots: state.snapshots.len(),
            active: state.active,
            queued: if self.executor.is_some() {
                state.tokens.len().saturating_sub(state.active)
            } else {
                state.queue.len()
            },
            peak_active: state.peak_active,
        }
    }
}
impl Drop for FilesystemEngine {
    fn drop(&mut self) {
        let mut state = self.shared.state.lock().expect("engine lock");
        state.shutdown = true;
        for token in state.tokens.values() {
            token.cancel();
        }
        state.snapshots.clear();
        self.shared.wake.notify_all();
        // Do not join potentially blocked OS calls on the caller/UI thread. Workers own their state and exit cooperatively.
    }
}
fn worker(shared: Arc<Shared>, provider: Arc<dyn FilesystemProvider>) {
    loop {
        let job = {
            let mut state = shared.state.lock().expect("engine lock");
            while state.queue.is_empty() && !state.shutdown {
                state = shared.wake.wait(state).expect("engine wait");
            }
            let Some(job) = state.queue.pop_front() else {
                return;
            };
            state.active += 1;
            state.peak_active = state.peak_active.max(state.active);
            job
        };
        execute(&shared, provider.as_ref(), &job, None);
    }
}
struct ManagedScan {
    shared: Arc<Shared>,
    provider: Arc<dyn FilesystemProvider>,
    job: Option<Job>,
}
impl Drop for ManagedScan {
    fn drop(&mut self) {
        if let Some(job) = &self.job {
            job.token.cancel();
            *job.completion.lock().expect("completion lock") =
                Some(Err(error(PlatformErrorKind::Cancelled, "job_cancelled")));
        }
    }
}
fn execute(
    shared: &Shared,
    provider: &dyn FilesystemProvider,
    job: &Job,
    context: Option<&crate::jobs::JobContext>,
) -> crate::jobs::Step {
    let result = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
        scan(shared, provider, job, context)
    }))
    .unwrap_or_else(|_| Err(error(PlatformErrorKind::OsError, "worker_panic")));
    let mut state = shared.state.lock().expect("engine lock");
    state.active -= 1;
    let result = match result {
        Ok(None) => return crate::jobs::Step::Yield,
        Ok(Some(data)) => Ok(data),
        Err(e) => Err(e),
    };
    state.tokens.remove(&job.id);
    let result = match result {
        Ok(data) if check_cancel(job).is_ok() && !state.shutdown => {
            let summary = data.summary.clone();
            state.snapshots.insert(
                job.id,
                Snapshot {
                    data: Arc::new(data),
                    expires: Instant::now() + shared.limits.snapshot_ttl,
                },
            );
            Ok(summary)
        }
        Ok(_) => Err(error(PlatformErrorKind::Cancelled, "enumeration")),
        Err(e) => Err(e),
    };
    *job.completion.lock().expect("completion lock") = Some(result);
    crate::jobs::Step::Complete
}

fn check_cancel(job: &Job) -> PlatformResult<()> {
    if job.token.is_cancelled()
        || matches!(&job.delivery, Delivery::Snapshot { cancelled } if cancelled.load(Ordering::Acquire))
        || job
            .manager_token
            .as_ref()
            .is_some_and(CancellationToken::is_cancelled)
    {
        Err(error(PlatformErrorKind::Cancelled, "enumeration"))
    } else {
        Ok(())
    }
}
fn send(job: &Job, mut batch: Vec<DirectoryEntry>) -> PlatformResult<()> {
    if batch.is_empty() {
        return Ok(());
    }
    loop {
        check_cancel(job)?;
        match job.sender.try_send(batch) {
            Ok(()) => return Ok(()),
            Err(TrySendError::Disconnected(_)) => {
                return Err(error(PlatformErrorKind::Cancelled, "consumer_closed"));
            }
            Err(TrySendError::Full(value)) => {
                batch = value;
                thread::sleep(Duration::from_millis(2));
            }
        }
    }
}
fn entry_cost(entry: &DirectoryEntry) -> usize {
    std::mem::size_of::<DirectoryEntry>() * 2 + path_bytes(&entry.name)
}
fn raw_cmp(a: &NativePath, b: &NativePath) -> Cmp {
    match (a, b) {
        (NativePath::Unix(a), NativePath::Unix(b)) => a.cmp(b),
        (NativePath::Windows(a), NativePath::Windows(b)) => a.cmp(b),
        (NativePath::Unix(_), _) => Cmp::Less,
        _ => Cmp::Greater,
    }
}
fn compare(a: &Row, b: &Row, options: &DirectoryOptions) -> Cmp {
    let am = a.entry.metadata.as_ref().ok();
    let bm = b.entry.metadata.as_ref().ok();
    if let Some(group) = options.group {
        let order = field_order(a, b, group);
        if order != Cmp::Equal {
            return order;
        }
    }
    if options.directories_first {
        let rank = |m: Option<&FsMetadata>| m.is_some_and(|m| m.kind == FileKind::Directory);
        let order = rank(bm).cmp(&rank(am));
        if order != Cmp::Equal {
            return order;
        }
    }
    let order = field_order(a, b, options.sort)
        .then_with(|| raw_cmp(&a.entry.name, &b.entry.name))
        .then_with(|| a.entry.id.ordinal.cmp(&b.entry.id.ordinal));
    if options.descending {
        order.reverse()
    } else {
        order
    }
}
fn extension(row: &Row) -> &str {
    if row
        .entry
        .metadata
        .as_ref()
        .is_ok_and(|m| m.kind == FileKind::Directory)
    {
        return "";
    }
    row.key
        .rsplit_once('.')
        .filter(|(base, _)| !base.is_empty())
        .map_or("", |(_, ext)| ext)
}
fn field_order(a: &Row, b: &Row, field: SortField) -> Cmp {
    let am = a.entry.metadata.as_ref().ok();
    let bm = b.entry.metadata.as_ref().ok();
    match field {
        SortField::Name => a.key.cmp(&b.key),
        SortField::Extension => extension(a).cmp(extension(b)),
        SortField::Permissions => am
            .map(|m| (m.permissions.unix_mode, m.permissions.read_only))
            .cmp(&bm.map(|m| (m.permissions.unix_mode, m.permissions.read_only))),
        SortField::Size => am
            .and_then(|m| m.logical_size)
            .cmp(&bm.and_then(|m| m.logical_size)),
        SortField::Modified => am
            .and_then(|m| m.modified)
            .cmp(&bm.and_then(|m| m.modified)),
        SortField::Created => am.and_then(|m| m.created).cmp(&bm.and_then(|m| m.created)),
        SortField::Kind => am.map(|m| m.kind).cmp(&bm.map(|m| m.kind)),
    }
}

fn issue(summary: &mut SnapshotSummary, e: PlatformError) {
    summary.error_count += 1;
    if summary.issues.len() < 64 {
        summary.issues.push(e);
    }
}
fn scan(
    shared: &Shared,
    provider: &dyn FilesystemProvider,
    job: &Job,
    context: Option<&crate::jobs::JobContext>,
) -> PlatformResult<Option<SnapshotData>> {
    check_cancel(job)?;
    let root = provider.inspect(&job.root)?;
    check_cancel(job)?;
    if let Some(context) = context {
        let volume = root
            .volume_id
            .or_else(|| root.object_id.map(|id| id.volume));
        match context.try_volume(volume) {
            Ok(true) => (),
            Ok(false) => return Ok(None),
            Err(crate::jobs::JobError::Cancelled) => {
                return Err(error(PlatformErrorKind::Cancelled, "enumeration"));
            }
            Err(_) => return Err(error(PlatformErrorKind::Unavailable, "directory_changed")),
        }
    }
    let stream = provider.read_directory(&job.root)?;
    let mut summary = SnapshotSummary {
        id: job.id,
        entries: 0,
        observed: 0,
        error_count: 0,
        issues: vec![],
        truncated: false,
        changed_during_scan: Knowledge::Unknown,
        root_metadata: root.clone(),
        reserved_bytes: 0,
    };
    let mut budget = Budget {
        used: shared.used.clone(),
        limit: shared.limits.snapshot_bytes,
        bytes: 0,
    };
    if !budget.reserve(4096) {
        return Err(error(PlatformErrorKind::LimitExceeded, "snapshot_budget"));
    }
    let mut rows = Vec::new();
    let mut batch = Vec::new();
    let mut batch_bytes = 0;
    let needle = job.options.name_contains.as_ref().map(|s| {
        if job.options.case_sensitive {
            s.clone()
        } else {
            s.to_lowercase()
        }
    });
    let mut last_report = Instant::now();
    for observation in stream {
        check_cancel(job)?;
        summary.observed += 1;
        if let Some(ctx) = context
            && summary.observed.is_multiple_of(64)
            && last_report.elapsed() >= Duration::from_millis(250)
        {
            let _ = ctx.report(crate::jobs::Progress {
                completed: summary.observed,
                total: None,
            });
            last_report = Instant::now();
        }
        let observation = match observation {
            Ok(o) => o,
            Err(e) => {
                issue(&mut summary, e);
                continue;
            }
        };
        if path_bytes(&observation.name) > 65536 {
            issue(
                &mut summary,
                error(PlatformErrorKind::LimitExceeded, "entry_name"),
            );
            continue;
        }
        if let Err(e) = &observation.metadata {
            issue(&mut summary, e.clone());
        }
        if let Ok(meta) = &observation.metadata
            && ((!job.options.include_hidden && meta.hidden)
                || (!job.options.kinds.is_empty() && !job.options.kinds.contains(&meta.kind)))
        {
            continue;
        }
        let mut key = display_name(&observation.name);
        if !job.options.case_sensitive {
            if key.is_ascii() {
                key.make_ascii_lowercase();
            } else {
                key = key.to_lowercase();
            }
        }
        if needle.as_ref().is_some_and(|n| !key.contains(n)) {
            continue;
        }
        // Preserve inaccessible entries even with type/hidden filters: their unknown metadata is explicit.
        let boundary = match (
            root.volume_id,
            observation.metadata.as_ref().ok().and_then(|m| m.volume_id),
        ) {
            (Some(a), Some(b)) => {
                if a == b {
                    Knowledge::No
                } else {
                    Knowledge::Yes
                }
            }
            _ => Knowledge::Unknown,
        };
        let entry = DirectoryEntry {
            id: EntryId {
                snapshot: job.id,
                ordinal: summary.observed - 1,
            },
            name: observation.name,
            metadata: observation.metadata,
            filesystem_boundary: boundary,
        };
        let cost = entry_cost(&entry);
        // Row already includes DirectoryEntry. Charge two rows (retained and
        // possible stream copy), both path buffers, the sort key and additional
        // space for pointer vector capacity, alignment and allocator headers.
        let name_capacity = match &entry.name {
            NativePath::Unix(v) => v.capacity(),
            NativePath::Windows(v) => v.capacity() * 2,
        };
        let charge = 2 * std::mem::size_of::<Row>() + 2 * name_capacity + key.capacity() + 128;
        if cost > ENTRY_BYTES {
            issue(
                &mut summary,
                error(PlatformErrorKind::LimitExceeded, "entry_size"),
            );
            continue;
        }
        if rows.len() >= shared.limits.entries_per_snapshot || !budget.reserve(charge) {
            summary.truncated = true;
            issue(
                &mut summary,
                error(PlatformErrorKind::LimitExceeded, "snapshot_budget"),
            );
            break;
        }
        if matches!(job.delivery, Delivery::Stream) {
            if batch_bytes + cost > BATCH_BYTES {
                send(job, std::mem::take(&mut batch))?;
                batch_bytes = 0;
            }
            batch.push(entry.clone());
            batch_bytes += cost;
            if batch.len() >= job.options.batch_size {
                send(job, std::mem::take(&mut batch))?;
                batch_bytes = 0;
            }
        }
        rows.push(Box::new(Row { entry, key }));
    }
    send(job, batch)?;
    check_cancel(job)?;
    // Never hand out a new snapshot of a vanished or replaced mount.
    let after = provider.inspect(&job.root)?;
    if after.object_id != root.object_id || after.volume_id != root.volume_id {
        return Err(error(PlatformErrorKind::Unavailable, "directory_changed"));
    }
    if after.modified != root.modified {
        summary.changed_during_scan = Knowledge::Yes;
    }
    rows.sort_unstable_by(|a, b| compare(a, b, &job.options));
    check_cancel(job)?;
    summary.entries = rows.len();
    summary.reserved_bytes = budget.bytes;
    Ok(Some(SnapshotData {
        rows,
        summary,
        _budget: budget,
    }))
}
