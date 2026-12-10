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
    manager.shutdown();
}
criterion_group! { name = benches; config = Criterion::default().sample_size(20).warm_up_time(Duration::from_secs(1)).measurement_time(Duration::from_secs(2)); targets = jobs }
criterion_main!(benches);
