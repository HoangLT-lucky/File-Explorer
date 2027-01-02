use criterion::{Criterion, criterion_group, criterion_main};
use explorer_application::jobs::*;
use std::time::Duration;
fn jobs(c: &mut Criterion) {
    let manager = JobManager::new(Limits::default()).unwrap();
    c.bench_function("job_submit_execute_observe_forget", |b| {
        b.iter(|| {
            let id = manager
                .submit(JobSpec::new(JobKind::Metadata), |_: &JobContext| {
                    Ok(Step::Complete)
                })
                .unwrap();
            while !manager.snapshot(id).unwrap().state.terminal() {
                std::thread::yield_now();
            }
            manager.forget(id).unwrap();
        })
    });
    // Exercise full-history admission with the default limits and no actual decoding.
    let submit = || {
        let mut spec = JobSpec::new(JobKind::Thumbnail);
        spec.discardable = true;
        let id = manager
            .submit(spec, |ctx: &JobContext| {
                assert!(ctx.try_volume(Some(1))?);
                Ok(Step::Complete)
            })
            .unwrap();
        while !manager.snapshot(id).unwrap().state.terminal() {
            std::thread::yield_now();
        }
    };
    for _ in 0..Limits::default().retained_jobs {
        submit();
    }
    c.bench_function("job_volume_full_history", |b| b.iter(submit));
    assert_eq!(manager.snapshots().len(), Limits::default().retained_jobs);
    c.bench_function("job_shutdown_check_full_history", |b| {
        b.iter(|| assert!(!manager.has_outstanding()))
    });
    manager.shutdown();
}
criterion_group! { name = benches; config = Criterion::default().sample_size(20).warm_up_time(Duration::from_secs(1)).measurement_time(Duration::from_secs(2)); targets = jobs }
criterion_main!(benches);
