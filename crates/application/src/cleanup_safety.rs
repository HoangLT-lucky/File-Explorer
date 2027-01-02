//! Shared vetoes for recommendation-driven Trash. A successful classification
//! still requires live native checks and an explicitly confirmed plan.
use crate::{cleanup::general, duplicates::File, search::Result};

/// OS-owned maintenance data. Apply the same veto during traversal and
/// direct plan validation, including temporary copies and case variants.
pub(crate) fn maintenance_resource(name: &str) -> bool {
    let mut leaf = name;
    while let Some(stem) = leaf
        .strip_suffix(".tmp")
        .or_else(|| leaf.strip_suffix(".temp"))
    {
        leaf = stem;
    }
    matches!(
        leaf,
        "windows.old"
            | "winsxs"
            | "softwaredistribution"
            | "deliveryoptimization"
            | "installer"
            | "msocache"
            | "windowsinstaller"
            | "windowsupdate"
            | "system volume information"
            | "windowsimagebackup"
            | "filehistory"
            | "backups.backupdb"
            | "time machine"
            | "mobilebackups"
            | "restore points"
            | "system recovery"
            | "recovery"
            | "recovery hd"
            | "winre.wim"
            | "recoveryimage"
            | "hiberfil.sys"
            | "pagefile.sys"
            | "swapfile.sys"
            | "sleepimage"
            | "apfs snapshots"
            | "local snapshots"
            | "mobileasset"
            | "com.apple.timemachine.localsnapshots"
            | "macos install data"
            | "os x install data"
    )
}

pub(crate) fn developer_resource(name: &str) -> bool {
    let mut leaf = name;
    while let Some(stem) = leaf
        .strip_suffix(".tmp")
        .or_else(|| leaf.strip_suffix(".temp"))
    {
        leaf = stem;
    }
    crate::cleanup::rules::developer_directory(leaf).is_some()
        || matches!(
            leaf,
            "volumes-data"
                | "build"
                | "builds"
                | "src"
                | "source"
                | "sources"
                | "dockerfile"
                | "docker.raw"
                | "docker.qcow2"
                | "docker_data.vhdx"
                | "ext4.vhdx"
                | "gradle.properties"
                | "local.properties"
                | "gradlew"
                | "gradlew.bat"
                | "gradle-wrapper.properties"
                | "pip.conf"
                | "pip.ini"
                | "npmrc"
                | "netrc"
                | "auth.json"
                | "service-account.json"
                | "brewfile"
                | "compose.yaml"
                | "compose.yml"
                | "docker-compose.yml"
                | "docker-compose.yaml"
        )
        || leaf.ends_with(".lock")
        || leaf.ends_with(".lockfile")
        || leaf.ends_with("-lock.json")
        || leaf.ends_with("-lock.yaml")
        || leaf.rsplit_once('.').is_some_and(|(_, ext)| {
            matches!(
                ext,
                "gradle"
                    | "kts"
                    | "pyi"
                    | "pyx"
                    | "vue"
                    | "svelte"
                    | "mts"
                    | "cts"
                    | "xcconfig"
                    | "entitlements"
                    | "mobileprovision"
                    | "keystore"
                    | "vhdx"
                    | "qcow2"
            )
        })
}

pub(crate) fn sensitive(name: &str) -> bool {
    let base = name.split('.').next().unwrap_or_default();
    general::private_store(base)
        || matches!(
            base,
            "id_rsa"
                | "id_ed25519"
                | "id_dsa"
                | "id_ecdsa"
                | "secrets"
                | "credentials"
                | "passwords"
                | "tokens"
                | "logins"
                | "auth"
        )
        || matches!(name, "security" | "current" | "lock")
        || name.starts_with("manifest-")
        || name.ends_with("-wal")
        || name.ends_with("-shm")
        || name.ends_with("-journal")
        || name.split('.').any(|part| {
            matches!(
                part,
                "db" | "db3"
                    | "sqlite"
                    | "sqlite3"
                    | "mdb"
                    | "accdb"
                    | "wal"
                    | "lock"
                    | "ldb"
                    | "sst"
                    | "logins"
                    | "pem"
                    | "key"
                    | "p12"
                    | "pfx"
                    | "kdbx"
                    | "keychain"
                    | "keychain-db"
                    | "ppk"
                    | "gpg"
                    | "jks"
                    | "p8"
                    | "ovpn"
                    | "kdb"
                    | "crdownload"
                    | "part"
                    | "download"
                    | "partial"
            )
        })
}

