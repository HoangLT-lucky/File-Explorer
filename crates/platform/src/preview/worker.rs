use crate::thumbnail;
use std::{
    fs::File,
    io::Read,
    process::{Command, Stdio},
    time::{Duration, Instant},
};
pub const RAW_BUDGET: usize = 640 * 1024 * 1024;
pub const DECODER_BUDGET: usize = 120 * 1024 * 1024;

/// Reuse only the signed executable, never a running decoder or source handle.
/// Its private directory belongs to the preview broker and is removed on drop.
#[derive(Default)]
pub struct ImageWorker {
    #[cfg(target_os = "macos")]
    helper: std::sync::Mutex<Option<(tempfile::TempDir, std::path::PathBuf)>>,
}

impl ImageWorker {
    pub fn render(&self, file: File, args: &str, cancelled: impl Fn() -> bool) -> Option<Vec<u8>> {
        if cancelled() {
            return None;
        }
        #[cfg(target_os = "macos")]
        let command = {
            let mut helper = self.helper.lock().ok()?;
            if helper.as_ref().is_none_or(|(_, path)| !path.is_file()) {
                *helper = Some(thumbnail::media_helper().ok()?);
            }
            Command::new(&helper.as_ref()?.1)
        };
        #[cfg(windows)]
        let command = desktop_worker()?;
        launch(command, Some(file), 1536, args, 8, cancelled)
    }
}

fn desktop_worker() -> Option<Command> {
    let mut command = Command::new(std::env::current_exe().ok()?);
    command.arg("--thumbnail-worker");
    Some(command)
}

pub fn run(
    file: Option<File>,
    side: u16,
    ext: &str,
    mode: i32,
    cancelled: impl Fn() -> bool,
) -> Option<Vec<u8>> {
    if cancelled() {
        return None;
    }
    let helper;
    let command = if matches!(mode, 4 | 5) || (cfg!(target_os = "macos") && mode >= 6) {
        helper = thumbnail::media_helper().ok()?;
        Command::new(&helper.1)
    } else {
        desktop_worker()?
    };
    launch(command, file, side, ext, mode, cancelled)
}

fn launch(
    mut command: Command,
    file: Option<File>,
    side: u16,
    ext: &str,
    mode: i32,
    cancelled: impl Fn() -> bool,
) -> Option<Vec<u8>> {
    let mut child = command
        .args([&side.to_string(), &mode.to_string(), ext])
        .env_clear()
        .stdin(file.map_or_else(Stdio::null, Stdio::from))
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .ok()?;
    let stdout = child.stdout.take().expect("piped thumbnail output");
    let limit = if side > 512 {
        12 * 1024 * 1024
    } else {
        2 * 1024 * 1024
    };
    let reader = std::thread::Builder::new()
        .name("thumbnail-output".into())
        .spawn(move || {
            let mut bytes = Vec::new();
            stdout.take(limit as u64 + 1).read_to_end(&mut bytes).ok()?;
            Some(bytes)
        });
    let deadline = Instant::now() + Duration::from_secs(4);
    let budget = if mode == 8 && ext.starts_with("2-") {
        RAW_BUDGET
    } else {
        DECODER_BUDGET
    };
    let ok = loop {
        if reader.is_err()
            || cancelled()
            || Instant::now() >= deadline
            || thumbnail::decoder_over_memory_limit(child.id(), budget as u64)
        {
            let _ = child.kill();
            let _ = child.wait();
            break false;
        }
        match child.try_wait() {
            Ok(Some(status)) => break status.success(),
            Ok(None) => std::thread::sleep(Duration::from_millis(3)),
            Err(_) => {
                let _ = child.kill();
                let _ = child.wait();
                break false;
            }
        }
    };
    let bytes = reader.ok()?.join().ok()??;
    (ok && bytes.len() <= limit).then_some(bytes)
}

pub fn valid_png(bytes: &[u8], side: u16) -> bool {
    if !(24..=12 * 1024 * 1024).contains(&bytes.len())
        || !bytes.starts_with(b"\x89PNG\r\n\x1a\n\0\0\0\x0dIHDR")
    {
        return false;
    }
    bytes[16..24].as_chunks::<4>().0.iter().all(|dimension| {
        let n = u32::from_be_bytes(*dimension);
        (1..=u32::from(side)).contains(&n)
    })
}
