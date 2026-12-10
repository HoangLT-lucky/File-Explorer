use criterion::{Criterion, criterion_group, criterion_main};
use explorer_application::scheduler::{AdmissionQueue, CancellationToken, Priority};
use explorer_domain::ResourceLimits;
use std::hint::black_box;
fn admission(c: &mut Criterion) {
    let limits = ResourceLimits::new(1024, 4).expect("valid benchmark limits");
    c.bench_function("admit_and_dispatch", |b| {
        let mut queue = AdmissionQueue::new(limits);
        b.iter(|| {
            queue
                .submit(
                    black_box(42_u64),
                    Priority::Foreground,
                    CancellationToken::default(),
                )
                .expect("space available");
            black_box(queue.next_ready());
        });
    });
}
criterion_group!(benches, admission);
criterion_main!(benches);
