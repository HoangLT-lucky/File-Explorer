//! Central bounded executor. Workloads run outside scheduler locks and must cooperate at step boundaries.
mod label;
mod scheduling;
use crate::{AppError, scheduler::CancellationToken};
pub use label::JobLabel;
use scheduling::Volume;
use std::{
    collections::{BTreeMap, VecDeque},
    panic::{AssertUnwindSafe, catch_unwind},
    sync::{
        Arc, Condvar, Mutex,
        atomic::{AtomicU64, Ordering},
    },
    thread,
    time::{Duration, Instant},
};

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct JobId(pub u64);
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum JobKind {
    DirectoryScan,
    Thumbnail,
    Preview,
    Metadata,
    Copy,
    Move,
    Delete,
    Hash,
    SearchIndex,
    DiskUsage,
    DuplicateDetection,
    ArchiveExtraction,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum Priority {
    Background,
    Normal,
    High,
    Interactive,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ResourceClass {
    Cpu,
    DiskIo,
    Memory,
    Network,
    Interactive,
}
impl ResourceClass {
    fn index(self) -> usize {
        self as usize
    }
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum JobState {
    Queued,
    Waiting,
    Running,
    Cancelling,
    PauseRequested,
    Paused,
    RetryWaiting,
    Succeeded,
    Failed,
    Cancelled,
}
impl JobState {
    pub fn terminal(self) -> bool {
        matches!(self, Self::Succeeded | Self::Failed | Self::Cancelled)
    }
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum JobError {
    Cancelled,
    Transient,
    Permanent,
    WorkerPanicked,
    DependencyFailed,
}
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Progress {
    pub completed: u64,
    pub total: Option<u64>,
}
#[derive(Clone, Debug)]
pub struct RetryPolicy {
    pub max_retries: u8,
    pub initial_delay: Duration,
    pub max_delay: Duration,
}
impl Default for RetryPolicy {
    fn default() -> Self {
        Self {
            max_retries: 0,
            initial_delay: Duration::from_millis(100),
            max_delay: Duration::from_secs(30),
        }
    }
}
#[derive(Clone, Debug)]
pub struct JobSpec {
    pub kind: JobKind,
    pub source: Option<JobLabel>,
    pub destination: Option<JobLabel>,
    pub priority: Priority,
    /// All classes are acquired atomically, preventing resource-order deadlocks.
    pub resources: Vec<ResourceClass>,
    pub memory_bytes: usize,
    pub dependencies: Vec<JobId>,
    /// Opaque, caller-scoped operation identity; never a displayed path.
    pub deduplication_key: Option<String>,
    pub pause_supported: bool,
    /// True only for workloads whose repeated attempts are safe.
    pub retry_safe: bool,
    /// Allow this terminal record to be forgotten only when history fills.
    pub discardable: bool,
    pub retry: RetryPolicy,
}
impl JobSpec {
    pub fn new(kind: JobKind) -> Self {
        let resources = match kind {
            JobKind::Thumbnail
            | JobKind::Preview
            | JobKind::Hash
            | JobKind::DuplicateDetection
            | JobKind::ArchiveExtraction => vec![ResourceClass::Cpu, ResourceClass::DiskIo],
            _ => vec![ResourceClass::DiskIo],
        };
        Self {
            kind,
            source: None,
            destination: None,
            priority: Priority::Normal,
            resources,
            memory_bytes: 1024 * 1024,
            dependencies: vec![],
            deduplication_key: None,
            pause_supported: false,
            retry_safe: false,
            discardable: false,
            retry: RetryPolicy::default(),
        }
    }
}
#[derive(Clone, Debug)]
pub struct JobSnapshot {
    pub id: JobId,
    pub kind: JobKind,
    pub source: Option<JobLabel>,
    pub destination: Option<JobLabel>,
    pub priority: Priority,
    pub state: JobState,
    pub progress: Progress,
    pub attempt: u16,
    pub error: Option<JobError>,
    pub pause_supported: bool,
}
#[derive(Clone, Debug)]
pub struct JobEvent {
    pub removed: bool,
    pub sequence: u64,
    pub job: JobSnapshot,
}
#[derive(Clone, Debug)]
pub struct EventPage {
    pub events: Vec<JobEvent>,
    pub latest: u64,
    pub resync_required: bool,
}
#[derive(Clone, Debug)]
pub struct Limits {
    pub workers: usize,
    /// Bounds ALL outstanding jobs, including running, paused and dependency-blocked jobs.
    pub capacity: usize,
    pub retained_jobs: usize,
    pub event_capacity: usize,
    pub memory_bytes: usize,
    pub class_slots: [usize; 5],
}
impl Default for Limits {
    fn default() -> Self {
        Self {
            workers: 4,
            capacity: 128,
            retained_jobs: 512,
            event_capacity: 1024,
            memory_bytes: 256 * 1024 * 1024,
            class_slots: [2, 2, 1, 2, 4],
        }
    }
}
pub enum Step {
    Complete,
    Yield,
}
/// A step must be bounded and check the cancellation token during lengthy native work.
/// Yield retains workload state, releases resource permits and allows interactive work to run.
/// On retry, the same workload is called again; retry-safe implementations own their recovery.
pub trait JobTask: Send + 'static {
    fn step(&mut self, context: &JobContext) -> Result<Step, JobError>;
}
impl<F: FnMut(&JobContext) -> Result<Step, JobError> + Send + 'static> JobTask for F {
    fn step(&mut self, context: &JobContext) -> Result<Step, JobError> {
        self(context)
    }
}
pub struct JobContext {
    id: JobId,
    shared: Arc<Shared>,
    pub cancellation: CancellationToken,
}
impl JobContext {
    pub fn checkpoint(&self) -> Result<(), JobError> {
        if self.cancellation.is_cancelled() {
            Err(JobError::Cancelled)
        } else {
            Ok(())
        }
    }
    pub fn pause_requested(&self) -> bool {
        self.shared
            .state
            .lock()
            .expect("jobs lock")
            .jobs
            .get(&self.id)
            .is_some_and(|r| r.pause)
    }
    /// Decoder inputs become known only after the worker resolves a snapshot.
    pub fn describe_source(&self, path: &crate::platform::NativePath) {
        let Some(label) = JobLabel::from_path(path) else {
            return;
        };
        let mut state = self.shared.state.lock().expect("jobs lock");
        if let Some(record) = state.jobs.get_mut(&self.id)
            && record.snapshot.source.is_none()
            && !record.token.is_cancelled()
        {
            record.snapshot.source = Some(label);
            emit(&mut state, self.id, self.shared.limits.event_capacity);
        }
    }
    /// Progress is monotonic within an attempt; retries reset it to zero.
    pub fn report(&self, progress: Progress) -> Result<(), AppError> {
        if progress.total.is_some_and(|n| progress.completed > n) {
            return Err(AppError::InvalidRequest);
        }
        let mut state = self.shared.state.lock().expect("jobs lock");
        let record = state
            .jobs
            .get_mut(&self.id)
            .ok_or(AppError::InvalidRequest)?;
        if record.token.is_cancelled() {
            return Err(AppError::Cancelled);
        }
        if progress.completed < record.snapshot.progress.completed {
            return Err(AppError::InvalidRequest);
        }
        if record.snapshot.progress != progress {
            record.snapshot.progress = progress;
            emit(&mut state, self.id, self.shared.limits.event_capacity);
        }
        Ok(())
    }
}
struct Record {
    spec: JobSpec,
    snapshot: JobSnapshot,
    task: Option<Box<dyn JobTask>>,
    token: CancellationToken,
    volume: Option<Volume>,
    pause: bool,
    ready_at: Instant,
    order: u64,
}
struct State {
    jobs: BTreeMap<JobId, Record>,
    events: VecDeque<JobEvent>,
    sequence: u64,
    order: u64,
    used: [usize; 5],
    memory: usize,
    volumes: BTreeMap<Volume, JobId>,
    stopping: bool,
}
struct Shared {
    state: Mutex<State>,
    wake: Condvar,
    limits: Limits,
}
pub struct JobManager {
    shared: Arc<Shared>,
    workers: Mutex<Vec<thread::JoinHandle<()>>>,
}
fn emit(state: &mut State, id: JobId, capacity: usize) {
    state.sequence += 1;
    state.events.push_back(JobEvent {
        removed: false,
        sequence: state.sequence,
        job: state.jobs[&id].snapshot.clone(),
    });
    while state.events.len() > capacity {
        state.events.pop_front();
    }
}
fn finish(
    state: &mut State,
    id: JobId,
    status: JobState,
    error: Option<JobError>,
    capacity: usize,
) {
    let record = state.jobs.get_mut(&id).expect("known job");
    record.snapshot.state = status;
    record.snapshot.error = error;
    // Drop workload captures only after removing them outside this lock (worker/submit cleanup).
    emit(state, id, capacity);
}
// Return queued captures to the caller for destruction outside the scheduler lock.
fn cancel_job(
    state: &mut State,
    id: JobId,
    capacity: usize,
) -> Result<Option<Box<dyn JobTask>>, AppError> {
    let record = state.jobs.get_mut(&id).ok_or(AppError::InvalidRequest)?;
    if record.snapshot.state.terminal() || record.snapshot.state == JobState::Cancelling {
        return Ok(None);
    }
    record.token.cancel();
    let task = record.task.take();
    if task.is_some() {
        finish(
            state,
            id,
            JobState::Cancelled,
            Some(JobError::Cancelled),
            capacity,
        );
    } else {
        record.snapshot.state = JobState::Cancelling;
        emit(state, id, capacity);
    }
    Ok(task)
}

impl JobManager {
    pub fn new(limits: Limits) -> Result<Self, AppError> {
        if !(1..=64).contains(&limits.workers)
            || !(2..=4096).contains(&limits.capacity)
            || limits.retained_jobs < limits.capacity
            || limits.retained_jobs > 16384
            || !(1..=65536).contains(&limits.event_capacity)
            || limits.memory_bytes == 0
            || limits.class_slots.iter().any(|n| *n == 0 || *n > 64)
        {
            return Err(AppError::InvalidRequest);
        }
        let manager = Self {
            shared: Arc::new(Shared {
                state: Mutex::new(State {
                    jobs: BTreeMap::new(),
                    events: VecDeque::new(),
                    sequence: 0,
                    order: 0,
                    used: [0; 5],
                    memory: 0,
                    volumes: BTreeMap::new(),
                    stopping: false,
                }),
                wake: Condvar::new(),
                limits,
            }),
            workers: Mutex::new(vec![]),
        };
        for i in 0..manager.shared.limits.workers {
            let shared = manager.shared.clone();
            let handle = thread::Builder::new()
                .name(format!("jobs-{i}"))
                .spawn(move || worker(shared))
                .map_err(|_| AppError::Internal)?;
            manager.workers.lock().expect("workers lock").push(handle);
        }
        Ok(manager)
    }
    pub fn submit(&self, mut spec: JobSpec, task: impl JobTask) -> Result<JobId, AppError> {
        for required in match spec.kind {
            JobKind::Thumbnail | JobKind::Preview => {
                &[ResourceClass::Cpu, ResourceClass::DiskIo][..]
            }
            JobKind::DirectoryScan | JobKind::SearchIndex | JobKind::DiskUsage => {
                &[ResourceClass::DiskIo][..]
            }
            _ => &[],
        } {
            if !spec.resources.contains(required) {
                spec.resources.push(*required);
            }
        }
        if spec.priority == Priority::Interactive
            && !spec.resources.contains(&ResourceClass::Interactive)
        {
            spec.resources.push(ResourceClass::Interactive);
        }
        if spec.resources.is_empty()
            || spec.resources.len() > 5
            || spec
                .resources
                .iter()
                .enumerate()
                .any(|(i, r)| spec.resources[..i].contains(r))
            || spec.memory_bytes > self.shared.limits.memory_bytes
            || spec.dependencies.len() > 32
            || spec
                .deduplication_key
                .as_ref()
                .is_some_and(|k| k.is_empty() || k.len() > 256)
            || spec.retry.max_retries > 10
            || spec.retry.initial_delay > spec.retry.max_delay
            || spec.retry.max_delay > Duration::from_secs(3600)
            || (spec.retry.max_retries > 0 && !spec.retry_safe)
        {
            return Err(AppError::InvalidRequest);
        }
        let mut state = self.shared.state.lock().expect("jobs lock");
        if state.stopping {
            return Err(AppError::Cancelled);
        }
        if let Some(key) = &spec.deduplication_key
            && let Some(record) = state.jobs.values().find(|r| {
                !r.snapshot.state.terminal()
                    && r.spec.kind == spec.kind
                    && r.spec.deduplication_key.as_ref() == Some(key)
            })
        {
            return Ok(record.snapshot.id);
        }
        if spec
            .dependencies
            .iter()
            .any(|id| !state.jobs.contains_key(id))
        {
            return Err(AppError::InvalidRequest);
        }
        let outstanding = state
            .jobs
            .values()
            .filter(|r| !r.snapshot.state.terminal())
            .count();
        let capacity =
            self.shared.limits.capacity - usize::from(spec.priority != Priority::Interactive);
        if outstanding >= capacity {
            return Err(AppError::Busy);
        }
        if state.jobs.len() >= self.shared.limits.retained_jobs {
            state.reclaim_history(&spec, self.shared.limits.event_capacity)?;
        }
        static NEXT: AtomicU64 = AtomicU64::new(1);
        let id = JobId(
            NEXT.try_update(Ordering::Relaxed, Ordering::Relaxed, |n| n.checked_add(1))
                .map_err(|_| AppError::Internal)?,
        );
        state.order += 1;
        let order = state.order;
        let snapshot = JobSnapshot {
            id,
            kind: spec.kind,
            source: spec.source.take(),
            destination: spec.destination.take(),
            priority: spec.priority,
            state: if spec.dependencies.is_empty() {
                JobState::Queued
            } else {
                JobState::Waiting
            },
            progress: Progress::default(),
            attempt: 1,
            error: None,
            pause_supported: spec.pause_supported,
        };
        state.jobs.insert(
            id,
            Record {
                spec,
                snapshot,
                task: Some(Box::new(task)),
                token: CancellationToken::default(),
                volume: None,
                pause: false,
                ready_at: Instant::now(),
                order,
            },
        );
        emit(&mut state, id, self.shared.limits.event_capacity);
        self.shared.wake.notify_all();
        Ok(id)
    }
    pub fn snapshot(&self, id: JobId) -> Option<JobSnapshot> {
        self.shared
            .state
            .lock()
            .expect("jobs lock")
            .jobs
            .get(&id)
            .map(|r| r.snapshot.clone())
    }
    /// Bounded authoritative snapshot for event-loss recovery.
    pub fn snapshots(&self) -> Vec<JobSnapshot> {
        self.shared
            .state
            .lock()
            .expect("jobs lock")
            .jobs
            .values()
            .map(|r| r.snapshot.clone())
            .collect()
    }
    pub fn events_since(&self, after: u64) -> EventPage {
        let state = self.shared.state.lock().expect("jobs lock");
        EventPage {
            events: state
                .events
                .iter()
                .filter(|e| e.sequence > after)
                .cloned()
                .collect(),
            latest: state.sequence,
            resync_required: after > state.sequence
                || state.events.front().is_some_and(|e| after < e.sequence - 1),
        }
    }
    /// Atomic event cursor + resynchronization snapshot, safe against concurrent completion/removal.
    pub fn task_manager_view(&self, after: u64) -> (EventPage, Vec<JobSnapshot>) {
        let state = self.shared.state.lock().expect("jobs lock");
        let resync = after == 0
            || after > state.sequence
            || state.events.front().is_some_and(|e| after < e.sequence - 1);
        let jobs = if resync {
            state.jobs.values().map(|r| r.snapshot.clone()).collect()
        } else {
            vec![]
        };
        let page = EventPage {
            latest: state.sequence,
            resync_required: resync,
            events: if resync {
                vec![]
            } else {
                state
                    .events
                    .iter()
                    .filter(|e| e.sequence > after)
                    .cloned()
                    .collect()
            },
        };
        (page, jobs)
    }
    pub fn cancel(&self, id: JobId) -> Result<(), AppError> {
        let mut state = self.shared.state.lock().expect("jobs lock");
        let removed = cancel_job(&mut state, id, self.shared.limits.event_capacity)?;
        drop(state);
        drop(removed);
        self.shared.wake.notify_all();
        Ok(())
    }
    pub fn pause(&self, id: JobId) -> Result<(), AppError> {
        self.set_pause(id, true)
    }
    pub fn resume(&self, id: JobId) -> Result<(), AppError> {
        self.set_pause(id, false)
    }
    fn set_pause(&self, id: JobId, pause: bool) -> Result<(), AppError> {
        let mut state = self.shared.state.lock().expect("jobs lock");
        let r = state.jobs.get(&id).ok_or(AppError::InvalidRequest)?;
        if !r.spec.pause_supported || r.snapshot.state.terminal() || r.token.is_cancelled() {
            return Err(AppError::InvalidRequest);
        }
        if r.pause == pause {
            return Ok(());
        }
        let waiting = r.spec.dependencies.iter().any(|id| {
            state
                .jobs
                .get(id)
                .is_none_or(|d| d.snapshot.state != JobState::Succeeded)
        });
        let r = state.jobs.get_mut(&id).expect("known job");
        r.pause = pause;
        r.snapshot.state = if r.task.is_none() {
            if pause {
                JobState::PauseRequested
            } else {
                JobState::Running
            }
        } else if pause {
            JobState::Paused
        } else if waiting {
            JobState::Waiting
        } else if r.ready_at > Instant::now() {
            JobState::RetryWaiting
        } else {
            JobState::Queued
        };
        emit(&mut state, id, self.shared.limits.event_capacity);
        self.shared.wake.notify_all();
        Ok(())
    }
    /// Explicit retention backpressure: forget completed jobs after UI acknowledgement.
    pub fn forget(&self, id: JobId) -> Result<(), AppError> {
        let mut state = self.shared.state.lock().expect("jobs lock");
        if !state
            .jobs
            .get(&id)
            .is_some_and(|r| r.snapshot.state.terminal())
            || state
                .jobs
                .values()
                .any(|r| !r.snapshot.state.terminal() && r.spec.dependencies.contains(&id))
        {
            return Err(AppError::InvalidRequest);
        }
        state.remove_terminal(id, self.shared.limits.event_capacity);
        Ok(())
    }
    /// Includes queued, paused and retrying work, even when no worker is running.
    pub fn has_outstanding(&self) -> bool {
        self.shared
            .state
            .lock()
            .expect("jobs lock")
            .jobs
            .values()
            .any(|job| !job.snapshot.state.terminal())
    }

    /// Check and close admission under the same lock used by submit.
    pub fn try_stop_idle(&self) -> bool {
        let mut state = self.shared.state.lock().expect("jobs lock");
        if state
            .jobs
            .values()
            .any(|job| !job.snapshot.state.terminal())
        {
            return false;
        }
        state.stopping = true;
        self.shared.wake.notify_all();
        true
    }

    /// Nonblocking shutdown request. Join on a lifecycle thread, not the UI thread.
    pub fn request_shutdown(&self) {
        let mut state = self.shared.state.lock().expect("jobs lock");
        state.stopping = true;
        let ids: Vec<_> = state.jobs.keys().copied().collect();
        let mut removed = Vec::new();
        for id in ids {
            if let Some(task) =
                cancel_job(&mut state, id, self.shared.limits.event_capacity).expect("known job")
            {
                removed.push(task);
            }
        }
        drop(state);
        drop(removed);
        self.shared.wake.notify_all();
    }
    pub fn shutdown(&self) {
        self.request_shutdown();
        for handle in self.workers.lock().expect("workers lock").drain(..) {
            let _ = handle.join();
        }
    }
}
impl Drop for JobManager {
    fn drop(&mut self) {
        self.shutdown();
    }
}
fn worker(shared: Arc<Shared>) {
    loop {
        let (id, mut task, token, resources, bytes) = {
            let mut state = shared.state.lock().expect("jobs lock");
            loop {
                if state.stopping {
                    return;
                }
                let failed: Vec<_> = state
                    .jobs
                    .iter()
                    .filter(|(_, r)| {
                        !r.snapshot.state.terminal()
                            && r.task.is_some()
                            && r.spec.dependencies.iter().any(|id| {
                                state.jobs.get(id).is_none_or(|d| {
                                    matches!(
                                        d.snapshot.state,
                                        JobState::Failed | JobState::Cancelled
                                    )
                                })
                            })
                    })
                    .map(|(id, _)| *id)
                    .collect();
                if !failed.is_empty() {
                    let mut removed = Vec::new();
                    for id in failed {
                        removed.push(state.jobs.get_mut(&id).expect("job").task.take());
                        finish(
                            &mut state,
                            id,
                            JobState::Failed,
                            Some(JobError::DependencyFailed),
                            shared.limits.event_capacity,
                        );
                    }
                    drop(state);
                    drop(removed);
                    state = shared.state.lock().expect("jobs lock");
                    continue;
                }
                let now = Instant::now();
                let next = state
                    .jobs
                    .iter()
                    .filter(|(_, r)| {
                        !r.snapshot.state.terminal()
                            && r.task.is_some()
                            && !r.pause
                            && r.ready_at <= now
                            && r.volume.is_none_or(|v| !state.volumes.contains_key(&v))
                            && r.spec.dependencies.iter().all(|id| {
                                state
                                    .jobs
                                    .get(id)
                                    .is_some_and(|d| d.snapshot.state == JobState::Succeeded)
                            })
                            && r.spec.memory_bytes <= shared.limits.memory_bytes - state.memory
                            && r.spec.resources.iter().all(|c| {
                                state.used[c.index()] < shared.limits.class_slots[c.index()]
                            })
                    })
                    .max_by_key(|(_, r)| (r.spec.priority, std::cmp::Reverse(r.order)))
                    .map(|(id, _)| *id);
                if let Some(id) = next {
                    let r = state.jobs.get_mut(&id).expect("job");
                    r.snapshot.state = JobState::Running;
                    r.snapshot.error = None;
                    let task = r.task.take().expect("queued task");
                    let token = r.token.clone();
                    let resources = r.spec.resources.clone();
                    let bytes = r.spec.memory_bytes;
                    if let Some(volume) = r.volume {
                        state.volumes.insert(volume, id);
                    }
                    for c in &resources {
                        state.used[c.index()] += 1;
                    }
                    state.memory += bytes;
                    emit(&mut state, id, shared.limits.event_capacity);
                    break (id, task, token, resources, bytes);
                }
                // Submit, resume, cancellation, completion and shutdown all signal wake.
                // Only a delayed retry needs a timer. Idle pools can sleep indefinitely.
                let deadline = state
                    .jobs
                    .values()
                    .filter(|job| job.task.is_some() && !job.pause && job.ready_at > now)
                    .map(|job| job.ready_at)
                    .min();
                state = match deadline {
                    Some(at) => {
                        shared
                            .wake
                            .wait_timeout(state, at.saturating_duration_since(now))
                            .expect("jobs wait")
                            .0
                    }
                    None => shared.wake.wait(state).expect("jobs wait"),
                };
            }
        };
        let context = JobContext {
            id,
            shared: shared.clone(),
            cancellation: token.clone(),
        };
        let result = catch_unwind(AssertUnwindSafe(|| {
            context.checkpoint()?;
            task.step(&context)
        }))
        .unwrap_or(Err(JobError::WorkerPanicked));
        let mut state = shared.state.lock().expect("jobs lock");
        for c in resources {
            state.used[c.index()] -= 1;
        }
        state.memory -= bytes;
        // The first step may have discovered a volume already held by another job.
        state.volumes.retain(|_, owner| *owner != id);
        state.order += 1;
        let order = state.order;
        let r = state.jobs.get_mut(&id).expect("running job");
        if token.is_cancelled() {
            r.snapshot.state = JobState::Cancelled;
            r.snapshot.error = Some(JobError::Cancelled);
        } else {
            match result {
                Ok(Step::Complete) => {
                    r.snapshot.state = JobState::Succeeded;
                    r.snapshot.error = None;
                }
                Ok(Step::Yield) => {
                    r.snapshot.state = if r.pause {
                        JobState::Paused
                    } else {
                        JobState::Queued
                    };
                    r.order = order;
                }
                Err(JobError::Transient)
                    if r.spec.retry_safe
                        && r.snapshot.attempt <= u16::from(r.spec.retry.max_retries) =>
                {
                    let delay = r
                        .spec
                        .retry
                        .initial_delay
                        .saturating_mul(1 << (r.snapshot.attempt - 1))
                        .min(r.spec.retry.max_delay);
                    r.ready_at = Instant::now() + delay;
                    r.snapshot.attempt += 1;
                    r.snapshot.progress = Progress::default();
                    r.snapshot.error = Some(JobError::Transient);
                    r.snapshot.state = if r.pause {
                        JobState::Paused
                    } else {
                        JobState::RetryWaiting
                    };
                }
                Err(error) => {
                    r.snapshot.state = if error == JobError::Cancelled {
                        JobState::Cancelled
                    } else {
                        JobState::Failed
                    };
                    r.snapshot.error = Some(error);
                }
            }
        }
        if !r.snapshot.state.terminal() {
            r.task = Some(task);
            emit(&mut state, id, shared.limits.event_capacity);
            drop(state);
        } else {
            emit(&mut state, id, shared.limits.event_capacity);
            drop(state);
            let _ = catch_unwind(AssertUnwindSafe(|| drop(task)));
        }
        shared.wake.notify_all();
    }
}
#[cfg(test)]
mod tests;