pub(crate) fn editing_resource(name: &str) -> bool {
    let mut leaf = name;
    while let Some(stem) = leaf
        .strip_suffix(".tmp")
        .or_else(|| leaf.strip_suffix(".temp"))
    {
        leaf = stem;
    }
    crate::cleanup::rules::media_container(leaf)
        || crate::cleanup::rules::media_directory("", leaf).is_some()
        || leaf.starts_with("photoshop temp")
        || leaf.rsplit_once('.').is_some_and(|(_, ext)| {
            matches!(
                ext,
                "xmp"
                    | "aae"
                    | "dop"
                    | "lrcat"
                    | "lrcat-data"
                    | "lrdata"
                    | "lrtemplate"
                    | "xmpf"
                    | "dcp"
                    | "look"
                    | "cube"
                    | "3dl"
                    | "atn"
                    | "abr"
                    | "acv"
                    | "asl"
                    | "pat"
                    | "aco"
                    | "icc"
                    | "icm"
                    | "psd"
                    | "psb"
                    | "afphoto"
                    | "prproj"
                    | "prfpset"
                    | "aep"
                    | "aepx"
                    | "mogrt"
                    | "drp"
                    | "drt"
                    | "dra"
                    | "drx"
                    | "dctl"
                    | "fcpxml"
                    | "fcpxmld"
                    | "fcpbundle"
                    | "fcpevent"
                    | "fcpproject"
                    | "fcpcache"
                    | "cos"
                    | "comask"
                    | "cof"
                    | "cop"
                    | "cot"
                    | "costyle"
                    | "copreset"
                    | "cocatalog"
                    | "cocatalogdb"
                    | "cosessiondb"
                    | "on1"
                    | "onpreset"
                    | "onphoto"
                    | "photoslibrary"
                    | "lmnr"
                    | "luminarbackup"
                    | "luminarneo"
                    | "lhzd"
                    | "lmp"
                    | "psdt"
                    | "psdc"
                    | "sidecar"
            )
        })
}

/// Backups, dependencies and editing resources have a separate purpose.
/// Identical bytes cannot establish that these copies are interchangeable.
fn independent_resource(name: &str) -> Result<()> {
    if maintenance_resource(name) {
        return Err("Protected system data. Review in native maintenance tools");
    }
    if crate::cleanup::gaming::protected(name) {
        return Err("Protected game, meeting or messaging data");
    }
    if editing_resource(name) {
        return Err("Protected catalog, project, editing data or preset");
    }
    if developer_resource(name) {
        return Err("Protected development files. Check activity in the owning tool");
    }
    if name.split(|c: char| !c.is_alphanumeric()).any(|part| {
        matches!(
            part,
            "backup" | "backups" | "bak" | "bkp" | "snapshot" | "snapshots"
        )
    }) || matches!(name, "mobilebackup")
        || name.ends_with('~')
        || name.rsplit_once('.').is_some_and(|(_, ext)| {
            matches!(
                ext,
                "sparsebundle"
                    | "sparseimage"
                    | "vhd"
                    | "vhdx"
                    | "tib"
                    | "wim"
                    | "bkf"
                    | "vmdk"
                    | "vdi"
            )
        })
    {
        return Err("Protected backup or recovery data");
    }
    if matches!(
        name,
        "node_modules"
            | "vendor"
            | "vendors"
            | "dependencies"
            | "deps"
            | "third_party"
            | "third-party"
            | "site-packages"
            | "dist-packages"
            | "venv"
            | "pods"
            | "carthage"
            | "packages"
            | "bower_components"
            | "frameworks"
            | "deriveddata"
            | "target"
            | "package.json"
            | "package-lock.json"
            | "npm-shrinkwrap.json"
            | "pnpm-lock.yaml"
            | "yarn.lock"
            | "bun.lock"
            | "bun.lockb"
            | "cargo.lock"
            | "cargo.toml"
            | "go.mod"
            | "go.sum"
            | "composer.json"
            | "composer.lock"
            | "gemfile"
            | "gemfile.lock"
            | "podfile"
            | "podfile.lock"
            | "package.swift"
            | "package.resolved"
            | "requirements.txt"
            | "pipfile"
            | "pipfile.lock"
            | "poetry.lock"
            | "pyproject.toml"
            | "uv.lock"
            | "pom.xml"
            | "build.gradle"
            | "build.gradle.kts"
    ) || name.rsplit_once('.').is_some_and(|(_, ext)| {
        matches!(
            ext,
            "dll"
                | "so"
                | "dylib"
                | "framework"
                | "xcframework"
                | "jar"
                | "whl"
                | "nupkg"
                | "node"
                | "rlib"
                | "lib"
        )
    }) || name.contains(".so.")
    {
        return Err("Protected dependency or package manifest");
    }
    Ok(())
}

