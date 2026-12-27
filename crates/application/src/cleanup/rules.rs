//! The only resolvers available to the bundled cleanup catalog. Rule IDs bind
//! exact matching behavior to a version. No rule can supply a path or action.
use super::{
    ALL, ARCHIVES, CACHE, COPIES, DOWNLOADS, EMPTY, INSTALLERS, LARGE, LOG, OLD, PHOTOS, TEMP,
    VIDEOS, duplicates, old,
};
use std::collections::HashMap;
use std::sync::LazyLock;

pub struct Rule {
    pub id: &'static str,
    pub name: &'static str,
    pub risk: &'static str,
    resolver: Resolver,
}

enum Resolver {
    Scope,
    AgedTemp,
    RotatedLog,
    BrowserCache,
    MessageFolder,
    MeetingFolder,
    GameInstaller,
    SteamShaders,
    Media(fn(&str, &str) -> bool),
    Developer(&'static [&'static str]),
    VerifiedGroup,
    EmptyDirectory,
    LogicalBytes(u64),
    ModifiedDays(u32),
    Names {
        folders: &'static [&'static str],
        extensions: &'static [&'static str],
    },
}

impl Rule {
    pub fn resolver(&self) -> &'static str {
        match self.resolver {
            Resolver::AgedTemp => "aged-temp",
            Resolver::RotatedLog => "rotated-log",
            Resolver::BrowserCache => "cache-layout",
            Resolver::Developer(_) => "developer-directory",
            Resolver::Media(_) => "media-directory",
            Resolver::SteamShaders => "steam-layout",
            Resolver::GameInstaller => "launcher-name",
            Resolver::MeetingFolder => "meeting-folder",
            Resolver::MessageFolder => "chat-thumbnails",
            Resolver::Scope => "selected-scope",
            Resolver::VerifiedGroup => "verified-group",
            Resolver::EmptyDirectory => "empty-directory",
            Resolver::LogicalBytes(_) => "logical-bytes",
            Resolver::ModifiedDays(_) => "modified-days",
            Resolver::Names { .. } => "name-hints",
        }
    }
    pub fn age_days(&self) -> Option<u32> {
        match self.resolver {
            Resolver::ModifiedDays(n) => Some(n),
            Resolver::AgedTemp | Resolver::RotatedLog => Some(super::general::RETENTION),
            _ => None,
        }
    }
    pub fn minimum_bytes(&self) -> Option<u64> {
        match self.resolver {
            Resolver::LogicalBytes(n) => Some(n),
            _ => None,
        }
    }
}

