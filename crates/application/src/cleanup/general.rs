//! General cleanup uses only observations from the authorized folder.
//! A matching cache layout never authorizes a write into a browser profile.
use super::{duplicates::File, old};
use std::collections::HashSet;

pub const RETENTION: u32 = 30;
pub const EXPIRED: &str = "Aged temporary files";
pub const ROTATED: &str = "Archived logs";
pub const BROWSER: &str = "Browser cache entries";

pub fn temporary(name: &str) -> bool {
    name.ends_with(".tmp") || name.ends_with(".temp")
}
pub fn archived(name: &str) -> bool {
    let base = [".gz", ".xz", ".bz2", ".zst", ".zip"]
        .iter()
        .find_map(|ext| name.strip_suffix(ext));
    let stem = base.unwrap_or(name);
    (base.is_some() && stem.ends_with(".log"))
        || stem.rsplit_once(".log.").is_some_and(|(prefix, n)| {
            !prefix.is_empty()
                && !n.is_empty()
                && n.len() <= 6
                && n.bytes().all(|c| c.is_ascii_digit())
                && n.bytes().any(|b| b != b'0')
        })
}

pub fn retention(file: &File, now: i64) -> Result<(), &'static str> {
    let name = file.name().to_ascii_lowercase();
    if name.ends_with(".log")
        || name.ends_with(".etl")
        || (name.contains(".log.") && !archived(&name))
    {
        return Err("Current log. Manage it in the creating app");
    }
    if (temporary(&name) || archived(&name)) && !old(file.modified.seconds, now, RETENTION) {
        return Err("Retain for 30 days after the last change");
    }
    Ok(())
}

// Exclude named private stores before descending, including when chosen as root.
pub fn private_store(name: &str) -> bool {
    let lower = name.trim_end_matches([' ', '.']).to_ascii_lowercase();
    crate::cleanup_safety::maintenance_resource(&lower)
        || super::gaming::private_store(&lower)
        || matches!(
            lower.as_str(),
            "cookies"
                | "cookies.sqlite"
                | "login data"
                | "login data for account"
                | "local state"
                | "web data"
                | "history"
                | "history.sqlite"
                | "places.sqlite"
                | "favicons"
                | "bookmarks"
                | "bookmarks.bak"
                | "bookmarks.plist"
                | "bookmarkbackups"
                | "passwords"
                | "credentials"
                | "keychains"
                | "logins.json"
                | "key4.db"
                | "cert9.db"
                | "formhistory.sqlite"
                | "sessions"
                | "sessionstore-backups"
                | "sessionstore.jsonlz4"
                | "session storage"
                | "local storage"
                | "indexeddb"
                | "service worker"
                | "extensions"
                | "saved application state"
                | "webstorage"
                | "secure preferences"
                | "preferences"
                | "prefs.js"
                | "autofill"
                | "webauthn"
                | "passkeys"
                | "wallet"
                | "sync data"
                | "network persistent state"
                | "cookies.binarycookies"
        )
}

pub fn cache(name: &str) -> bool {
    matches!(
        name,
        "cache"
            | "caches"
            | "code cache"
            | "gpucache"
            | "cachedata"
            | "cache_data"
            | "cache2"
            | "webkitcache"
            | "networkcache"
    )
}

pub fn browser_profile(name: &str) -> bool {
    matches!(
        name,
        "default"
            | "user data"
            | "chromium"
            | "google chrome"
            | "chrome"
            | "brave-browser"
            | "microsoft edge"
            | "msedge"
            | "firefox"
            | "safari"
            | "com.apple.safari"
            | "mozilla"
            | "vivaldi"
            | "opera stable"
            | "guest profile"
            | "system profile"
    ) || name.ends_with(".default-release")
        || name.ends_with(".default")
        || name
            .strip_prefix("profile ")
            .is_some_and(|n| !n.is_empty() && n.bytes().all(|b| b.is_ascii_digit()))
}

pub fn metadata_only(root: &str, file: &File) -> bool {
    file.links != Some(1)
        || root.split('/').chain(file.path.split('/')).any(|part| {
            let name = part.trim_end_matches([' ', '.']).to_ascii_lowercase();
            cache(&name)
                || browser_profile(&name)
                || private_store(&name)
                || crate::cleanup_safety::sensitive(&name)
                || crate::cleanup_safety::developer_resource(&name)
                || crate::cleanup_safety::editing_resource(&name)
                || super::gaming::protected(&name)
        })
}

// Match both the index and the entry from the same scan. Never open the
// cache contents, follow an external index path or infer the browser version.
pub(super) fn cache_entries(files: &[File], root: &str) -> HashSet<usize> {
    let indexes: HashSet<_> = files
        .iter()
        .filter(|f| f.name().eq_ignore_ascii_case("index") && f.size > 0 && f.links == Some(1))
        .map(|f| f.path.rsplit_once('/').map_or("", |v| v.0))
        .collect();
    if indexes.is_empty() {
        return HashSet::new();
    }
    files
        .iter()
        .enumerate()
        .filter_map(|(i, f)| {
            if f.links != Some(1) || f.size == 0 {
                return None;
            }
            let dir = f.path.rsplit_once('/').map_or("", |v| v.0);
            let name = f.name();
            let hex =
                |text: &str, len| text.len() == len && text.bytes().all(|b| b.is_ascii_hexdigit());
            let chromium = name
                .rsplit_once('_')
                .is_some_and(|(hash, stream)| hex(hash, 16) && matches!(stream, "0" | "1" | "s"));
            let firefox = hex(name, 40);
            if !chromium && !firefox {
                return None;
            }
            let absolute = format!("{}/{}", root.trim_end_matches('/'), dir)
                .trim_end_matches('/')
                .to_ascii_lowercase();
            let matched =
                chromium && absolute.ends_with("/cache/cache_data") && indexes.contains(dir)
                    || firefox
                        && absolute.ends_with("/cache2/entries")
                        && !dir.is_empty()
                        && indexes.contains(dir.rsplit_once('/').map_or("", |v| v.0));
            matched.then_some(i)
        })
        .collect()
}
