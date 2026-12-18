//! Prints capability outcomes, never personal paths or clipboard contents.
use explorer_application::platform::*;
use explorer_platform::{NativePlatform, from_path};
fn main() -> Result<(), Box<dyn std::error::Error>> {
    use explorer_application::filesystem::FilesystemProvider;
    let trash = std::env::args().any(|arg| arg == "--trash-fixture");
    let shell = std::env::args().any(|arg| arg == "--shell-fixture");
    let disposable = cfg!(windows) && std::env::args().any(|arg| arg == "--disposable-session");
    if shell && (trash || disposable) {
        return Err("Run the shell and removal probes separately".into());
    }
    let p = NativePlatform::default();
    for kind in UserDirectory::ALL {
        p.directory(kind)?;
        println!("directory.{kind:?}: pass");
    }
    let volumes = p.volumes()?;
    println!(
        "mounted_volumes: pass (complete={}, unavailable={})",
        volumes.complete, volumes.unavailable_count
    );
    let fixture =
        std::env::temp_dir().join(format!("explorer-platform-probe-{}", std::process::id()));
    std::fs::create_dir(&fixture)?;
    let result = (|| -> Result<(), Box<dyn std::error::Error>> {
        let path = fixture.join("sample.txt");
        std::fs::write(&path, b"platform fixture")?;
        let path = from_path(&path);
        let caps = p.provider_info(&from_path(&fixture))?.capabilities;
        println!("trash.available: {}", caps.trash);
        if (trash || disposable) && !caps.trash {
            return Err("Fixture volume does not support recoverable removal".into());
        }
        println!(
            "preview.available: {}",
            explorer_platform::desktop::preview_available(&path)
        );
        p.filesystem_capabilities(&path)?;
        println!("filesystem_capabilities: pass");
        p.metadata(&path, FollowLinks::No)?;
        println!("metadata.permissions.ownership: pass");
        let icon = p.file_icon(&path)?;
        assert!(!icon.bytes.is_empty());
        println!("file_icon: pass");
        p.association(&path)?;
        println!("file_association: pass (absence of a handler is valid)");
        p.appearance()?;
        println!("appearance: pass");
        p.keyboard_conventions();
        println!("keyboard_conventions: pass");
        #[cfg(target_os = "macos")]
        {
            let isolated = NativePlatform::isolated_clipboard()?;
            for content in [
                ClipboardContent::Text("fixture é 🦀".into()),
                ClipboardContent::Files {
                    paths: vec![path.clone()],
                    intent: TransferIntent::Copy,
                },
                ClipboardContent::Empty,
            ] {
                isolated.write_clipboard(&content)?;
                assert_eq!(isolated.read_clipboard()?, content);
            }
            assert_eq!(
                isolated
                    .write_clipboard(&ClipboardContent::Files {
                        paths: vec![path.clone()],
                        intent: TransferIntent::Cut
                    })
                    .unwrap_err()
                    .kind,
                PlatformErrorKind::Unsupported
            );
            println!("clipboard.private.text/files/empty/cut-rejection: pass");
            if trash {
                let receipt = p.trash(&path)?;
                assert!(!explorer_platform::to_path(&path)?.exists());
                let moved = receipt
                    .trashed_location
                    .ok_or("trash did not return a restoration path")?;
                // The original was created exclusively here; restore without overwriting any intervening file.
                std::fs::hard_link(
                    explorer_platform::to_path(&moved)?,
                    explorer_platform::to_path(&path)?,
                )?;
                std::fs::remove_file(explorer_platform::to_path(&moved)?)?;
                assert_eq!(
                    std::fs::read(explorer_platform::to_path(&path)?)?,
                    b"platform fixture"
                );
                println!("trash.isolated-fixture-and-restore: pass");
            }
        }
        #[cfg(target_os = "windows")]
        if disposable {
            if std::env::var("GITHUB_ACTIONS").as_deref() != Ok("true") {
                return Err(
                    "--disposable-session is restricted to disposable GitHub runners".into(),
                );
            }
            for content in [
                ClipboardContent::Text("fixture é 🦀".into()),
                ClipboardContent::Files {
                    paths: vec![path.clone()],
                    intent: TransferIntent::Copy,
                },
                ClipboardContent::Files {
                    paths: vec![path.clone()],
                    intent: TransferIntent::Cut,
                },
                ClipboardContent::Empty,
            ] {
                p.write_clipboard(&content)?;
                assert_eq!(p.read_clipboard()?, content);
            }
            println!("clipboard.disposable-session.text/files/cut/empty: pass");
        }
        #[cfg(windows)]
        if disposable || trash {
            let receipt = p.trash(&path)?;
            assert_eq!(receipt.original, path);
            assert!(!explorer_platform::to_path(&path)?.exists());
            println!(
                "recycle.disposable-fixture: pass (Shell receipt verified, fixture retained in Recycle Bin)"
            );
        }
        if shell {
            p.open_file(&path)?;
            println!("open.isolated-text-fixture.dispatch: pass");
            p.reveal_file(&path)?;
            println!("reveal.isolated-text-fixture.dispatch: pass");
        } else {
            println!("open/reveal successful dispatch: not requested");
        }
        Ok(())
    })();
    // This path was created exclusively by this process; no user tree is traversed.
    std::fs::remove_dir_all(&fixture)?;
    result
}
