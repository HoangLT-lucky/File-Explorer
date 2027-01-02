use super::*;
use std::sync::mpsc;
fn manager(workers: usize, capacity: usize) -> JobManager {
    JobManager::new(Limits {
        workers,
        capacity,
        ..Limits::default()
    })
    .unwrap()
}
fn done(_: &JobContext) -> Result<Step, JobError> {
    Ok(Step::Complete)
}
fn wait(m: &JobManager, id: JobId, expected: JobState) -> JobSnapshot {
    let deadline = Instant::now() + Duration::from_secs(3);
    loop {
        let s = m.snapshot(id).unwrap();
        if s.state == expected {
            return s;
        }
        assert!(
            Instant::now() < deadline,
            "expected {expected:?}, got {s:?}"
        );
        thread::sleep(Duration::from_millis(1));
    }
}
fn block(m: &JobManager) -> (JobId, mpsc::Sender<()>) {
    let (started, ready) = mpsc::channel();
    let (release, receiver) = mpsc::channel();
    let id = m
        .submit(JobSpec::new(JobKind::Copy), move |_: &JobContext| {
            started.send(()).unwrap();
            receiver.recv_timeout(Duration::from_secs(3)).unwrap();
            Ok(Step::Complete)
        })
        .unwrap();
    ready.recv_timeout(Duration::from_secs(3)).unwrap();
    (id, release)
}
#[test]
fn priority_reservation_saturation_and_deduplication() {
    let m = manager(1, 4);
    let (first, release) = block(&m);
    let (tx, rx) = mpsc::channel();
    let mut spec = JobSpec::new(JobKind::Thumbnail);
    spec.priority = Priority::Background;
    spec.deduplication_key = Some("thumbnail-1".into());
    let tx1 = tx.clone();
    let low = m
        .submit(spec.clone(), move |_: &JobContext| {
            tx1.send(1).unwrap();
            Ok(Step::Complete)
        })
        .unwrap();
    assert_eq!(m.submit(spec, done).unwrap(), low);
    m.submit(JobSpec::new(JobKind::Metadata), done).unwrap();
    assert_eq!(
        m.submit(JobSpec::new(JobKind::Hash), done),
        Err(AppError::Busy)
    );
    let mut high = JobSpec::new(JobKind::DirectoryScan);
    high.priority = Priority::Interactive;
    let last = m
        .submit(high, move |_: &JobContext| {
            tx.send(2).unwrap();
            Ok(Step::Complete)
        })
        .unwrap();
    release.send(()).unwrap();
    wait(&m, first, JobState::Succeeded);
    wait(&m, last, JobState::Succeeded);
    assert_eq!(rx.recv_timeout(Duration::from_secs(3)).unwrap(), 2);
    wait(&m, low, JobState::Succeeded);
}
#[test]
fn cancellation_shutdown_and_rejection() {
    let m = manager(2, 8);
    let id = m
        .submit(JobSpec::new(JobKind::DiskUsage), |c: &JobContext| {
            while !c.cancellation.is_cancelled() {
                thread::sleep(Duration::from_millis(1));
            }
            c.checkpoint()?;
            Ok(Step::Complete)
        })
        .unwrap();
    wait(&m, id, JobState::Running);
    m.cancel(id).unwrap();
    wait(&m, id, JobState::Cancelled);
    let active = m
        .submit(JobSpec::new(JobKind::SearchIndex), |c: &JobContext| {
            while !c.cancellation.is_cancelled() {
                thread::sleep(Duration::from_millis(1));
            }
            c.checkpoint()?;
            Ok(Step::Complete)
        })
        .unwrap();
    wait(&m, active, JobState::Running);
    m.shutdown();
    assert_eq!(m.snapshot(active).unwrap().state, JobState::Cancelled);
    assert_eq!(
        m.submit(JobSpec::new(JobKind::Hash), done),
        Err(AppError::Cancelled)
    );
}
#[test]
fn dependencies_failure_and_worker_panic_recovery() {
    let m = manager(1, 8);
    let (first, release) = block(&m);
    let bad = m
        .submit(
            JobSpec::new(JobKind::Metadata),
            |_: &JobContext| -> Result<Step, JobError> { panic!("injected worker failure") },
        )
        .unwrap();
    let mut spec = JobSpec::new(JobKind::SearchIndex);
    spec.dependencies = vec![bad];
    let dependent = m.submit(spec, done).unwrap();
    release.send(()).unwrap();
    wait(&m, first, JobState::Succeeded);
    assert_eq!(
        wait(&m, bad, JobState::Failed).error,
        Some(JobError::WorkerPanicked)
    );
    assert_eq!(
        wait(&m, dependent, JobState::Failed).error,
        Some(JobError::DependencyFailed)
    );
    let recovery = m.submit(JobSpec::new(JobKind::Metadata), done).unwrap();
    wait(&m, recovery, JobState::Succeeded);
    let mut spec = JobSpec::new(JobKind::Hash);
    spec.dependencies = vec![recovery];
    let success = m.submit(spec, done).unwrap();
    wait(&m, success, JobState::Succeeded);
}
#[test]
fn idle_shutdown_preserves_paused_work_and_closes_admission_only_on_success() {
    let m = manager(1, 8);
    let (running, release) = block(&m);
    assert!(m.has_outstanding());
    assert!(!m.try_stop_idle());
    let mut spec = JobSpec::new(JobKind::Hash);
    spec.pause_supported = true;
    let paused = m.submit(spec, done).unwrap();
    m.pause(paused).unwrap();
    release.send(()).unwrap();
    wait(&m, running, JobState::Succeeded);
    assert!(m.has_outstanding());
    assert!(!m.try_stop_idle());
    m.resume(paused).unwrap();
    wait(&m, paused, JobState::Succeeded);
    assert!(!m.has_outstanding());
    assert!(m.try_stop_idle());
    assert!(m.submit(JobSpec::new(JobKind::Hash), done).is_err());
    m.shutdown();
}

