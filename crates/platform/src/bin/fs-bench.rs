//! Reproducible engine benchmark. Fixtures are exclusively created, then removed by their owner.
#[path = "../../tests/support/mod.rs"]
mod fixtures;
use explorer_application::filesystem::*;
use explorer_platform::{NativePlatform, from_path};
use std::{
    io::Write,
    path::Path,
    sync::Arc,
    time::{Duration, Instant},
};
fn rss() -> Option<u64> {
    #[cfg(target_os = "macos")]
    {
        let mut usage = std::mem::MaybeUninit::<libc::rusage>::uninit();
        // SAFETY: successful getrusage initializes this exact output structure; Darwin reports bytes.
        unsafe {
            if libc::getrusage(libc::RUSAGE_SELF, usage.as_mut_ptr()) == 0 {
                return u64::try_from(usage.assume_init().ru_maxrss).ok();
            }
        }
    }
    None
}
fn sample(
    engine: &FilesystemEngine,
    root: &Path,
    count: usize,
    cache: &str,
    rep: usize,
    emit: bool,
) -> Result<(), Box<dyn std::error::Error>> {
    let start = Instant::now();
    let h = engine.start(from_path(root), Default::default())?;
    let mut first = None;
    let mut streamed = 0;
    loop {
        match h.recv_timeout(Duration::from_secs(120)) {
            Ok(batch) => {
                first.get_or_insert_with(|| start.elapsed());
                streamed += batch.len();
            }
            Err(std::sync::mpsc::RecvTimeoutError::Disconnected) => break,
            Err(e) => {
                h.cancel();
                return Err(e.into());
            }
        }
    }
    let total = start.elapsed();
    let summary = h.completion().ok_or("missing completion")??;
    if summary.entries != count
        || streamed != count
        || summary.error_count != 0
        || summary.truncated
    {
        return Err("incomplete benchmark snapshot".into());
    }
    let paging = Instant::now();
    let mut page = engine.first_page(h.id, 256)?;
    let mut paged = 0;
    let mut last = String::new();
    loop {
        for entry in page.entries {
            let name = display_name(&entry.name);
            assert!(name > last);
            last = name;
            paged += 1;
        }
        let Some(cursor) = page.next else {
            break;
        };
        page = engine.page(cursor, 256)?;
    }
    assert_eq!(paged, count);
    let pages = paging.elapsed();
    let memory = rss().map_or("null".into(), |v| v.to_string());
    if emit {
        println!(
            "{{\"kind\":\"sample\",\"files\":{count},\"cache\":\"{cache}\",\"rep\":{rep},\"first_batch_ms\":{:.6},\"complete_ms\":{:.6},\"all_pages_ms\":{:.6},\"reserved_bytes\":{},\"peak_rss_bytes\":{memory},\"entries\":{paged},\"errors\":0}}",
            first.unwrap_or(total).as_secs_f64() * 1000.0,
            total.as_secs_f64() * 1000.0,
            pages.as_secs_f64() * 1000.0,
            summary.reserved_bytes
        );
    }
    engine.release(h.id);
    assert_eq!(engine.stats().reserved_bytes, 0);
    Ok(())
}
struct Synthetic {
    root: FsMetadata,
    file: FsMetadata,
}
impl FilesystemProvider for Synthetic {
    fn inspect(
        &self,
        _: &explorer_application::platform::NativePath,
    ) -> explorer_application::platform::PlatformResult<FsMetadata> {
        Ok(self.root.clone())
    }
    fn read_directory(
        &self,
        _: &explorer_application::platform::NativePath,
    ) -> explorer_application::platform::PlatformResult<DirectoryStream> {
        let m = self.file.clone();
        Ok(Box::new((0..100_000).map(move |i| {
            Ok(Observation {
                name: from_path(Path::new(&format!("entry-{i:06}.txt"))),
                metadata: Ok(m.clone()),
            })
        })))
    }
}
fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<_> = std::env::args_os().collect();
    if args.get(1).is_some_and(|s| s == "--synthetic") {
        let fixture = fixtures::Fixture::new(&std::env::temp_dir())?;
        let file = fixture.root.join("one.txt");
        std::fs::write(&file, b"fixture")?;
        let p = NativePlatform::default();
        let provider = Synthetic {
            root: p.inspect(&from_path(&fixture.root))?,
            file: p.inspect(&from_path(&file))?,
        };
        let engine = FilesystemEngine::new(Arc::new(provider), Default::default())?;
        let mut baseline = None;
        for rep in 0..10 {
            sample(&engine, &fixture.root, 100000, "synthetic", rep, true)?;
            if rep == 3 {
                baseline = rss();
            }
        }
        if let (Some(start), Some(end)) = (baseline, rss())
            && end.saturating_sub(start) > 32 * 1024 * 1024
        {
            return Err("repeated synthetic scans retained excessive memory".into());
        }
        if args.iter().any(|s| s == "--pause") {
            drop(engine);
            std::thread::sleep(Duration::from_secs(15));
        }
        return Ok(());
    }
    if args.get(1).is_some_and(|s| s == "--child") {
        let root = Path::new(&args[2]);
        let count = args[3].to_str().ok_or("count encoding")?.parse()?;
        let warm: usize = args[4].to_str().ok_or("warm count")?.parse()?;
        let engine =
            FilesystemEngine::new(Arc::new(NativePlatform::default()), Default::default())?;
        sample(
            &engine,
            root,
            count,
            "process_cold_os_cache_uncontrolled",
            0,
            true,
        )?;
        if warm > 0 {
            for i in 0..5 {
                sample(&engine, root, count, "warmup", i, false)?;
            }
            let baseline = rss();
            for i in 0..warm {
                sample(&engine, root, count, "warm", i, true)?;
            }
            if let (Some(start), Some(end)) = (baseline, rss())
                && end.saturating_sub(start) > 32 * 1024 * 1024
            {
                return Err("repeated native scans retained excessive memory".into());
            }
        }
        return Ok(());
    }
    let quick = args.iter().any(|s| s == "--quick");
    let smoke = args.iter().any(|s| s == "--smoke");
    let warm = if quick || smoke { 3 } else { 30 };
    let fixture = fixtures::Fixture::new(&std::env::temp_dir())?;
    let sizes: &[usize] = if args.iter().any(|s| s == "--large") {
        &[110_000]
    } else if smoke {
        &[100, 1000]
    } else {
        &[100, 1000, 10000, 100000]
    };
    println!(
        "{{\"kind\":\"protocol\",\"os\":\"{}\",\"arch\":\"{}\",\"workers\":4,\"batch_size\":256,\"warmups\":5,\"warm_samples\":{warm},\"process_cold_samples\":3,\"os_cache_reset\":false,\"content\":\"small nonempty files; native metadata and global name sort; no recursive sizes\"}}",
        std::env::consts::OS,
        std::env::consts::ARCH
    );
    for &count in sizes {
        let root = fixture.files(count)?;
        eprintln!("Prepared {count} files; measuring process-cold and warm enumeration.");
        for process in 0..3 {
            let output = std::process::Command::new(std::env::current_exe()?)
                .arg("--child")
                .arg(&root)
                .arg(count.to_string())
                .arg(if process == 0 { warm } else { 0 }.to_string())
                .output()?;
            std::io::stdout().write_all(&output.stdout)?;
            if !output.status.success() {
                std::io::stderr().write_all(&output.stderr)?;
                return Err("benchmark subprocess failed".into());
            }
        }
    }
    let _special = fixture.special()?;
    eprintln!(
        "Special corpus created: deep, Unicode, long paths, broken/cyclic links, bundle, restricted directory. Native integration tests validate behavior."
    );
    Ok(())
}
