use super::*;

const TIMEOUT: Duration = Duration::from_secs(3);

fn hold(m: &JobManager, volume: Option<u64>) -> (JobId, mpsc::Sender<()>) {
    let (tx, ready) = mpsc::channel();
    let (release, gate) = mpsc::channel();
    let id = m
        .submit(JobSpec::new(JobKind::Thumbnail), move |ctx: &JobContext| {
            assert!(ctx.try_volume(volume)?);
            tx.send(()).unwrap();
            gate.recv_timeout(TIMEOUT).unwrap();
            Ok(Step::Complete)
        })
        .unwrap();
    ready.recv_timeout(TIMEOUT).unwrap();
    (id, release)
}

#[test]
fn volume_contention_releases_global_slots_and_never_steals_the_owner_permit() {
    for volume in [Some(0), Some(u64::MAX), None] {
        let m = manager(2, 8);
        let (first, release) = hold(&m, volume);
        let (tx, rx) = mpsc::channel();
        let mut runs = 0;
        let second = m
            .submit(JobSpec::new(JobKind::Preview), move |ctx: &JobContext| {
                runs += 1;
                let acquired = ctx.try_volume(volume)?;
                tx.send((runs, acquired)).unwrap();
                Ok(if acquired {
                    Step::Complete
                } else {
                    Step::Yield
                })
            })
            .unwrap();
        assert_eq!(rx.recv_timeout(TIMEOUT).unwrap(), (1, false));
        wait(&m, second, JobState::Queued);
        let other = m
            .submit(JobSpec::new(JobKind::DirectoryScan), |ctx: &JobContext| {
                assert!(ctx.try_volume(Some(42))?);
                Ok(Step::Complete)
            })
            .unwrap();
        wait(&m, other, JobState::Succeeded);
        assert!(rx.try_recv().is_err());
        assert_eq!(m.snapshot(second).unwrap().state, JobState::Queued);
        release.send(()).unwrap();
        wait(&m, first, JobState::Succeeded);
        wait(&m, second, JobState::Succeeded);
        assert_eq!(rx.recv_timeout(TIMEOUT).unwrap(), (2, true));
        assert!(m.shared.state.lock().unwrap().volumes.is_empty());
    }
}

#[test]
fn cancelling_running_work_holds_its_permit_until_return_and_freezes_progress() {
    let m = manager(2, 8);
    let (started, ready) = mpsc::channel();
    let (release, gate) = mpsc::channel();
    let (verify, checked) = mpsc::channel();
    let id = m
        .submit(JobSpec::new(JobKind::DiskUsage), move |ctx: &JobContext| {
            assert!(ctx.try_volume(Some(1))?);
            started.send(()).unwrap();
            gate.recv_timeout(TIMEOUT).unwrap();
            verify
                .send((
                    ctx.checkpoint(),
                    ctx.report(Progress {
                        completed: 1,
                        total: None,
                    }),
                ))
                .unwrap();
            Ok(Step::Complete)
        })
        .unwrap();
    ready.recv_timeout(TIMEOUT).unwrap();
    let cursor = m.events_since(0).latest;
    m.cancel(id).unwrap();
    m.cancel(id).unwrap();
    assert_eq!(m.events_since(cursor).events.len(), 1);
    assert_eq!(m.snapshot(id).unwrap().state, JobState::Cancelling);
    let (tx, rx) = mpsc::channel();
    let waiting = m
        .submit(JobSpec::new(JobKind::Metadata), move |ctx: &JobContext| {
            let available = ctx.try_volume(Some(1))?;
            tx.send(available).unwrap();
            Ok(if available {
                Step::Complete
            } else {
                Step::Yield
            })
        })
        .unwrap();
    assert!(!rx.recv_timeout(TIMEOUT).unwrap());
    wait(&m, waiting, JobState::Queued);
    m.cancel(waiting).unwrap();
    release.send(()).unwrap();
    assert_eq!(
        checked.recv_timeout(TIMEOUT).unwrap(),
        (Err(JobError::Cancelled), Err(AppError::Cancelled))
    );
    assert_eq!(
        wait(&m, id, JobState::Cancelled).progress,
        Progress::default()
    );
    wait(&m, waiting, JobState::Cancelled);
    assert!(rx.try_recv().is_err());
    let (next, release) = hold(&m, Some(1));
    release.send(()).unwrap();
    wait(&m, next, JobState::Succeeded);
}