#[test]
fn pause_releases_worker_and_resume_continues() {
    let m = manager(1, 8);
    let (first, release) = block(&m);
    let mut spec = JobSpec::new(JobKind::Hash);
    spec.pause_supported = true;
    let id = m.submit(spec, done).unwrap();
    m.pause(id).unwrap();
    release.send(()).unwrap();
    wait(&m, first, JobState::Succeeded);
    let next = m.submit(JobSpec::new(JobKind::Metadata), done).unwrap();
    wait(&m, next, JobState::Succeeded);
    assert_eq!(m.snapshot(id).unwrap().state, JobState::Paused);
    m.resume(id).unwrap();
    wait(&m, id, JobState::Succeeded);
}
#[test]
fn retries_progress_events_and_retention() {
    let m = JobManager::new(Limits {
        workers: 1,
        capacity: 2,
        retained_jobs: 2,
        event_capacity: 2,
        ..Limits::default()
    })
    .unwrap();
    let mut spec = JobSpec::new(JobKind::Hash);
    spec.retry_safe = true;
    spec.retry.max_retries = 2;
    spec.retry.initial_delay = Duration::from_millis(1);
    let mut attempt = 0;
    let id = m
        .submit(spec, move |c: &JobContext| {
            attempt += 1;
            c.report(Progress {
                completed: 1,
                total: Some(2),
            })
            .unwrap();
            if attempt < 3 {
                Err(JobError::Transient)
            } else {
                Ok(Step::Complete)
            }
        })
        .unwrap();
    assert_eq!(wait(&m, id, JobState::Succeeded).attempt, 3);
    let events = m.events_since(0);
    assert!(events.resync_required);
    assert_eq!(events.events.len(), 2);
    assert!(m.events_since(events.latest).events.is_empty());
    let second = m.submit(JobSpec::new(JobKind::Metadata), done).unwrap();
    wait(&m, second, JobState::Succeeded);
    assert_eq!(
        m.submit(JobSpec::new(JobKind::Metadata), done),
        Err(AppError::Busy)
    );
    m.forget(id).unwrap();
    assert!(m.submit(JobSpec::new(JobKind::Metadata), done).is_ok());
}
#[test]
fn concurrent_resource_and_memory_budgets() {
    let m = JobManager::new(Limits {
        workers: 4,
        memory_bytes: 2,
        class_slots: [1, 1, 1, 1, 1],
        ..Limits::default()
    })
    .unwrap();
    let (started, rx) = mpsc::channel();
    let (release, gate) = mpsc::channel();
    let mut first = JobSpec::new(JobKind::Thumbnail);
    first.memory_bytes = 1;
    let id = m
        .submit(first, move |_: &JobContext| {
            started.send(()).unwrap();
            gate.recv_timeout(Duration::from_secs(3)).unwrap();
            Ok(Step::Complete)
        })
        .unwrap();
    rx.recv_timeout(Duration::from_secs(3)).unwrap();
    let mut disk = JobSpec::new(JobKind::DiskUsage);
    disk.memory_bytes = 1;
    let blocked = m.submit(disk, done).unwrap();
    let mut network = JobSpec::new(JobKind::Metadata);
    network.resources = vec![ResourceClass::Network];
    network.memory_bytes = 1;
    let parallel = m.submit(network, done).unwrap();
    wait(&m, parallel, JobState::Succeeded);
    assert_eq!(m.snapshot(blocked).unwrap().state, JobState::Queued);
    release.send(()).unwrap();
    wait(&m, id, JobState::Succeeded);
    wait(&m, blocked, JobState::Succeeded);
}
#[test]
fn invalid_specs_and_unsafe_retries_are_rejected() {
    let m = manager(1, 4);
    let mut spec = JobSpec::new(JobKind::Delete);
    spec.retry.max_retries = 1;
    assert_eq!(m.submit(spec, done), Err(AppError::InvalidRequest));
    let mut spec = JobSpec::new(JobKind::Metadata);
    spec.dependencies.push(JobId(u64::MAX));
    assert_eq!(m.submit(spec, done), Err(AppError::InvalidRequest));
}