pub(crate) fn independent_target(file: &File) -> Result<()> {
    for part in file.path.split('/') {
        if part.eq_ignore_ascii_case("volumes") {
            return Err("Protected volume data");
        }
        independent_resource(&part.trim_end_matches([' ', '.']).to_lowercase())?;
    }
    Ok(())
}

pub fn keeper(file: &File) -> Result<()> {
    if file.links.is_none_or(|count| count == 0) || file.id.volume != file.parent.volume {
        return Err("Keeper identity could not be verified");
    }
    for part in file.path.split('/') {
        let name = part.trim_end_matches([' ', '.']).to_lowercase();
        independent_resource(&name)?;
        if sensitive(&name)
            || general::browser_profile(&name)
            || general::private_store(&name)
            || general::cache(&name)
            || matches!(
                name.as_str(),
                "temp" | "tmp" | "temporary files" | "log" | "logs"
            )
            || general::temporary(&name)
            || general::archived(&name)
            || name.ends_with(".log")
            || name.ends_with(".etl")
        {
            return Err("Choose a permanent working file to keep");
        }
    }
    Ok(())
}

pub fn target(file: &File) -> Result<()> {
    if !file.removable() {
        return Err("Read-only, linked or unknown link count");
    }
    if file.id.volume != file.parent.volume {
        return Err("File and parent are on different volumes");
    }
    for name in file.path.split('/') {
        component(name)?;
    }
    Ok(())
}

pub fn component(name: &str) -> Result<()> {
    let name = name.trim_end_matches([' ', '.']).to_lowercase();
    // Temporary copies inherit every veto on the original component,
    // including database sidecars and account stores. Strip in one pass.
    let mut leaf = name.as_str();
    while let Some(stem) = leaf
        .strip_suffix(".tmp")
        .or_else(|| leaf.strip_suffix(".temp"))
    {
        leaf = stem.trim_end_matches([' ', '.']);
    }
    if leaf != name {
        check_component(&name)?;
    }
    check_component(leaf)
}

