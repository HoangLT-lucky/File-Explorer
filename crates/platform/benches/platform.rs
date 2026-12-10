use criterion::{Criterion, criterion_group, criterion_main};
use explorer_application::platform::{FollowLinks, MetadataProvider};
use explorer_platform::{NativePlatform, from_path, paths::search_key};
use std::hint::black_box;
fn benchmarks(c: &mut Criterion) {
    let root = std::env::temp_dir().join(format!("explorer-platform-bench-{}", std::process::id()));
    std::fs::create_dir(&root).unwrap();
    let file = root.join("fixture.txt");
    std::fs::write(&file, b"benchmark").unwrap();
    let path = from_path(&file);
    let platform = NativePlatform::default();
    c.bench_function("platform/native_metadata_nofollow", |b| {
        b.iter(|| {
            platform
                .metadata(black_box(&path), FollowLinks::No)
                .unwrap()
        })
    });
    c.bench_function("platform/search_normalization", |b| {
        b.iter(|| search_key(black_box("Résumé e\u{301} 旅行 IMG_0001.RAW"), false))
    });
    std::fs::remove_dir_all(&root).unwrap();
}
criterion_group! { name = benches; config = Criterion::default().sample_size(20).measurement_time(std::time::Duration::from_secs(2)); targets = benchmarks }
criterion_main!(benches);
