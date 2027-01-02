use criterion::{Criterion, criterion_group, criterion_main};
use explorer_application::scheduler::{AdmissionQueue, CancellationToken, Priority};
use explorer_domain::ResourceLimits;
use std::hint::black_box;
fn admission(c: &mut Criterion) {
    c.bench_function("creative_profile_2048_labels", |b| {
        use explorer_application::system_inventory::{CreativeProfile, MAX_PROCESSES};
        let labels = [
            "Adobe Lightroom Classic",
            "Adobe Photoshop 2026",
            "Finder",
            "Helper",
        ];
        b.iter(|| {
            for i in 0..MAX_PROCESSES {
                black_box(CreativeProfile::from_name(black_box(
                    labels[i % labels.len()],
                )));
            }
        });
    });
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