#[test]
fn resume_preserves_retry_deadline_and_waiting_prerequisites() {
    let m = manager(2, 8);
    let mut spec = JobSpec::new(JobKind::Preview);
    spec.retry_safe = true;
    spec.retry.max_retries = 1;
    spec.retry.initial_delay = Duration::from_secs(30);
    spec.pause_supported = true;
    let retry = m
        .submit(spec, |ctx: &JobContext| {
            assert!(ctx.try_volume(Some(7))?);
            Err(JobError::Transient)
        })
        .unwrap();
    wait(&m, retry, JobState::RetryWaiting);
    let mut dependent = JobSpec::new(JobKind::Metadata);
    dependent.pause_supported = true;
    dependent.dependencies.push(retry);
    let child = m.submit(dependent, done).unwrap();
    for (id, expected) in [(child, JobState::Waiting), (retry, JobState::RetryWaiting)] {
        m.pause(id).unwrap();
        let cursor = m.events_since(0).latest;
        m.pause(id).unwrap();
        m.resume(id).unwrap();
        m.resume(id).unwrap();
        assert_eq!(m.snapshot(id).unwrap().state, expected);
        assert_eq!(m.events_since(cursor).events.len(), 1);
    }
    let (other, release) = hold(&m, Some(7));
    release.send(()).unwrap();
    wait(&m, other, JobState::Succeeded);
    m.cancel(retry).unwrap();
    assert_eq!(
        wait(&m, child, JobState::Failed).error,
        Some(JobError::DependencyFailed)
    );
}

#[test]
fn volume_identity_is_stable_and_panic_releases_the_permit() {
    let m = manager(1, 8);
    let id = m
        .submit(JobSpec::new(JobKind::DiskUsage), |ctx: &JobContext| {
            assert!(ctx.try_volume(Some(1))?);
            assert!(ctx.try_volume(Some(1))?);
            ctx.try_volume(Some(2))?;
            Ok(Step::Complete)
        })
        .unwrap();
    assert_eq!(
        wait(&m, id, JobState::Failed).error,
        Some(JobError::Permanent)
    );
    let id = m
        .submit(JobSpec::new(JobKind::Hash), |ctx: &JobContext| {
            assert!(ctx.try_volume(Some(1))?);
            panic!("injected failure after acquisition")
        })
        .unwrap();
    assert_eq!(
        wait(&m, id, JobState::Failed).error,
        Some(JobError::WorkerPanicked)
    );
    let (next, release) = hold(&m, Some(1));
    release.send(()).unwrap();
    wait(&m, next, JobState::Succeeded);
}

#[test]
fn terminal_history_rotates_only_unreferenced_disposable_records() {
    let m = JobManager::new(Limits {
        workers: 1,
        capacity: 4,
        retained_jobs: 4,
        ..Default::default()
    })
    .unwrap();
    let mut spec = JobSpec::new(JobKind::Thumbnail);
    spec.discardable = true;
    let mut ids = vec![];
    for _ in 0..3 {
        let id = m.submit(spec.clone(), done).unwrap();
        wait(&m, id, JobState::Succeeded);
        ids.push(id);
    }
    let (active, release) = block(&m);
    let cursor = m.events_since(0).latest;
    let mut child = JobSpec::new(JobKind::Metadata);
    child.dependencies.push(ids[0]);
    let dependent = m.submit(child, done).unwrap();
    let changes = m.events_since(cursor);
    assert!(changes.events[0].removed);
    assert_eq!(changes.events[0].job.id, ids[1]);
    assert_eq!(changes.events[1].job.id, dependent);
    let last = m.submit(spec.clone(), done).unwrap();
    assert!(m.snapshot(ids[2]).is_none());
    assert_eq!(m.submit(spec, done), Err(AppError::Busy));
    assert!(m.snapshot(ids[0]).is_some());
    release.send(()).unwrap();
    for id in [active, dependent, last] {
        wait(&m, id, JobState::Succeeded);
    }
    assert_eq!(m.snapshots().len(), 4);
}

#[test]
fn repeated_shutdown_signals_active_cancellation_only_once() {
    let m = manager(2, 8);
    let (id, release) = hold(&m, None);
    let cursor = m.events_since(0).latest;
    m.request_shutdown();
    m.request_shutdown();
    assert_eq!(m.snapshot(id).unwrap().state, JobState::Cancelling);
    release.send(()).unwrap();
    m.shutdown();
    let states: Vec<_> = m
        .events_since(cursor)
        .events
        .into_iter()
        .map(|event| event.job.state)
        .collect();
    assert_eq!(states, [JobState::Cancelling, JobState::Cancelled]);
    assert!(m.shared.state.lock().unwrap().volumes.is_empty());
}