#[test]
fn running_pause_yield_cancel_and_dependency_propagation() {
    let m = manager(1, 8);
    let (started, ready) = mpsc::channel();
    let (release, gate) = mpsc::channel();
    let mut spec = JobSpec::new(JobKind::Thumbnail);
    spec.pause_supported = true;
    let mut first = true;
    let id = m
        .submit(spec, move |c: &JobContext| {
            if first {
                first = false;
                started.send(()).unwrap();
                gate.recv_timeout(Duration::from_secs(3)).unwrap();
                assert!(c.pause_requested());
                Ok(Step::Yield)
            } else {
                Ok(Step::Complete)
            }
        })
        .unwrap();
    ready.recv_timeout(Duration::from_secs(3)).unwrap();
    m.pause(id).unwrap();
    assert_eq!(m.snapshot(id).unwrap().state, JobState::PauseRequested);
    release.send(()).unwrap();
    wait(&m, id, JobState::Paused);
    let mut dependent = JobSpec::new(JobKind::Metadata);
    dependent.dependencies = vec![id];
    let child = m.submit(dependent, done).unwrap();
    assert_eq!(m.forget(id), Err(AppError::InvalidRequest));
    m.cancel(id).unwrap();
    wait(&m, child, JobState::Failed);
}
#[test]
fn retry_exhaustion_and_memory_backpressure() {
    let m = JobManager::new(Limits {
        workers: 2,
        memory_bytes: 1,
        ..Limits::default()
    })
    .unwrap();
    let (started, ready) = mpsc::channel();
    let (release, gate) = mpsc::channel();
    let mut spec = JobSpec::new(JobKind::Hash);
    spec.memory_bytes = 1;
    let first = m
        .submit(spec, move |_: &JobContext| {
            started.send(()).unwrap();
            gate.recv_timeout(Duration::from_secs(3)).unwrap();
            Ok(Step::Complete)
        })
        .unwrap();
    ready.recv_timeout(Duration::from_secs(3)).unwrap();
    let mut spec = JobSpec::new(JobKind::Metadata);
    spec.resources = vec![ResourceClass::Network];
    spec.memory_bytes = 1;
    spec.retry_safe = true;
    spec.retry.max_retries = 1;
    spec.retry.initial_delay = Duration::ZERO;
    let id = m
        .submit(spec, |_: &JobContext| Err(JobError::Transient))
        .unwrap();
    assert_eq!(m.snapshot(id).unwrap().state, JobState::Queued);
    release.send(()).unwrap();
    wait(&m, first, JobState::Succeeded);
    assert_eq!(wait(&m, id, JobState::Failed).attempt, 2);
}
#[test]
fn shutdown_cancels_queued_work_without_execution() {
    let m = manager(1, 8);
    let (first, release) = block(&m);
    let queued = m
        .submit(JobSpec::new(JobKind::Delete), |_: &JobContext| {
            panic!("queued task ran after shutdown")
        })
        .unwrap();
    m.request_shutdown();
    assert_eq!(m.snapshot(queued).unwrap().state, JobState::Cancelled);
    release.send(()).unwrap();
    m.shutdown();
    assert_eq!(m.snapshot(first).unwrap().state, JobState::Cancelled);
}
#[test]
fn all_job_types_accept_work_and_report_progress() {
    let m = manager(4, 32);
    for kind in [
        JobKind::DirectoryScan,
        JobKind::Thumbnail,
        JobKind::Metadata,
        JobKind::Copy,
        JobKind::Move,
        JobKind::Delete,
        JobKind::Hash,
        JobKind::SearchIndex,
        JobKind::DiskUsage,
        JobKind::DuplicateDetection,
        JobKind::ArchiveExtraction,
    ] {
        let id = m
            .submit(JobSpec::new(kind), |c: &JobContext| {
                c.report(Progress {
                    completed: 1,
                    total: Some(1),
                })
                .unwrap();
                assert_eq!(
                    c.report(Progress {
                        completed: 0,
                        total: Some(1)
                    }),
                    Err(AppError::InvalidRequest)
                );
                Ok(Step::Complete)
            })
            .unwrap();
        assert_eq!(wait(&m, id, JobState::Succeeded).progress.completed, 1);
    }
}

