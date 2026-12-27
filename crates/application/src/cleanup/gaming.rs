//! Recognition uses only metadata from one authorized scan. No client, network
//! or cloud state is inferred from a name or a matching Steam library layout.
use super::duplicates::File;
use std::collections::HashSet;

pub const SHADERS: &str = "Steam shader caches";
pub const INSTALLERS: &str = "Game launcher installers";
pub const MEETINGS: &str = "Meeting recordings";
pub const THUMBNAILS: &str = "Messaging thumbnails";

fn app_id(s: &str) -> bool {
    !s.starts_with('0') && s.bytes().all(|c| c.is_ascii_digit()) && s.parse::<u32>().is_ok()
}
fn manifest(name: &str) -> Option<&str> {
    name.strip_prefix("appmanifest_")?
        .strip_suffix(".acf")
        .filter(|s| app_id(s))
}
pub fn installer(name: &str) -> bool {
    matches!(
        name,
        "steamsetup.exe"
            | "steam.dmg"
            | "epicinstaller.dmg"
            | "battle.net-setup.exe"
            | "battle.net-setup.zip"
            | "eadesktopinstaller.exe"
            | "gog_galaxy_2.0.exe"
            | "ubisoftconnectinstaller.exe"
    ) || name
        .strip_prefix("epicinstaller-")
        .and_then(|s| s.strip_suffix(".msi"))
        .is_some_and(|v| {
            !v.is_empty()
                && v.split('.')
                    .all(|n| !n.is_empty() && n.bytes().all(|b| b.is_ascii_digit()))
        })
}
fn chat(name: &str) -> bool {
    matches!(
        name,
        "telegram"
            | "telegram desktop"
            | "whatsapp"
            | "signal"
            | "discord"
            | "slack"
            | "microsoft teams"
            | "teams"
            | "skype"
    )
}
fn thumbnails(name: &str) -> bool {
    matches!(name, "thumbnails" | "thumbnail cache" | "image thumbnails")
}
fn meeting(name: &str) -> bool {
    matches!(
        name,
        "zoom"
            | "zoom recordings"
            | "meeting recordings"
            | "teams recordings"
            | "webex recordings"
            | "meet recordings"
    )
}
pub fn private_store(name: &str) -> bool {
    matches!(
        name,
        "saves"
            | "savegames"
            | "saved games"
            | "savedgames"
            | "save data"
            | "savedata"
            | "game saves"
            | "mods"
            | "modpacks"
            | "workshop"
            | "userdata"
            | "worlds"
            | "screenshots"
            | "replays"
            | "messages"
            | "chats"
            | "chat history"
            | "attachments"
            | "attachments.noindex"
            | "tdata"
            | "local only"
            | "local-only"
            | "voice messages"
            | "chat exports"
            | "transcripts"
            | "meeting chats"
    )
}
pub fn protected(name: &str) -> bool {
    let mut name = name;
    while let Some(stem) = name
        .strip_suffix(".tmp")
        .or_else(|| name.strip_suffix(".temp"))
    {
        name = stem;
    }
    private_store(name)
        || chat(name)
        || meeting(name)
        || installer(name)
        || manifest(name).is_some()
        || matches!(
            name,
            "steamapps"
                | "shadercache"
                | "meeting_saved_chat.txt"
                | "chat.txt"
                | "messages.json"
                | "chat.json"
                | "chat.html"
                | "remotecache.vdf"
        )
        || name.rsplit_once('.').is_some_and(|(_, ext)| {
            matches!(
                ext,
                "sav"
                    | "save"
                    | "ess"
                    | "fos"
                    | "mcworld"
                    | "mcpack"
                    | "pak"
                    | "vpk"
                    | "gma"
                    | "mod"
                    | "zoom"
                    | "wrf"
                    | "arf"
                    | "vtt"
                    | "srt"
                    | "mka"
                    | "opus"
            )
        })
}

// Limit special parents to the exact entries required for evidence.
pub fn child_allowed(parent: &str, name: &str) -> bool {
    if chat(parent) {
        return thumbnails(name);
    }
    match parent {
        "steamapps" => name == "shadercache" || manifest(name).is_some(),
        "shadercache" => app_id(name),
        _ => true,
    }
}
pub fn directory(parent: &str, name: &str) -> Option<&'static str> {
    if parent.eq_ignore_ascii_case("shadercache") && app_id(name) {
        return Some(SHADERS);
    }
    let lower = name.to_ascii_lowercase();
    if meeting(&lower) {
        return Some(MEETINGS);
    }
    if thumbnails(&lower) && chat(&parent.to_ascii_lowercase()) {
        return Some(THUMBNAILS);
    }
    None
}

fn split(path: &str) -> (&str, &str) {
    path.rsplit_once('/').unwrap_or(("", path))
}
fn library(root: &str, base: &str) -> bool {
    split(if base.is_empty() { root } else { base })
        .1
        .eq_ignore_ascii_case("steamapps")
}

/// Require a nonempty, single-link manifest for this exact app ID and relative
/// library. Never read manifest contents. Unmatched IDs are skipped, never empty.
pub(super) fn verify_caches(root: &str, files: &[File], dirs: &mut Vec<(String, i64)>) -> usize {
    let manifests: HashSet<_> = files
        .iter()
        .filter(|f| f.size > 0 && f.links == Some(1))
        .filter_map(|f| {
            let (base, name) = split(&f.path);
            if !library(root, base) {
                return None;
            }
            Some((base, manifest(&name.to_ascii_lowercase())?.to_owned()))
        })
        .collect();
    let before = dirs.len();
    dirs.retain(|(path, _)| {
        let (parent, id) = split(path);
        let (base, cache) = split(parent);
        if !cache.eq_ignore_ascii_case("shadercache") {
            return true;
        }
        library(root, base) && manifests.contains(&(base, id.to_owned()))
    });
    before - dirs.len()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn match_only_specific_installer_names_and_canonical_ids() {
        for name in ["steamsetup.exe", "epicinstaller-15.1.0.msi", "steam.dmg"] {
            assert!(installer(name));
        }
        for name in [
            "steamsetup.exe.tmp",
            "steamsetup.exe.exe",
            "steamgame.exe",
            "epicinstaller-..msi",
            "setup.msi",
        ] {
            assert!(!installer(name));
        }
        for value in ["", "0", "001", "-1", "4294967296", "1/2"] {
            assert!(!app_id(value));
        }
        assert!(app_id("123"));
        assert_eq!(directory("downloads", "Thumbnails"), None);
        assert_eq!(directory("Discord", "Thumbnails"), Some(THUMBNAILS));
    }
}