use Resolver::*;
pub const VERSION: u16 = 1;
pub const RULES: [Rule; 35] = [
    Rule {
        id: "scope",
        name: ALL,
        risk: "review",
        resolver: Scope,
    },
    Rule {
        id: "copies",
        name: COPIES,
        risk: "verify",
        resolver: VerifiedGroup,
    },
    Rule {
        id: "large",
        name: LARGE,
        risk: "review",
        resolver: LogicalBytes(100_000_000),
    },
    Rule {
        id: "old",
        name: OLD,
        risk: "review",
        resolver: ModifiedDays(180),
    },
    Rule {
        id: "empty",
        name: EMPTY,
        risk: "protected",
        resolver: EmptyDirectory,
    },
    Rule {
        id: "downloads",
        name: DOWNLOADS,
        risk: "review",
        resolver: Names {
            folders: &["downloads"],
            extensions: &[],
        },
    },
    Rule {
        id: "temporary",
        name: TEMP,
        risk: "caution",
        resolver: Names {
            folders: &["temp", "tmp", "temporary files"],
            extensions: &["tmp", "temp", "part", "crdownload"],
        },
    },
    Rule {
        id: "caches",
        name: CACHE,
        risk: "protected",
        resolver: Names {
            folders: &[
                "cache",
                "caches",
                "code cache",
                "gpucache",
                "cachedata",
                "cache_data",
                "cache2",
                "webkitcache",
                "networkcache",
            ],
            extensions: &[],
        },
    },
    Rule {
        id: "logs",
        name: LOG,
        risk: "caution",
        resolver: Names {
            folders: &["log", "logs"],
            extensions: &["log", "etl"],
        },
    },
    Rule {
        id: "installers",
        name: INSTALLERS,
        risk: "review",
        resolver: Names {
            folders: &[],
            extensions: &["dmg", "pkg", "mpkg", "msi", "msix", "appx", "exe"],
        },
    },
    Rule {
        id: "archives",
        name: ARCHIVES,
        risk: "review",
        resolver: Names {
            folders: &[],
            extensions: &[
                "zip", "7z", "rar", "tar", "tgz", "gz", "bz2", "xz", "zst", "iso",
            ],
        },
    },
    Rule {
        id: "videos",
        name: VIDEOS,
        risk: "protected",
        resolver: Names {
            folders: &[],
            extensions: &[
                "mp4", "mov", "mkv", "avi", "m4v", "webm", "mts", "wmv", "mxf",
            ],
        },
    },
    Rule {
        id: "photos",
        name: PHOTOS,
        risk: "protected",
        resolver: Names {
            folders: &[],
            extensions: &[
                "jpeg", "jpg", "png", "heic", "heif", "avif", "gif", "bmp", "tiff", "tif", "dng",
                "arw", "cr2", "cr3", "nef", "raf", "rw2", "orf", "raw",
            ],
        },
    },
    Rule {
        id: "aged-temporary",
        name: super::general::EXPIRED,
        risk: "caution",
        resolver: AgedTemp,
    },
    Rule {
        id: "archived-logs",
        name: super::general::ROTATED,
        risk: "caution",
        resolver: RotatedLog,
    },
    Rule {
        id: "browser-cache",
        name: super::general::BROWSER,
        risk: "protected",
        resolver: BrowserCache,
    },
    Rule {
        id: "developer-cargo",
        name: "Cargo outputs",
        risk: "protected",
        resolver: Developer(&["target", "cargo-target"]),
    },
    Rule {
        id: "developer-xcode",
        name: "Xcode builds",
        risk: "protected",
        resolver: Developer(&["deriveddata", "xcbuilddata"]),
    },
    Rule {
        id: "developer-node",
        name: "Node dependencies",
        risk: "protected",
        resolver: Developer(&["node_modules", "_cacache", "npm-cache", "pnpm-store"]),
    },
    Rule {
        id: "developer-python",
        name: "Python environments",
        risk: "protected",
        resolver: Developer(&[
            "__pycache__",
            "venv",
            "site-packages",
            "dist-packages",
            "pip-cache",
        ]),
    },
    Rule {
        id: "developer-docker",
        name: "Docker storage",
        risk: "protected",
        resolver: Developer(&[
            "docker",
            "buildkit",
            "overlay2",
            "docker-data",
            "com.docker.docker",
        ]),
    },
    Rule {
        id: "developer-gradle",
        name: "Gradle builds",
        risk: "protected",
        resolver: Developer(&["gradle", "gradle-cache", "gradle-home", "kotlin-dsl"]),
    },
    Rule {
        id: "developer-homebrew",
        name: "Homebrew packages",
        risk: "protected",
        resolver: Developer(&["homebrew", "cellar", "caskroom"]),
    },
    Rule {
        id: "media-lightroom",
        name: "Lightroom previews",
        risk: "protected",
        resolver: Media(|_, name| name.ends_with(" previews.lrdata") || name == "previews.lrdata"),
    },
    Rule {
        id: "media-photoshop",
        name: "Photoshop and Camera Raw",
        risk: "protected",
        resolver: Media(|parent, name| {
            matches!(name, "camera raw cache" | "photoshop cache")
                || (parent == "cameraraw" && matches!(name, "cache" | "cache2"))
        }),
    },
    Rule {
        id: "media-luminar",
        name: "Luminar cache hints",
        risk: "protected",
        resolver: Media(|_, name| {
            matches!(
                name,
                "cachedocuments" | "luminar cache" | "luminar neo cache"
            )
        }),
    },
    Rule {
        id: "media-capture-one",
        name: "Capture One cache",
        risk: "protected",
        resolver: Media(|parent, name| parent == "captureone" && name == "cache"),
    },
    Rule {
        id: "media-on1",
        name: "ON1 previews",
        risk: "protected",
        resolver: Media(|_, name| matches!(name, "perfectbrowsecache" | "on1 photo raw cache")),
    },
    Rule {
        id: "media-premiere",
        name: "Premiere media cache",
        risk: "protected",
        resolver: Media(|_, name| {
            matches!(
                name,
                "media cache files"
                    | "adobe premiere pro video previews"
                    | "adobe premiere pro audio previews"
            )
        }),
    },
    Rule {
        id: "media-resolve",
        name: "Resolve render cache",
        risk: "protected",
        resolver: Media(|_, name| name == "cacheclip"),
    },
    Rule {
        id: "media-final-cut",
        name: "Final Cut generated media",
        risk: "protected",
        resolver: Media(|_, name| {
            name.ends_with(".fcpcache") || name == "final cut pro render files"
        }),
    },
    Rule {
        id: "steam-shaders",
        name: super::gaming::SHADERS,
        risk: "protected",
        resolver: SteamShaders,
    },
    Rule {
        id: "game-installers",
        name: super::gaming::INSTALLERS,
        risk: "protected",
        resolver: GameInstaller,
    },
    Rule {
        id: "meeting-media",
        name: super::gaming::MEETINGS,
        risk: "protected",
        resolver: MeetingFolder,
    },
    Rule {
        id: "message-thumbnails",
        name: super::gaming::THUMBNAILS,
        risk: "protected",
        resolver: MessageFolder,
    },
];