#[test]
fn atomic_task_view_and_removal_events() {
    let m = manager(1, 4);
    let id = m.submit(JobSpec::new(JobKind::Metadata), done).unwrap();
    wait(&m, id, JobState::Succeeded);
    let (page, jobs) = m.task_manager_view(0);
    assert!(page.resync_required);
    assert!(page.events.is_empty());
    assert_eq!(jobs.len(), 1);
    m.forget(id).unwrap();
    let (next, jobs) = m.task_manager_view(page.latest);
    assert!(!next.resync_required);
    assert!(jobs.is_empty());
    assert_eq!(next.events.len(), 1);
    assert!(next.events[0].removed);
}

#[test]
fn task_labels_are_bounded_display_names_without_paths_or_debug_output() {
    use crate::platform::NativePath::{Unix, Windows};
    let unix = JobLabel::from_path(&Unix(b"/private/hidden/notes.txt".to_vec())).unwrap();
    assert_eq!(unix.as_str(), "notes.txt");
    assert!(!format!("{unix:?}").contains("notes"));
    let windows = Windows(r"C:\private\Work\Résumé\".encode_utf16().collect());
    assert_eq!(JobLabel::from_path(&windows).unwrap().as_str(), "Résumé");
    for path in [
        Unix(b"/".to_vec()),
        Unix(b"/a/..".to_vec()),
        Unix(vec![0xff]),
        Unix("/private/a\u{202e}z".as_bytes().to_vec()),
        Unix(b"/a/test\n".to_vec()),
        Unix(vec![b'a'; 97]),
        Windows(vec![0xd800]),
        Windows(r"C:\".encode_utf16().collect()),
    ] {
        assert!(JobLabel::from_path(&path).is_none());
    }
}

#[test]
fn task_manager_keeps_details_through_pause_resume_and_removal() {
    use crate::platform::NativePath::Unix;
    let m = manager(1, 4);
    let (_, release) = block(&m);
    let mut spec = JobSpec::new(JobKind::Copy);
    spec.pause_supported = true;
    spec.destination = JobLabel::from_path(&Unix(b"/private/output".to_vec()));
    let id = m
        .submit(spec, |ctx: &JobContext| {
            ctx.describe_source(&Unix(b"/private/input".to_vec()));
            ctx.report(Progress {
                completed: u64::MAX,
                total: Some(u64::MAX),
            })
            .unwrap();
            Ok(Step::Complete)
        })
        .unwrap();
    m.pause(id).unwrap();
    let (page, rows) = m.task_manager_view(0);
    let row = rows.iter().find(|r| r.id == id).unwrap();
    assert_eq!(row.state, JobState::Paused);
    assert_eq!(row.destination.as_ref().unwrap().as_str(), "output");
    m.resume(id).unwrap();
    release.send(()).unwrap();
    let row = wait(&m, id, JobState::Succeeded);
    assert_eq!(row.source.unwrap().as_str(), "input");
    assert_eq!(row.progress.completed, u64::MAX);
    m.forget(id).unwrap();
    let (changes, _) = m.task_manager_view(page.latest);
    assert!(!changes.resync_required);
    let removed = changes.events.last().unwrap();
    assert!(removed.removed && removed.job.id == id);
    assert_eq!(removed.job.destination.as_ref().unwrap().as_str(), "output");
    m.shutdown();
}

mod scheduling;