fn check_component(leaf: &str) -> Result<()> {
    if leaf.is_empty() || leaf.starts_with('.') || leaf.contains(['/', '\\', ':']) {
        return Err("Uncertain or hidden path");
    }
    independent_resource(leaf)?;
    if general::private_store(leaf) || general::browser_profile(leaf) {
        return Err("Protected browser or account data");
    }
    if general::cache(leaf) {
        return Err("Manage cache data in its application");
    }
    if sensitive(leaf) {
        return Err("Protected credentials, database or incomplete download");
    }
    let ext = leaf.rsplit_once('.').map_or("", |(_, ext)| ext);
    match leaf {
        "onedrive" | "dropbox" | "icloud drive" | "google drive" | "cloudstorage"
        | "mobile documents" => return Err("Manage synchronized files in their provider"),
        "cmakelists.txt" | "makefile" | "src" | "presets" => {
            return Err("Protected source or application data");
        }
        _ => {}
    }
    if leaf.starts_with("onedrive - ") {
        return Err("Manage synchronized files in their provider");
    }
    match ext {
        "doc" | "docx" | "xlsx" | "pptx" | "odt" | "ods" | "odp" | "pages" | "numbers"
        | "keynote" | "pdf" | "rtf" => Err("Protected document"),
        "jpg" | "jpeg" | "png" | "webp" | "heic" | "heif" | "avif" | "gif" | "bmp" | "tiff"
        | "tif" | "dng" | "arw" | "cr2" | "cr3" | "nef" | "raf" | "rw2" | "orf" | "raw" | "pef"
        | "srw" | "x3f" | "mp4" | "mov" | "mkv" | "avi" | "m4v" | "webm" | "mts" | "m2ts"
        | "wmv" | "mxf" | "wav" | "aiff" | "flac" | "mp3" | "m4a" | "3fr" | "ari" | "bay"
        | "cap" | "crw" | "dcr" | "erf" | "fff" | "iiq" | "kdc" | "mef" | "mos" | "mrw" | "nrw"
        | "rwl" | "sr2" | "srf" | "braw" | "r3d" | "crm" | "cine" | "m2v" | "mpg" | "mpeg"
        | "3gp" | "vob" | "insv" | "lrv" | "exr" | "hdr" | "jxl" | "jp2" | "hif" | "dpx"
        | "tga" | "insp" => Err("Protected media. Review in its application"),
        "rs" | "c" | "h" | "cc" | "cpp" | "hpp" | "cs" | "go" | "swift" | "m" | "mm" | "py"
        | "rb" | "java" | "kt" | "js" | "jsx" | "ts" | "tsx" | "mjs" | "cjs" | "sh" | "ps1"
        | "sql" | "toml" | "xcodeproj" | "xcworkspace" => Err("Protected source or project file"),
        _ => Ok(()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn temporary_suffixes_never_turn_protected_components_into_targets() {
        for protected in [
            "account.sqlite-wal",
            "changes.db-shm",
            "Cache",
            "Profile 2",
            "Local Storage",
            "Login Data",
            "Safari",
            "OneDrive",
            "key.pem",
            "project.RS",
            "photo.nef",
            "draft.docx",
            "Cargo.toml",
            "WinSxS",
            "work~",
            "catalog.lrcat",
            "catalog.lrcat-wal",
            "catalog.lrcat-shm",
            "catalog.lrcat-journal",
            "Photoshop Temp1234",
            "session.cosessiondb",
            "shots.cocatalogdb",
            "edits.luminarneo",
            "movie.prproj",
            "grade.drp",
            "LOCK",
            "mobilebackup",
            "disk.vmdk",
        ] {
            for base in [protected.to_lowercase(), protected.to_uppercase()] {
                for padding in ["", " ", ". "] {
                    for suffix in ["", ".tmp", ".TeMp", ".tmp.TEMP", ".temp. .TMP"] {
                        let name = format!("{base}{padding}{suffix}");
                        assert!(component(&name).is_err(), "{name}");
                    }
                }
            }
        }
    }

    #[test]
    fn protected_components_are_not_generic_cleanup_targets() {
        for name in [
            "photo.NEF",
            "catalog.LRCAT-data",
            "edit.xmp",
            "key.pem",
            "Data.sqlite-WAL",
            "backup",
            "clip.mov",
            "work.RS. ",
            "cache",
            "OneDrive - Example",
            "Cargo.lock",
            "My Backups",
            "backup-2026-06.tar.gz",
            "copy.BAK.2",
            "file~",
            "vendor",
            "site-packages",
            "Package.json",
            "library.so.1",
            "framework.DLL",
            "composer.lock",
            "Third_Party",
            "Package.resolved",
            "Login Data-journal",
            "id_ed25519.tmp",
            "cookies.sqlite-shm",
            "vault.kdbx.temp",
            "draft.docx.tmp",
            "photo.NEF.tmp",
            "package-lock.json.tmp",
            "archive.zip.crdownload",
            "Local Storage",
            "IndexedDB",
            "cache2",
            "../escape",
            "",
        ] {
            assert!(component(name).is_err(), "{name}");
        }
        for name in ["work.tmp", "notes.txt", "invoice.zip", "logs"] {
            assert!(component(name).is_ok(), "{name}");
        }
    }
}
