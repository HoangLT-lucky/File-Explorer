//! Use only generated fixtures and inherited read-only file handles.
use explorer_contracts::ImageInfo;
use explorer_platform::preview::worker;
use std::{
    fs::{self, File},
    process::{Command, Stdio},
};

fn worker_output(path: &std::path::Path, args: &str) -> Option<Vec<u8>> {
    #[cfg(target_os = "macos")]
    let (_dir, helper) = explorer_platform::thumbnail::media_helper().unwrap();
    #[cfg(target_os = "macos")]
    let mut cmd = Command::new(helper);
    #[cfg(windows)]
    let mut cmd = {
        let mut c = Command::new(env!("CARGO_BIN_EXE_explorer-desktop"));
        c.arg("--thumbnail-worker");
        c
    };
    let result = cmd
        .args(["1536", "8", args])
        .env_clear()
        .stdin(Stdio::from(File::open(path).unwrap()))
        .output()
        .unwrap();
    result.status.success().then_some(result.stdout)
}

fn overview(bytes: &[u8]) -> ImageInfo {
    let end = bytes.iter().position(|b| *b == b'\n').unwrap();
    assert!(end < 65536 && worker::valid_png(&bytes[end + 1..], 1536));
    let info: ImageInfo = serde_json::from_slice(&bytes[..end]).unwrap();
    assert_eq!(info.histogram.len(), 4);
    for channel in &info.histogram {
        assert_eq!(channel.len(), 256);
        assert!(channel.iter().sum::<u32>() > 0);
    }
    info
}

#[test]
fn viewer_reports_dimensions_and_histogram_and_clips_edges_without_writes() {
    let scratch = tempfile::tempdir().unwrap();
    let path = scratch.path().join("checker.bmp");
    let (w, h) = (1300u32, 32u32);
    let mut bmp = vec![];
    bmp.extend(b"BM");
    bmp.extend((54 + w * h * 3).to_le_bytes());
    bmp.extend([0; 4]);
    bmp.extend(54u32.to_le_bytes());
    bmp.extend(40u32.to_le_bytes());
    bmp.extend(w.to_le_bytes());
    bmp.extend(h.to_le_bytes());
    bmp.extend(1u16.to_le_bytes());
    bmp.extend(24u16.to_le_bytes());
    bmp.resize(54, 0);
    for _ in 0..w * h {
        bmp.extend([0, 0, 255]);
    }
    fs::write(&path, &bmp).unwrap();
    let info = overview(&worker_output(&path, "0-0-0-0").unwrap());
    assert_eq!((info.width, info.height), (w, h));
    assert_eq!(info.histogram[0][255], w * h);
    assert_eq!(info.histogram[3][54], w * h);
    let tile = worker_output(&path, "0-1-0-1").unwrap();
    assert!(worker::valid_png(&tile, 1024));
    assert_eq!(tile[16..20], 276u32.to_be_bytes());
    for invalid in ["0-2-0-1", "0-0-0-3", "0-9999-0-1"] {
        assert!(worker_output(&path, invalid).is_none());
    }
    assert_eq!(fs::read(&path).unwrap(), bmp);
    fs::write(&path, b"BM truncated").unwrap();
    assert!(worker_output(&path, "0-0-0-0").is_none());
}

#[cfg(target_os = "macos")]
#[test]
#[ignore = "manual high-resolution benchmark"]
fn viewer_benchmark() {
    use std::time::Instant;
    let scratch = tempfile::tempdir().unwrap();
    let fixture = scratch.path().join("generate");
    assert!(
        Command::new("clang")
            .args([
                "-O2",
                "-fobjc-arc",
                "../../../scripts/viewer-fixture.m",
                "-framework",
                "Foundation",
                "-framework",
                "ImageIO",
                "-framework",
                "CoreGraphics",
                "-o"
            ])
            .arg(&fixture)
            .status()
            .unwrap()
            .success()
    );
    let mut inputs = Vec::new();
    for (name, w, h, ext) in [
        ("24MP", 6000, 4000, "jpg"),
        ("60MP", 10000, 6000, "jpg"),
        ("100MP", 10000, 10000, "jpg"),
        ("pano", 40000, 2000, "jpg"),
        ("TIFF", 10000, 10000, "tif"),
    ] {
        let path = scratch.path().join(name);
        assert!(
            Command::new(&fixture)
                .args([&w.to_string(), &h.to_string(), ext])
                .arg(&path)
                .status()
                .unwrap()
                .success()
        );
        inputs.push((name, w, h, path));
    }
    // An unsupported ICC payload must not prevent a usable sRGB fallback.
    let mut bad_profile = fs::read(&inputs[0].3).unwrap();
    let mut segment = b"\xff\xe2\x00\x90ICC_PROFILE\x00\x01\x01".to_vec();
    segment.resize(146, 0);
    bad_profile.splice(2..2, segment);
    let malformed = scratch.path().join("bad-icc.jpg");
    fs::write(&malformed, bad_profile).unwrap();
    let info = overview(&worker_output(&malformed, "0-0-0-0").unwrap());
    assert!(!info.profile.is_empty());
    let mut raw = vec![0; 92];
    raw[..16].copy_from_slice(b"FUJIFILMCCD-RAW ");
    let jpeg = fs::read(&inputs[0].3).unwrap();
    raw[84..88].copy_from_slice(&92u32.to_be_bytes());
    raw[88..92].copy_from_slice(&(jpeg.len() as u32).to_be_bytes());
    raw.extend(jpeg);
    let path = scratch.path().join("RAF");
    fs::write(&path, raw).unwrap();
    inputs.push(("RAF", 6000, 4000, path));
    let decoder = worker::ImageWorker::default();
    let mut times = std::collections::BTreeMap::new();
    for _ in 0..5 {
        for (name, w, h, path) in &inputs {
            for zoom in [false, true] {
                let raw = u8::from(*name == "RAF");
                let args = if zoom {
                    format!("{raw}-{}-{}-1", w / 2048, h / 2048)
                } else {
                    format!("{raw}-0-0-0")
                };
                let file = File::open(path).unwrap();
                let start = Instant::now();
                let bytes = decoder
                    .render(file, &args, || false)
                    .unwrap_or_else(|| panic!("{name} {args}"));
                times
                    .entry((name, zoom))
                    .or_insert_with(Vec::new)
                    .push(start.elapsed().as_micros());
                if zoom {
                    assert!(worker::valid_png(&bytes, 1024));
                } else {
                    let info = overview(&bytes);
                    assert_eq!((info.width, info.height), (*w, *h));
                    assert_eq!(info.raw, raw == 1);
                    for group in ["EXIF", "IPTC", "XMP"] {
                        assert!(
                            info.fields.iter().any(|(g, _, _)| g == group),
                            "{name} {group} {:?}",
                            info.fields
                        );
                    }
                }
            }
        }
    }
    for ((name, zoom), mut sample) in times {
        sample.sort();
        println!(
            "{name} tile={zoom} median_us={} max_us={}",
            sample[2], sample[4]
        );
    }
    println!(
        "broker_peak_bytes={}",
        explorer_platform::thumbnail::process_usage()
            .unwrap()
            .parent_peak_rss
    );
}

