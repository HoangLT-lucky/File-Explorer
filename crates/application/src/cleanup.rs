//! Storage review policy. A category is evidence for display only. Only the
//! explicit indices in a fresh plan can reach the operation adapter.
use crate::{
    duplicates::{self, CHANGED, Kind, Report, Source},
    filesystem::ObjectId,
    search::Result,
};
use std::collections::{HashMap, HashSet};

pub const PAGE: usize = 32;
pub const MAX_PLAN: usize = 32;
pub const ALL: &str = "User-selected folders";
pub const COPIES: &str = "Duplicate files";
pub const EMPTY: &str = "Empty directories";
const CACHE: &str = "Application caches";
const TEMP: &str = "Temporary files";
const LOG: &str = "Logs";
const OLD: &str = "Old files";
const LARGE: &str = "Large files";
const DOWNLOADS: &str = "Downloads";
const INSTALLERS: &str = "Installers";
const ARCHIVES: &str = "Archives";
const VIDEOS: &str = "Videos";
const PHOTOS: &str = "Photos";
pub const CATEGORIES: [(&str, &str); 13] = [
    (
        ALL,
        "Review the largest items in this folder first. Categories overlap. Nothing is selected automatically.",
    ),
    (
        COPIES,
        "Compare each exact copy with its keeper. Tags, sidecars and other streams can differ.",
    ),
    (
        LARGE,
        "Check files of 100 MB or more for projects you could move to another drive.",
    ),
    (
        OLD,
        "Last modified at least 180 days ago. Older files can still be in use.",
    ),
    (
        EMPTY,
        "These directories contained no entries. Applications may rely on the folder structure.",
    ),
    (
        DOWNLOADS,
        "Check whether you saved another copy before removing a download.",
    ),
    (
        TEMP,
        "Temporary names can indicate work in progress or recovery data. Check the creating app.",
    ),
    (
        CACHE,
        "Cache folders can hold offline work. Manage them in the app that created them.",
    ),
    (LOG, "Keep diagnostic logs while investigating a problem."),
    (
        INSTALLERS,
        "Keep installers for software you cannot download again.",
    ),
    (
        ARCHIVES,
        "Check the contents and confirm you have a backup before removing an archive.",
    ),
    (
        VIDEOS,
        "Review large clips and check project references before moving originals.",
    ),
    (
        PHOTOS,
        "Check originals, edits and sidecars together. Matching previews can hide differences.",
    ),
];

fn old(modified: i64, now: i64, days: u32) -> bool {
    days == 0 || now.saturating_sub(modified) >= i64::from(days) * 86400
}
fn classify(root: &str, f: &duplicates::File, now: i64) -> Vec<&'static str> {
    let mut tags = vec![ALL];
    if f.size >= 100_000_000 {
        tags.push(LARGE);
    }
    if old(f.modified.seconds, now, 180) {
        tags.push(OLD);
    }
    let mut add = |tag| {
        if !tags.contains(&tag) {
            tags.push(tag)
        }
    };
    for part in root
        .split('/')
        .chain(f.path.rsplit_once('/').map_or("", |p| p.0).split('/'))
    {
        match part.to_ascii_lowercase().as_str() {
            "downloads" => add(DOWNLOADS),
            "temp" | "tmp" | "temporary files" => add(TEMP),
            "cache" | "caches" | "code cache" | "gpucache" | "cachedata" => add(CACHE),
            "log" | "logs" => add(LOG),
            _ => {}
        }
    }
    match f.ext().to_ascii_lowercase().as_str() {
        "tmp" | "temp" | "part" | "crdownload" => add(TEMP),
        "log" | "etl" => add(LOG),
        "dmg" | "pkg" | "mpkg" | "msi" | "msix" | "appx" | "exe" => add(INSTALLERS),
        "zip" | "7z" | "rar" | "tar" | "tgz" | "gz" | "bz2" | "xz" | "zst" | "iso" => add(ARCHIVES),
        "mp4" | "mov" | "mkv" | "avi" | "m4v" | "webm" | "mts" | "wmv" | "mxf" => add(VIDEOS),
        "jpeg" | "jpg" | "png" | "heic" | "heif" | "avif" | "webp" | "gif" | "bmp" | "tiff"
        | "tif" | "dng" | "arw" | "cr2" | "cr3" | "nef" | "raf" | "rw2" | "orf" | "raw" => {
            add(PHOTOS)
        }
        _ => {}
    }
    tags
}