/// Context matters for generic Cache names. Only the parent and leaf are inspected.
pub fn media_directory(parent: &str, name: &str) -> Option<&'static str> {
    let name = name.trim_end_matches([' ', '.']).to_ascii_lowercase();
    let parent = parent.to_ascii_lowercase();
    RULES.iter().find_map(|rule| match rule.resolver {
        Media(matches) if matches(&parent, &name) => Some(rule.name),
        _ => None,
    })
}

/// Protected containers can hold originals or edits with arbitrary filenames.
pub fn media_container(name: &str) -> bool {
    matches!(
        name,
        "original media"
            | "originals"
            | "masters"
            | "presets"
            | "lightroom settings"
            | "proxy media"
            | "optimized media"
            | "transcoded media"
            | "adobe premiere pro auto-save"
            | "resolve disk database"
            | "resolve projects"
            | "project backups"
            | "lut"
            | "luts"
            | "camera raw settings"
    ) || name.starts_with("settings") && name[8..].starts_with(char::is_numeric)
        || name.ends_with(".fcpbundle")
        || name.ends_with(".cocatalog")
        || name.ends_with(".lrcat-data")
        || name.ends_with(".luminarbackup")
        || name.ends_with(".luminarneo")
        || name.ends_with(".dra")
}

/// Directory hints only. Never infer ownership, bytes or idle state from names.
pub fn developer_directory(name: &str) -> Option<&'static str> {
    let name = name.trim_end_matches([' ', '.']);
    RULES.iter().find_map(|rule| match rule.resolver {
        Developer(names) if names.iter().any(|n| name.eq_ignore_ascii_case(n)) => Some(rule.name),
        _ => None,
    })
}

pub fn developer_activity(modified: i64, now: i64) -> &'static str {
    if modified <= 0 || modified > now {
        "Activity unknown. Keep this folder"
    } else if !old(modified, now, 1) {
        "Folder changed within 24 hours. Work may be active"
    } else {
        "No recent folder change. Active jobs cannot be ruled out"
    }
}

#[derive(Default)]
struct Hints {
    folders: HashMap<&'static str, &'static str>,
    extensions: HashMap<&'static str, &'static str>,
}