#[cfg(target_os = "macos")]
#[test]
fn raw_containers_extract_only_bounded_embedded_jpegs() {
    let scratch = tempfile::tempdir().unwrap();
    let fixture = scratch.path().join("generate");
    assert!(
        Command::new("clang")
            .args([
                "-fobjc-arc",
                "../../../scripts/viewer-fixture.m",
                "-framework",
                "Foundation",
                "-framework",
                "ImageIO",
                "-framework",
                "CoreGraphics",
                "-o"
            ])
            .arg(&fixture)
            .status()
            .unwrap()
            .success()
    );
    let path = scratch.path().join("synthetic");
    assert!(
        Command::new(&fixture)
            .args(["320", "200", "jpg"])
            .arg(&path)
            .status()
            .unwrap()
            .success()
    );
    let properties = worker_output(&path, "3-0-0-0").unwrap();
    let info: ImageInfo = serde_json::from_slice(&properties).unwrap();
    assert!(info.histogram.is_empty());
    for key in [
        "FNumber",
        "Model",
        "LensModel",
        "FocalLength",
        "ExposureTime",
        "ISOSpeedRatings",
        "DateTimeOriginal",
        "GPSLatitude",
        "GPSLongitude",
    ] {
        assert!(info.fields.iter().any(|(_, k, _)| k == key), "{key}");
    }
    let jpeg = fs::read(&path).unwrap();
    let mut raf = vec![0; 92];
    raf[..16].copy_from_slice(b"FUJIFILMCCD-RAW ");
    raf[84..88].copy_from_slice(&92u32.to_be_bytes());
    raf[88..92].copy_from_slice(&(jpeg.len() as u32).to_be_bytes());
    let cr3 = b"\0\0\0\x10ftypcrx \0\0\0\0".to_vec();
    let mut tiff = b"II*\0\x08\0\0\0\x02\0".to_vec();
    for (tag, value) in [(513u16, 38u32), (514, jpeg.len() as u32)] {
        tiff.extend(tag.to_le_bytes());
        tiff.extend([4, 0, 1, 0, 0, 0]);
        tiff.extend(value.to_le_bytes());
    }
    tiff.extend([0; 4]);
    // DNG reduced image as a single YCbCr JPEG strip.
    let mut strip = b"II*\0\x08\0\0\0\x03\0".to_vec();
    for (tag, value) in [(262u16, 6u32), (273, 50), (279, jpeg.len() as u32)] {
        strip.extend(tag.to_le_bytes());
        strip.extend([4, 0, 1, 0, 0, 0]);
        strip.extend(value.to_le_bytes());
    }
    strip.extend([0; 4]);
    for mut bytes in [raf, cr3, tiff, strip] {
        fs::write(&path, &bytes).unwrap();
        assert!(worker_output(&path, "1-0-0-0").is_none());
        bytes.extend(&jpeg);
        fs::write(&path, &bytes).unwrap();
        let info = overview(&worker_output(&path, "1-0-0-0").unwrap());
        assert_eq!((info.width, info.height, info.raw), (320, 200, true));
        let fallback: ImageInfo =
            serde_json::from_slice(&worker_output(&path, "4-0-0-0").unwrap()).unwrap();
        assert!(fallback.fields.iter().any(|(_, key, _)| key == "LensModel"));
        assert_eq!(fs::read(&path).unwrap(), bytes);
    }
}