pub struct Row {
    pub tags: Vec<&'static str>,
    pub modified: i64,
    pub caution: bool,
    pub selectable: bool,
    pub reason: &'static str,
    pub allocation: Option<u64>,
    // Position zero is always retained, across every category and page.
    exact: Option<(usize, usize)>,
}

pub struct Analysis {
    pub report: Report,
    pub empty: Vec<(String, i64)>,
    pub rows: Vec<Row>,
    pub logical: u128,
    pub groups: usize,
    order: Vec<usize>,
    now: i64,
}
pub struct Selection {
    pub index: usize,
    digest: Option<blake3::Hash>,
}
impl Analysis {
    pub fn new(
        mut report: Report,
        empty: Vec<(String, i64)>,
        allocation: HashMap<ObjectId, Option<u64>>,
        root: &str,
        now: i64,
    ) -> Self {
        let tags: Vec<_> = report
            .files
            .iter()
            .map(|f| classify(root, f, now))
            .collect();
        let mut exact = vec![None; report.files.len()];
        let mut groups = 0;
        for (g, group) in report
            .groups
            .iter_mut()
            .enumerate()
            .filter(|(_, g)| g.kind == Kind::Exact)
        {
            groups += 1;
            // Never rely on a disposable cache, temporary file or log as the
            // only retained copy of an otherwise ordinary user file.
            if let Some(stable) = group
                .members
                .iter()
                .position(|&i| !tags[i].iter().any(|&t| matches!(t, CACHE | TEMP | LOG)))
            {
                group.members.swap(0, stable);
            }
            for (pos, &i) in group.members.iter().enumerate() {
                exact[i] = Some((g, pos));
            }
        }
        let mut logical = 0;
        let mut seen = HashSet::new();
        let mut rows = Vec::new();
        for (i, (f, mut tags)) in report.files.iter().zip(tags).enumerate() {
            if seen.insert(f.id) {
                logical += u128::from(f.size);
            }
            if exact[i].is_some() {
                tags.push(COPIES);
            }
            let (selectable, caution, reason) = if !f.removable() {
                (false, true, "Read-only, linked or unknown link count")
            } else if tags.contains(&CACHE) {
                (false, true, "Manage cache data in its application")
            } else if matches!(exact[i], Some((_, 0))) {
                (
                    false,
                    tags.contains(&TEMP) || tags.contains(&LOG),
                    "Keeper for identical copies",
                )
            } else if tags.contains(&TEMP) || tags.contains(&LOG) {
                (true, true, "May contain active work or diagnostics")
            } else if exact[i].is_some() {
                (true, false, "Verified copy with a retained keeper")
            } else {
                (true, true, "No verified keeper. Check your backup")
            };
            rows.push(Row {
                tags,
                modified: f.modified.seconds,
                selectable,
                caution,
                reason,
                allocation: allocation.get(&f.id).copied().flatten(),
                exact: exact[i],
            });
        }
        rows.extend(empty.iter().map(|&(_, modified)| Row {
            tags: vec![ALL, EMPTY],
            modified,
            caution: false,
            selectable: false,
            reason: "Empty at scan time. Folder removal is disabled",
            allocation: None,
            exact: None,
        }));
        let mut order: Vec<_> = (0..rows.len()).collect();
        order.sort_by_key(|&i| std::cmp::Reverse(report.files.get(i).map(|f| f.size)));
        Self {
            report,
            empty,
            rows,
            groups,
            logical,
            order,
            now,
        }
    }
    pub fn keeper(&self, i: usize) -> Option<&duplicates::File> {
        let (g, pos) = self.rows[i].exact?;
        (pos != 0).then(|| &self.report.files[self.report.groups[g].members[0]])
    }
    pub fn filtered(&self, days: u32) -> impl Iterator<Item = usize> + '_ {
        self.order
            .iter()
            .copied()
            .filter(move |&i| old(self.rows[i].modified, self.now, days))
    }
    pub fn estimate(&self, indices: impl Iterator<Item = usize>) -> Option<u128> {
        indices
            .filter(|&i| self.rows[i].selectable)
            .map(|i| self.rows[i].allocation.map(u128::from))
            .sum()
    }
    pub fn plan(
        &self,
        source: &impl Source,
        indices: &[usize],
        cancel: &dyn Fn() -> bool,
    ) -> Result<Vec<Selection>> {
        let mut seen = HashSet::new();
        if indices.is_empty()
            || indices.len() > MAX_PLAN
            || indices
                .iter()
                .any(|&i| !seen.insert(i) || !self.rows.get(i).is_some_and(|r| r.selectable))
        {
            return Err("Choose 1–32 distinct, eligible files.");
        }
        indices
            .iter()
            .map(|&index| {
                if cancel() {
                    return Err("Cancelled.");
                }
                let digest = if let Some((g, pos)) = self.rows[index].exact {
                    self.report.revalidate(source, g, 0, pos, cancel)?;
                    None
                } else {
                    Some(duplicates::fingerprint(
                        source,
                        &self.report.files[index],
                        false,
                        cancel,
                    )?)
                };
                Ok(Selection { index, digest })
            })
            .collect()
    }
    pub fn verify(
        &self,
        source: &impl Source,
        item: &Selection,
        cancel: &dyn Fn() -> bool,
    ) -> Result<()> {
        if cancel() {
            return Err("Cancelled.");
        }
        let i = item.index;
        if let Some((g, pos)) = self.rows[i].exact {
            self.report.revalidate(source, g, 0, pos, cancel)?;
        } else if Some(duplicates::fingerprint(
            source,
            &self.report.files[i],
            false,
            cancel,
        )?) != item.digest
        {
            return Err(CHANGED);
        }
        if cancel() {
            return Err("Cancelled.");
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        duplicates::{File, Group},
        filesystem::Timestamp,
    };

    fn analysis(paths: &[&str], allocation: Option<u64>) -> Analysis {
        let mut report = Report::default();
        let mut sizes = HashMap::new();
        for (i, path) in paths.iter().enumerate() {
            let id = ObjectId {
                volume: 1,
                file: i as u128,
            };
            report.files.push(File {
                path: path.to_string(),
                id,
                parent: ObjectId {
                    volume: 1,
                    file: 42,
                },
                size: 100_000_000,
                modified: Timestamp {
                    seconds: 0,
                    nanos: 0,
                },
                created: None,
                links: Some(1),
                read_only: false,
            });
            sizes.insert(id, allocation);
        }
        report.groups.push(Group {
            kind: Kind::Exact,
            members: (0..paths.len()).collect(),
            distance: None,
        });
        Analysis::new(report, vec![], sizes, "Downloads", 180 * 86400)
    }
    #[test]
    fn ordinary_original_is_retained_ahead_of_disposable_copies() {
        let a = analysis(&["Cache/a", "b.tmp", "Logs/c", "photo.jpg"], Some(512));
        assert!(!a.rows[0].selectable && !a.rows[3].selectable);
        assert!(a.rows[1].caution && a.rows[2].caution);
        for i in 0..3 {
            assert_eq!(a.keeper(i).unwrap().path, "photo.jpg");
        }
    }
    #[test]
    fn overlapping_categories_count_allocations_once_and_unknown_stays_unknown() {
        let files = ["a.zip", "b.zip", "c.zip"];
        let a = analysis(&files, Some(4096));
        for tag in [ALL, LARGE, OLD, DOWNLOADS, ARCHIVES, COPIES] {
            assert!(a.rows[1].tags.contains(&tag));
        }
        assert_eq!(a.estimate(a.filtered(180)), Some(8192));
        assert_eq!(a.estimate(a.filtered(181)), Some(0));
        assert_eq!(a.logical, 300_000_000);
        let b = analysis(&files, None);
        assert_eq!(b.estimate(b.filtered(0)), None);
    }
}
