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
pub mod activity;
pub mod gaming;
pub mod general;
pub mod recovery;
pub mod rules;

fn old(modified: i64, now: i64, days: u32) -> bool {
    days == 0 || now.saturating_sub(modified) >= i64::from(days) * 86400
}
pub struct Row {
    pub tags: Vec<&'static str>,
    pub modified: i64,
    pub caution: bool,
    pub selectable: bool,
    pub metadata_only: bool,
    pub reason: &'static str,
    pub allocation: Option<u64>,
    // Position zero is always retained, across every category and page.
    exact: Option<(usize, usize)>,
}

pub struct Analysis {
    pub report: Report,
    pub directories: Vec<(String, i64)>,
    pub rows: Vec<Row>,
    pub logical: u128,
    pub groups: usize,
    order: Vec<usize>,
    ranked: bool,
    now: i64,
}
pub struct Selection {
    pub index: usize,
    digest: Option<blake3::Hash>,
}
impl Analysis {
    pub fn new(
        mut report: Report,
        mut directories: Vec<(String, i64)>,
        allocation: HashMap<ObjectId, Option<u64>>,
        root: &str,
        now: i64,
    ) -> Self {
        report.skipped += gaming::verify_caches(root, &report.files, &mut directories) as u64;
        let tags: Vec<_> = report
            .files
            .iter()
            .map(|f| rules::classify(root, f, now))
            .collect();
        let browser = general::cache_entries(&report.files, root);
        let mut exact = vec![None; report.files.len()];
        let mut groups = 0;
        let mut no_keeper = HashSet::new();
        for (g, group) in report
            .groups
            .iter_mut()
            .enumerate()
            .filter(|(_, g)| g.kind == Kind::Exact)
        {
            groups += 1;
            // Never rely on a disposable cache, temporary file or log as the
            // only retained copy of an otherwise ordinary user file.
            if let Some(stable) = group.members.iter().position(|&i| {
                crate::cleanup_safety::keeper(&report.files[i]).is_ok()
                    && !tags[i].iter().any(|&t| matches!(t, CACHE | TEMP | LOG))
            }) {
                group.members.swap(0, stable);
            } else {
                no_keeper.insert(g);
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
            if browser.contains(&i) {
                tags.push(general::BROWSER);
            }
            if exact[i].is_some() {
                tags.push(COPIES);
            }
            let metadata_only = general::metadata_only(root, f);
            let (selectable, caution, reason) = if tags.contains(&gaming::INSTALLERS) {
                (
                    false,
                    true,
                    "Unverified launcher installer. Keep until a replacement is confirmed",
                )
            } else if browser.contains(&i) {
                (
                    false,
                    true,
                    "Cache index and entry layout match. Clear cached files in the browser",
                )
            } else if let Err(reason) = crate::cleanup_safety::target(f) {
                (false, true, reason)
            } else if metadata_only {
                (false, true, "Protected application data. Metadata only")
            } else if let Err(reason) = general::retention(f, now) {
                (false, true, reason)
            } else if tags.contains(&CACHE) {
                (false, true, "Manage cache data in its application")
            } else if exact[i].is_some_and(|(g, _)| no_keeper.contains(&g)) {
                (false, true, "No independent working copy to keep")
            } else if matches!(exact[i], Some((_, 0))) {
                (
                    false,
                    tags.contains(&TEMP) || tags.contains(&LOG),
                    "Keeper for identical copies",
                )
            } else if tags.contains(&general::EXPIRED) {
                (
                    true,
                    true,
                    "30 days without changes. Check for recovery data",
                )
            } else if tags.contains(&general::ROTATED) {
                (true, true, "Archived log. Check diagnostic retention needs")
            } else if tags.contains(&TEMP) || tags.contains(&LOG) {
                (true, true, "May contain active work or diagnostics")
            } else if tags.contains(&INSTALLERS) {
                (
                    true,
                    true,
                    "Installer or executable. Confirm a trusted replacement is available",
                )
            } else if exact[i].is_some() {
                (true, false, "Verified copy with a retained keeper")
            } else {
                (
                    true,
                    true,
                    if tags.contains(&DOWNLOADS) {
                        "Download may be unique. Check your backup"
                    } else {
                        "No verified keeper. Check your backup"
                    },
                )
            };
            rows.push(Row {
                tags,
                modified: f.modified.seconds,
                selectable,
                metadata_only,
                caution,
                reason,
                allocation: allocation.get(&f.id).copied().flatten(),
                exact: exact[i].filter(|(g, _)| !no_keeper.contains(g)),
            });
        }
        rows.extend(directories.iter().map(|(path, modified)| {
            let modified = *modified;
            let (base, name) = path.rsplit_once('/').unwrap_or((root, path.as_str()));
            let parent = base.rsplit('/').next().unwrap_or_default();
            let hint = gaming::directory(parent, name)
                .map(|tag| {
                    (
                        tag,
                        match tag {
                            gaming::SHADERS => {
                                "Steam app ID matches a local manifest. Review in Steam"
                            }
                            gaming::MEETINGS => "Recording may be local only. Verify a backup",
                            _ => "Keep messages and offline attachments in the app",
                        },
                    )
                })
                .or_else(|| {
                    rules::developer_directory(name)
                        .map(|tool| (tool, rules::developer_activity(modified, now)))
                })
                .or_else(|| {
                    rules::media_directory(parent, name).map(|tool| {
                        (
                            tool,
                            "Possible previews or editing data. Review in the editor",
                        )
                    })
                });
            if let Some((tool, reason)) = hint {
                return Row {
                    tags: vec![ALL, tool],
                    modified,
                    caution: true,
                    selectable: false,
                    metadata_only: true,
                    reason,
                    allocation: None,
                    exact: None,
                };
            }
            Row {
                tags: vec![ALL, EMPTY],
                modified,
                caution: false,
                selectable: false,
                metadata_only: true,
                reason: "Empty at scan time. Folder removal is disabled",
                allocation: None,
                exact: None,
            }
        }));
        let mut order: Vec<_> = (0..rows.len()).collect();
        order.sort_by_key(|&i| std::cmp::Reverse(report.files.get(i).map(|f| f.size)));
        Self {
            report,
            directories,
            rows,
            groups,
            logical,
            order,
            ranked: false,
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
    fn general_retention_boundary_and_rotated_names() {
        let mut file = analysis(&["draft.tmp", "copy"], None)
            .report
            .files
            .remove(0);
        let cutoff = 30 * 86400;
        for (name, tag) in [
            ("draft.TmP", general::EXPIRED),
            ("error.LOG.3.gz", general::ROTATED),
            ("service.log.xz", general::ROTATED),
        ] {
            file.path = name.into();
            assert!(!rules::classify("", &file, cutoff - 1).contains(&tag));
            assert!(general::retention(&file, cutoff - 1).is_err());
            assert!(rules::classify("", &file, cutoff).contains(&tag));
            assert!(general::retention(&file, cutoff).is_ok());
        }
        for name in [
            "current.log",
            "current.log.0",
            "project.log.docx",
            "a.log.1.tmp",
            "current.etl",
        ] {
            file.path = name.into();
            assert!(!general::archived(name));
            assert!(general::retention(&file, cutoff).is_err());
        }
    }
    #[test]
    fn name_hints_are_distinct_from_size_age_and_verified_matches() {
        let mut file = analysis(&["Logs/CACHE/LOGS/draft.LOG", "copy"], None)
            .report
            .files
            .remove(0);
        let cutoff = 180 * 86400;
        file.size = 99_999_999;
        assert_eq!(
            rules::classify("/Downloads", &file, cutoff - 1),
            [ALL, DOWNLOADS, LOG, CACHE]
        );
        file.size += 1;
        assert_eq!(
            rules::classify("/Downloads", &file, cutoff),
            [ALL, LARGE, OLD, DOWNLOADS, LOG, CACHE]
        );
        file.path = "NotDownloads/Copy.TmP".into();
        assert_eq!(
            rules::classify("/Downloads-old", &file, -1),
            [ALL, LARGE, TEMP]
        );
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
    #[test]
    fn recovery_vetoes_precede_ranking_and_unknowns_stay_unknown() {
        let mut a = analysis(
            &[
                "keeper.txt",
                "active.txt",
                "a.txt",
                "b.txt",
                "old.tmp",
                "zero.txt",
                "Volumes/copy.txt",
                "private.jpg",
            ],
            Some(4096),
        );
        a.rows[1].allocation = Some(u64::MAX);
        a.rows[3].allocation = None;
        a.rows[4].allocation = Some(1 << 40);
        a.rows[5].allocation = Some(0);
        let mut checked = 0;
        a.rank_recovery(
            |f, keeper| {
                checked += 1;
                assert_eq!(keeper.unwrap().path, "keeper.txt");
                if f.path == "active.txt" {
                    Err("busy")
                } else {
                    Ok(())
                }
            },
            &|| false,
        )
        .unwrap();
        assert_eq!(checked, 4);
        assert_eq!(a.filtered(0).collect::<Vec<_>>(), [2, 3, 4]);
        assert!(!a.rows[1].selectable && !a.rows[5].selectable && !a.rows[6].selectable);
        assert_eq!(a.estimate(a.filtered(0)), None);
        assert!(a.recovery_factors(1).is_none());
        assert_eq!(
            a.recovery_factors(2).unwrap().verification_bytes,
            200_000_000
        );
    }
    #[test]
    fn recovery_ranks_allocation_then_rebuild_activity_and_work_within_risk() {
        let mut a = analysis(
            &[
                "keeper", "newer", "smaller", "larger", "recent", "restore", "unique",
            ],
            Some(4096),
        );
        a.rows[1].modified = a.now - 86400;
        a.report.files[2].size = 400;
        a.rows[2].modified = a.now - 50 * 86400;
        a.rows[3].allocation = Some(8192);
        a.rows[4].modified = a.now - 60 * 86400;
        a.rows[5].caution = true;
        a.rows[6].exact = None;
        a.rows[6].caution = true;
        a.report.files[6].size = 1;
        a.rank_recovery(|_, _| Ok(()), &|| false).unwrap();
        assert_eq!(a.filtered(0).collect::<Vec<_>>(), [3, 2, 4, 1, 5, 6]);
        assert_eq!(a.recovery_factors(6).unwrap().rebuild, "Backup required");
        assert_eq!(a.recovery_factors(6).unwrap().verification_bytes, 1);
    }
    #[test]
    fn recovery_is_cancellable_and_does_not_publish_partial_ranks() {
        let mut a = analysis(&["keeper", "one", "two"], Some(1));
        assert!(a.rank_recovery(|_, _| Ok(()), &|| true).is_err());
        assert!(a.recovery_factors(1).is_none());
    }
}
