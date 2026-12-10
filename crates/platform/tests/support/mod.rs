#![allow(dead_code)] // Shared by integration tests and the dedicated benchmark executable.
use std::{
    path::{Path, PathBuf},
    sync::atomic::{AtomicU64, Ordering},
};
pub struct Fixture {
    pub root: PathBuf,
}
impl Fixture {
    pub fn new(parent: &Path) -> std::io::Result<Self> {
        static NEXT: AtomicU64 = AtomicU64::new(0);
        let root = parent.join(format!(
            "explorer-fs-fixture-{}-{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        ));
        std::fs::create_dir(&root)?;
        Ok(Self { root })
    }
    pub fn files(&self, count: usize) -> std::io::Result<PathBuf> {
        let path = self.root.join(format!("files-{count}"));
        std::fs::create_dir(&path)?;
        for i in 0..count {
            std::fs::write(
                path.join(format!("entry-{i:06}.txt")),
                format!("fixture {i}\n"),
            )?;
        }
        Ok(path)
    }
    pub fn special(&self) -> std::io::Result<PathBuf> {
        let root = self.root.join("special");
        std::fs::create_dir(&root)?;
        for name in [
            "旅行.txt",
            "résumé.txt",
            "e\u{301}.txt",
            "🦀.txt",
            ".hidden",
        ] {
            std::fs::write(root.join(name), b"fixture")?;
        }
        std::fs::write(
            root.join(format!("{}.txt", "x".repeat(230))),
            b"long component",
        )?;
        let mut deep = root.join("deep");
        std::fs::create_dir(&deep)?;
        for i in 0..64 {
            deep = deep.join(format!("d{i:02}"));
            std::fs::create_dir(&deep)?;
        }
        std::fs::write(deep.join("leaf.txt"), b"leaf")?;
        let mut long = root.join("long");
        std::fs::create_dir(&long)?;
        for _ in 0..7 {
            long = long.join("l".repeat(64));
            std::fs::create_dir(&long)?;
        }
        std::fs::write(long.join("leaf.txt"), b"long path")?;
        std::fs::create_dir(root.join("Fixture.app"))?;
        std::fs::create_dir(root.join("Fixture.app/Contents"))?;
        std::fs::write(root.join("Fixture.app/Contents/Info.plist"),br#"<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleIdentifier</key><string>dev.fixture.app</string></dict></plist>"#)?;
        #[cfg(unix)]
        {
            std::os::unix::fs::symlink("missing-target", root.join("broken-link"))?;
            std::os::unix::fs::symlink(".", root.join("cycle-link"))?;
        }
        #[cfg(windows)]
        {
            // Windows requires Developer Mode or symlink privilege; failures are explicit to the caller.
            std::os::windows::fs::symlink_file("missing-target", root.join("broken-link"))?;
            std::os::windows::fs::symlink_dir(".", root.join("cycle-link"))?;
        }
        std::fs::create_dir(root.join("restricted"))?;
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            std::fs::set_permissions(
                root.join("restricted"),
                std::fs::Permissions::from_mode(0o0),
            )?;
        }
        #[cfg(windows)]
        {
            let account = std::env::var("USERNAME").map_err(std::io::Error::other)?;
            let result = std::process::Command::new("icacls.exe")
                .arg(root.join("restricted"))
                .arg("/deny")
                .arg(format!("{account}:(RD)"))
                .output()?;
            if !result.status.success() {
                return Err(std::io::Error::other("fixture ACL setup failed"));
            }
        }
        Ok(root)
    }
}
impl Drop for Fixture {
    fn drop(&mut self) {
        let restricted = self.root.join("special/restricted");
        if restricted.exists() {
            #[cfg(unix)]
            {
                use std::os::unix::fs::PermissionsExt;
                let _ =
                    std::fs::set_permissions(&restricted, std::fs::Permissions::from_mode(0o700));
            }
            #[cfg(windows)]
            {
                let _ = std::process::Command::new("icacls.exe")
                    .arg(&restricted)
                    .arg("/reset")
                    .output();
            }
        }
        // Exclusive create_dir establishes ownership. remove_dir_all does not follow child symlinks.
        if let Err(e) = std::fs::remove_dir_all(&self.root) {
            eprintln!("isolated fixture cleanup failed: {:?}", e.kind());
        }
    }
}
