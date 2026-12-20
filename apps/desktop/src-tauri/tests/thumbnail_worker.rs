//! Exercise the actual decoder subprocess using a brokered file descriptor.
use std::{
    fs::{self, File},
    process::{Command, Output, Stdio},
};

fn worker(file: File, extension: &str) -> Output {
    Command::new(env!("CARGO_BIN_EXE_explorer-desktop"))
        .args(["--thumbnail-worker", "128", "0", extension])
        .stdin(Stdio::from(file))
        .output()
        .expect("launch thumbnail worker")
}

#[test]
fn real_worker_scales_a_bmp_and_rejects_corruption() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("source.bmp");
    let (width, height) = (1024u32, 512u32);
    let pixel_bytes = width * height * 3;
    let mut bmp = Vec::new();
    bmp.extend(b"BM");
    bmp.extend((54 + pixel_bytes).to_le_bytes());
    bmp.extend([0; 4]);
    bmp.extend(54u32.to_le_bytes());
    bmp.extend(40u32.to_le_bytes());
    bmp.extend(width.to_le_bytes());
    bmp.extend(height.to_le_bytes());
    bmp.extend(1u16.to_le_bytes());
    bmp.extend(24u16.to_le_bytes());
    bmp.resize(54, 0);
    bmp.resize((54 + pixel_bytes) as usize, 150);
    fs::write(&path, bmp).unwrap();
    let output = worker(File::open(&path).unwrap(), "bmp");
    assert!(output.status.success(), "{:?}", output.status);
    assert_eq!(&output.stdout[..8], b"\x89PNG\r\n\x1a\n");
    assert_eq!(&output.stdout[16..20], &128u32.to_be_bytes());
    assert_eq!(&output.stdout[20..24], &64u32.to_be_bytes());

    fs::write(&path, b"BM deliberately truncated").unwrap();
    let output = worker(File::open(&path).unwrap(), "bmp");
    assert!(!output.status.success());
    assert!(output.stdout.is_empty());
}

#[cfg(target_os = "macos")]
#[test]
fn raster_worker_extracts_raf_embedded_jpeg_at_each_size_and_rejects_bad_offsets() {
    use explorer_platform::preview::worker::valid_png;
    let temp = tempfile::tempdir().unwrap();
    let image = temp.path().join("image.jpg");
    assert!(
        Command::new("/usr/bin/sips")
            .args(["-s", "format", "jpeg", "icons/icon.png", "--out"])
            .arg(&image)
            .output()
            .unwrap()
            .status
            .success()
    );
    let jpeg = fs::read(&image).unwrap();
    let path = temp.path().join("fixture.raf");
    let mut raf = vec![0; 92];
    raf[..16].copy_from_slice(b"FUJIFILMCCD-RAW ");
    raf[84..88].copy_from_slice(&92u32.to_be_bytes());
    raf[88..92].copy_from_slice(&(jpeg.len() as u32).to_be_bytes());
    raf.extend(jpeg);
    fs::write(&path, &raf).unwrap();
    for size in [128u16, 256, 512] {
        let output = Command::new(env!("CARGO_BIN_EXE_explorer-desktop"))
            .args(["--thumbnail-worker", &size.to_string(), "1", "raf"])
            .stdin(Stdio::from(File::open(&path).unwrap()))
            .output()
            .unwrap();
        assert!(output.status.success());
        assert!(valid_png(&output.stdout, size));
    }
    assert_eq!(fs::read(&path).unwrap(), raf);
    raf[84..88].copy_from_slice(&u32::MAX.to_be_bytes());
    fs::write(&path, raf).unwrap();
    let output = Command::new(env!("CARGO_BIN_EXE_explorer-desktop"))
        .args(["--thumbnail-worker", "128", "1", "raf"])
        .stdin(Stdio::from(File::open(&path).unwrap()))
        .output()
        .unwrap();
    assert!(!output.status.success());
    assert!(output.stdout.is_empty());
}

// Generated with ffmpeg: color=c=blue:s=160x96:r=25, 0.16s, libx264/yuv420p.
#[cfg(target_os = "macos")]
#[test]
fn sandboxed_video_worker_previews_sub_half_second_clip() {
    let temp = tempfile::tempdir().unwrap();
    let path = temp.path().join("short.mp4");
    let clip = include_bytes!("fixtures/short.mp4");
    fs::write(&path, clip).unwrap();
    let (_dir, helper) = explorer_platform::thumbnail::media_helper().unwrap();
    let output = Command::new(helper)
        .args(["256", "5", "mp4"])
        .env_clear()
        .stdin(Stdio::from(File::open(&path).unwrap()))
        .output()
        .unwrap();
    assert!(output.status.success(), "{:?}", output.status);
    assert!(explorer_platform::preview::worker::valid_png(
        &output.stdout,
        256
    ));
    assert_eq!(fs::read(&path).unwrap(), clip);
}
