//! Exercise page selection through the actual child process on both desktop targets.
use std::{
    fs::{self, File},
    process::{Command, Stdio},
};

fn pdf() -> String {
    use std::fmt::Write;
    let mut data = String::from("%PDF-1.4\n");
    let objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 100] /Resources << >> >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 200] /Resources << >> >>",
    ];
    let mut xref = String::from("xref\n0 5\n0000000000 65535 f \n");
    for (i, entry) in objects.iter().enumerate() {
        writeln!(xref, "{:010} 00000 n ", data.len()).unwrap();
        writeln!(data, "{} 0 obj\n{entry}\nendobj", i + 1).unwrap();
    }
    format!(
        "{data}{xref}trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n{}\n%%EOF\n",
        data.len()
    )
}

#[test]
fn pdf_worker_navigates_two_pages_and_rejects_missing_page() {
    let scratch = tempfile::tempdir().unwrap();
    let path = scratch.path().join("test.pdf");
    fs::write(&path, pdf()).unwrap();
    #[cfg(target_os = "macos")]
    let (_dir, helper) = explorer_platform::thumbnail::media_helper().unwrap();
    for number in 1..=3 {
        #[cfg(target_os = "macos")]
        let mut cmd = Command::new(&helper);
        #[cfg(windows)]
        let mut cmd = {
            let mut c = Command::new(env!("CARGO_BIN_EXE_explorer-desktop"));
            c.arg("--thumbnail-worker");
            c
        };
        let output = cmd
            .args(["1536", "6", &number.to_string()])
            .stdin(Stdio::from(File::open(&path).unwrap()))
            .env_clear()
            .output()
            .unwrap();
        if number == 3 {
            assert!(!output.status.success());
            continue;
        }
        assert!(output.status.success(), "{:?}", output.status);
        assert_eq!(output.stdout[..4], 2u32.to_be_bytes());
        let png = &output.stdout[4..];
        assert!(explorer_platform::preview::worker::valid_png(png, 1536));
        let w = u32::from_be_bytes(png[16..20].try_into().unwrap());
        let h = u32::from_be_bytes(png[20..24].try_into().unwrap());
        assert_eq!(w > h, number == 1);
    }
}

#[cfg(target_os = "macos")]
#[test]
fn seven_zip_lists_names_without_extracting() {
    use explorer_application::preview::{Content, Input};
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("example.7z");
    fs::write(dir.path().join("example.txt"), "hello").unwrap();
    let status = Command::new("/usr/bin/tar")
        .current_dir(dir.path())
        .args(["--format=7zip", "-cf", "example.7z", "example.txt"])
        .status()
        .unwrap();
    assert!(status.success());
    let mut file = File::open(path).unwrap();
    let preview = explorer_platform::preview::detect("7z")
        .unwrap()
        .generate(&mut Input {
            file: &mut file,
            page: 1,
            extension: "7z",
            cancelled: &|| false,
        });
    assert!(
        matches!(&preview,Ok(Content::Text(value)) if value.contains("example.txt")),
        "{preview:?}"
    );
}

#[cfg(target_os = "macos")]
#[test]
#[ignore = "manual isolated preview benchmark"]
fn preview_benchmark() {
    use explorer_application::preview::{Content, Input};
    use explorer_platform::{preview::detect, thumbnail::process_usage};
    use std::{hint::black_box, time::Instant};
    let dir = tempfile::tempdir().unwrap();
    for (extension, bytes, count) in [
        ("txt", "a".repeat(256 * 1024), 200),
        ("csv", "one,\"two,three\",four,1234\r\n".repeat(1024), 200),
        ("pdf", pdf(), 20),
    ] {
        let path = dir.path().join(extension);
        fs::write(&path, &bytes).unwrap();
        let p = detect(extension).unwrap();
        let mut times = Vec::new();
        for i in 0..count {
            let mut file = File::open(&path).unwrap();
            let start = Instant::now();
            let result = p
                .generate(&mut Input {
                    extension,
                    file: &mut file,
                    page: if extension == "pdf" { i % 2 + 1 } else { 1 },
                    cancelled: &|| false,
                })
                .unwrap();
            times.push(start.elapsed().as_micros());
            if let Content::Bitmap { pages, png } = &result {
                assert_eq!(*pages, 2);
                assert!(png.len() <= 12 * 1024 * 1024);
            }
            black_box(result);
        }
        times.sort_unstable();
        let usage = process_usage().unwrap();
        println!(
            "{extension} bytes={} count={count} p50_us={} p95_us={} peak_bytes={} child_peak_bytes={}",
            bytes.len(),
            times[times.len() / 2 - 1],
            times[times.len() * 95 / 100 - 1],
            usage.parent_peak_rss,
            usage.child_peak_rss
        );
    }
}
