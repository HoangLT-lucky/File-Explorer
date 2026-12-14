//! Real, disposable native trees. Only the scan is timed.
use explorer_application::{
    disk_usage::UsageScan,
    jobs::{JobKind, JobManager, JobSpec, JobState},
};
use std::{
    fs::{self, File},
    sync::Arc,
    time::{Duration, Instant},
};

fn main() {
    let scratch = std::env::current_dir().unwrap().join("target");
    fs::create_dir_all(&scratch).unwrap();
    let temp = tempfile::tempdir_in(scratch).unwrap();
    let manager = JobManager::new(Default::default()).unwrap();
    let mut generated = 0;
    let sizes: &[usize] = if std::env::args().any(|a| a == "--quick") {
        &[100_000]
    } else {
        &[100_000, 1_000_000, 1_250_000]
    };
    for &count in sizes {
        let folders = count / 250;
        for batch in generated..folders {
            let path = temp.path().join(batch.to_string());
            fs::create_dir(&path).unwrap();
            for i in 0..249 {
                File::create_new(path.join(format!("{i}.txt"))).unwrap();
            }
            fs::write(path.join("image.jpg"), [0u8; 4096]).unwrap();
        }
        generated = folders;
        let scan = UsageScan::with_options(
            Arc::new(explorer_platform::NativePlatform::default()),
            explorer_platform::from_path(temp.path()),
            Default::default(),
        );
        let result = scan.result.clone();
        let mut spec = JobSpec::new(JobKind::DiskUsage);
        spec.memory_bytes = 160 * 1024 * 1024;
        let start = Instant::now();
        let id = manager.submit(spec, scan).unwrap();
        while !manager.snapshot(id).unwrap().state.terminal() {
            assert!(start.elapsed() < Duration::from_secs(900));
            std::thread::sleep(Duration::from_millis(2));
        }
        let ms = start.elapsed().as_secs_f64() * 1000.;
        assert_eq!(manager.snapshot(id).unwrap().state, JobState::Succeeded);
        let r = result.lock().unwrap();
        assert!(r.finished && !r.partial);
        assert_eq!(r.files, count as u64);
        assert_eq!(r.nodes.len(), folders + 1);
        assert_eq!(r.nodes[0].bytes, folders as u64 * 4096);
        assert_eq!(r.catalog.len(), 50_000);
        assert_eq!(
            r.catalog
                .iter()
                .filter(|f| f.metadata.logical_size == Some(4096))
                .count(),
            folders
        );
        #[cfg(target_os = "macos")]
        let peak = explorer_platform::thumbnail::process_usage()
            .unwrap()
            .parent_peak_rss
            .to_string();
        #[cfg(not(target_os = "macos"))]
        let peak = "null";
        println!(
            "{{\"files\":{count},\"directories\":{folders},\"logical\":{},\"elapsed_ms\":{ms:.2},\"files_per_second\":{:.0},\"peak_rss_bytes\":{peak},\"catalog_bytes\":{}}}",
            r.nodes[0].bytes,
            count as f64 * 1000. / ms,
            r.catalog_bytes
        );
    }
    manager.shutdown();
}