static HINTS: LazyLock<Hints> = LazyLock::new(|| {
    let mut hints = Hints::default();
    for rule in &RULES {
        if let Names {
            folders,
            extensions,
        } = rule.resolver
        {
            for name in folders {
                hints.folders.insert(*name, rule.name);
            }
            for ext in extensions {
                hints.extensions.insert(*ext, rule.name);
            }
        }
    }
    hints
});

pub fn classify(root: &str, file: &duplicates::File, now: i64) -> Vec<&'static str> {
    let mut tags = Vec::with_capacity(3);
    let name = file.name().to_ascii_lowercase();
    let aged = old(file.modified.seconds, now, super::general::RETENTION);
    for rule in &RULES {
        let matches = match rule.resolver {
            Scope => true,
            AgedTemp => aged && super::general::temporary(&name),
            RotatedLog => aged && super::general::archived(&name),
            GameInstaller => super::gaming::installer(&name),
            SteamShaders | MeetingFolder | MessageFolder | BrowserCache | Developer(_)
            | Media(_) => false,
            LogicalBytes(n) => file.size >= n,
            ModifiedDays(days) => old(file.modified.seconds, now, days),
            // These require the verified group or raw directory observation.
            VerifiedGroup | EmptyDirectory | Names { .. } => false,
        };
        if matches {
            tags.push(rule.name)
        }
    }
    let mut add = |tag: Option<&&'static str>| {
        if let Some(&name) = tag
            && !tags.contains(&name)
        {
            tags.push(name)
        }
    };
    for part in root
        .split('/')
        .chain(file.path.rsplit_once('/').map_or("", |p| p.0).split('/'))
    {
        add(HINTS.folders.get(part.to_ascii_lowercase().as_str()));
    }
    add(HINTS
        .extensions
        .get(file.ext().to_ascii_lowercase().as_str()));
    if super::general::archived(&name) && !tags.contains(&LOG) {
        tags.push(LOG);
    }
    tags
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;
    #[test]
    fn stable_ids_and_matchers_are_unambiguous() {
        let mut ids = HashSet::new();
        let mut names = HashSet::new();
        let mut folders = HashSet::new();
        let mut extensions = HashSet::new();
        for rule in &RULES {
            assert!(ids.insert(rule.id) && names.insert(rule.name));
            if let Names {
                folders: dirs,
                extensions: exts,
            } = rule.resolver
            {
                for name in dirs {
                    assert!(folders.insert(name));
                }
                for ext in exts {
                    assert!(extensions.insert(ext));
                }
            }
        }
        assert_eq!(RULES[0].name, ALL);
    }
}

#[cfg(test)]
mod developer_tests {
    use super::*;
    #[test]
    fn developer_hints_require_exact_names_and_never_infer_idle() {
        assert_eq!(developer_directory("TaRgEt"), Some("Cargo outputs"));
        for name in [
            "target.txt",
            "retarget",
            "node_modules_old",
            "Dockerfile",
            "build",
            "volumes",
        ] {
            assert_eq!(developer_directory(name), None);
        }
        assert!(developer_activity(1, 86400).contains("within"));
        assert!(developer_activity(1, 86401).contains("cannot be ruled out"));
        assert!(developer_activity(0, 1).contains("unknown"));
        assert!(developer_activity(2, 1).contains("unknown"));
    }
}

#[cfg(test)]
mod media_tests {
    use super::*;
    #[test]
    fn media_hints_require_a_specific_name_or_a_known_parent() {
        assert_eq!(
            media_directory("CaptureOne", "CACHE"),
            Some("Capture One cache")
        );
        assert_eq!(
            media_directory("CameraRaw", "Cache2"),
            Some("Photoshop and Camera Raw")
        );
        assert_eq!(
            media_directory("", "Portfolio Previews.lrdata"),
            Some("Lightroom previews")
        );
        for name in [
            "cache",
            "preview",
            "render files",
            "cacheclip copy",
            "catalog.lrdata",
            "Raw Cache",
            "Trip Previews.lrdata.tmp",
        ] {
            assert_eq!(media_directory("unknown", name), None);
        }
    }
}
