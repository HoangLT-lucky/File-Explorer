//! Bounded filename inventory. Never parse or execute launch instructions.
#[cfg(any(test, target_os = "macos"))]
use std::{
    path::Path,
    time::{Duration, Instant},
};

pub struct Entry {
    pub name: String,
    pub scope: &'static str,
}
pub struct Inventory {
    pub supported: bool,
    pub complete: bool,
    pub entries: Vec<Entry>,
}

pub fn inventory() -> Inventory {
    #[cfg(target_os = "macos")]
    {
        use crate::NativePlatform;
        use explorer_application::platform::{DirectoryProvider, UserDirectory};
        let mut roots = vec![
            ("/Library/LaunchAgents".into(), "Local agents"),
            ("/Library/LaunchDaemons".into(), "Local daemons"),
        ];
        let home = NativePlatform::default()
            .directory(UserDirectory::Home)
            .ok()
            .and_then(|home| crate::to_path(&home).ok());
        let home_available = home.is_some();
        if let Some(home) = home {
            roots.push((home.join("Library/LaunchAgents"), "User agents"));
        }
        let mut result = Inventory {
            supported: true,
            complete: home_available,
            entries: Vec::new(),
        };
        let deadline = Instant::now() + Duration::from_millis(500);
        for (root, scope) in roots {
            scan(&root, scope, &mut result, deadline);
        }
        result
            .entries
            .sort_by(|a, b| a.scope.cmp(b.scope).then(a.name.cmp(&b.name)));
        result
    }
    #[cfg(not(target_os = "macos"))]
    {
        Inventory {
            supported: false,
            complete: false,
            entries: Vec::new(),
        }
    }
}

#[cfg(any(test, target_os = "macos"))]
fn scan(root: &Path, scope: &'static str, result: &mut Inventory, deadline: Instant) {
    // Inspect every existing component before enumeration. Only names are read.
    for ancestor in root.ancestors() {
        match std::fs::symlink_metadata(ancestor) {
            Ok(meta) if meta.is_dir() && !meta.file_type().is_symlink() => (),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => return,
            _ => {
                result.complete = false;
                return;
            }
        }
    }
    let Ok(entries) = std::fs::read_dir(root) else {
        result.complete = false;
        return;
    };
    for (visited, entry) in entries.enumerate() {
        if visited >= 1024 || result.entries.len() >= 512 || Instant::now() >= deadline {
            result.complete = false;
            break;
        }
        let Ok(entry) = entry else {
            result.complete = false;
            continue;
        };
        let Ok(kind) = entry.file_type() else {
            result.complete = false;
            continue;
        };
        if !kind.is_file() || kind.is_symlink() {
            continue;
        }
        let name = entry.file_name();
        let Some(name) = name
            .to_str()
            .filter(|n| n.len() <= 255 && !n.chars().any(char::is_control))
        else {
            result.complete = false;
            continue;
        };
        if name.ends_with(".plist") {
            result.entries.push(Entry {
                name: name.into(),
                scope,
            });
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn definitions_are_bounded_and_never_read_as_commands() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path().canonicalize().unwrap();
        std::fs::write(
            root.as_path().join("example.plist"),
            "malformed instruction",
        )
        .unwrap();
        std::fs::write(root.as_path().join("notes.txt"), "ignore").unwrap();
        let mut data = Inventory {
            supported: true,
            complete: true,
            entries: vec![],
        };
        let deadline = Instant::now() + Duration::from_secs(3);
        scan(root.as_path(), "Test", &mut data, deadline);
        assert_eq!(data.entries.len(), 1);
        assert_eq!(data.entries[0].name, "example.plist");
        for i in 0..520 {
            std::fs::write(root.as_path().join(format!("{i}.plist")), "").unwrap();
        }
        data.entries.clear();
        scan(root.as_path(), "Test", &mut data, deadline);
        let started = Instant::now();
        for _ in 0..20 {
            data.entries.clear();
            scan(
                root.as_path(),
                "Test",
                &mut data,
                Instant::now() + Duration::from_secs(3),
            );
            assert_eq!(data.entries.len(), 512);
        }
        println!(
            "512-entry fixture, 20 warm scans, mean {:?}",
            started.elapsed() / 20
        );
        assert_eq!(data.entries.len(), 512);
        assert!(!data.complete);
        assert_eq!(
            std::fs::read_to_string(root.as_path().join("example.plist")).unwrap(),
            "malformed instruction"
        );
    }
    #[cfg(unix)]
    #[test]
    fn linked_roots_and_entries_are_not_inventory_sources() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path().canonicalize().unwrap();
        let dir = root.as_path().join("real");
        std::fs::create_dir(&dir).unwrap();
        std::fs::write(dir.join("real.plist"), "").unwrap();
        let link = root.as_path().join("alias");
        std::os::unix::fs::symlink(&dir, &link).unwrap();
        let mut data = Inventory {
            supported: true,
            complete: true,
            entries: vec![],
        };
        scan(
            &link,
            "Test",
            &mut data,
            Instant::now() + Duration::from_secs(1),
        );
        assert!(data.entries.is_empty());
        assert!(!data.complete);
        std::os::unix::fs::symlink(dir.join("real.plist"), dir.join("alias.plist")).unwrap();
        data.complete = true;
        scan(
            &dir,
            "Test",
            &mut data,
            Instant::now() + Duration::from_secs(1),
        );
        assert!(data.complete);
        assert_eq!(data.entries.len(), 1);
        assert_eq!(data.entries[0].name, "real.plist");
    }
}
