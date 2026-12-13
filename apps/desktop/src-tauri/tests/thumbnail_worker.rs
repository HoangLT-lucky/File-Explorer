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
