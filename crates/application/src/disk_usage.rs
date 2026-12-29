//! Bounded, cooperative metadata-only storage analysis using the filesystem port.
use crate::{
    filesystem::{FsMetadata, display_name},
    platform::NativePath,
};
use std::collections::BTreeMap;
#[cfg(test)]
use std::sync::Arc;
#[derive(Clone, Debug)]
pub struct UsageNode {
    pub name: String,
    pub path: NativePath,
    pub parent: Option<usize>,
    pub bytes: u64,
    pub allocated: u64,
    pub unknown_allocation: u64,
    pub files: u64,
    pub directories: u64,
    pub direct_bytes: u64,
    pub children: Vec<usize>,
    pub identity: Option<crate::filesystem::ObjectId>,
}
#[derive(Clone, Debug)]
pub struct UsageFile {
    pub serial: u64,
    pub name: NativePath,
    pub parent: usize,
    pub metadata: FsMetadata,
    pub downloads: bool,
}
#[derive(Clone, Debug, Default)]
pub struct UsageResult {
    pub nodes: Vec<UsageNode>,
    pub expected_root: Option<crate::filesystem::ObjectId>,
    pub observed: u64,
    pub hard_links: u64,
    pub shared_clones: u64,
    pub unknown_identity: u64,
    pub private_bytes: u64,
    pub private_unknown: u64,
    pub permission_errors: u64,
    pub issues: Vec<String>,
    pub ages: BTreeMap<String, (u64, u64)>,
    pub options: UsageOptions,
    pub files: u64,
    pub errors: u64,
    pub excluded: u64,
    pub partial: bool,
    pub finished: bool,
    pub catalog: Vec<UsageFile>,
    pub catalog_partial: bool,
    pub catalog_bytes: usize,
    pub categories: BTreeMap<String, (u64, u64)>,
    pub exclusion_reasons: BTreeMap<String, u64>,
    pub observed_excluded_bytes: u64,
    pub started_at: i64,
    pub finished_at: Option<i64>,
}
/// Conservative exclusions; no claim of never-opened or reclaimable storage is made.
pub fn excluded_component(name: &str) -> bool {
    let lower = ascii_lower(name);
    matches!(
        lower.as_ref(),
        "system"
            | "usr"
            | "bin"
            | "sbin"
            | "dev"
            | "etc"
            | "private"
            | "var"
            | "cores"
            | ".fseventsd"
            | "windows"
            | "program files"
            | "program files (x86)"
            | "programdata"
            | "library"
            | "appdata"
            | "$recycle.bin"
            | "system volume information"
            | "recovery"
            | "node_modules"
            | "target"
            | ".git"
            | ".cache"
            | "caches"
            | ".snapshots"
            | ".trashes"
            | ".spotlight-v100"
            | "vendor"
    ) || lower.ends_with(".app")
}
pub fn join(root: &NativePath, name: &NativePath) -> Option<NativePath> {
    match (root, name) {
        (NativePath::Unix(root), NativePath::Unix(name))
            if !name.is_empty()
                && !name.contains(&0)
                && !name.contains(&b'/')
                && name != b"."
                && name != b".." =>
        {
            let mut path = root.clone();
            if !path.ends_with(b"/") {
                path.push(b'/');
            }
            path.extend(name);
            Some(NativePath::Unix(path))
        }
        (NativePath::Windows(root), NativePath::Windows(name))
            if !name.is_empty()
                && name != &[46]
                && name != &[46, 46]
                && !name.contains(&0)
                && !name.contains(&47)
                && !name.contains(&92)
                && !name.contains(&58) =>
        {
            let mut path = root.clone();
            if !path.ends_with(&[92]) {
                path.push(92);
            }
            path.extend(name);
            Some(NativePath::Windows(path))
        }
        _ => None,
    }
}
pub fn now() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs().min(i64::MAX as u64) as i64)
        .unwrap_or(0)
}
pub fn excluded_path(path: &NativePath) -> bool {
    display_name(path)
        .split(['/', '\\'])
        .any(excluded_component)
}
fn exclude(result: &mut UsageResult, reason: &str, bytes: u64) {
    result.excluded += 1;
    *result.exclusion_reasons.entry(reason.into()).or_default() += 1;
    result.observed_excluded_bytes = result.observed_excluded_bytes.saturating_add(bytes);
}
fn ascii_lower(s: &str) -> std::borrow::Cow<'_, str> {
    if s.bytes().any(|b| b.is_ascii_uppercase()) {
        s.to_ascii_lowercase().into()
    } else {
        s.into()
    }
}
pub fn category(name: &str) -> &'static str {
    match ascii_lower(name.rsplit('.').next().unwrap_or("")).as_ref() {
        "jpg" | "jpeg" | "png" | "gif" | "webp" | "heic" | "tif" | "tiff" => "Images",
        "arw" | "cr2" | "cr3" | "nef" | "dng" | "orf" | "raf" | "rw2" => "RAW photographs",
        "mp4" | "mov" | "mkv" | "avi" | "m4v" => "Video",
        "mp3" | "wav" | "flac" | "m4a" | "aiff" | "ogg" => "Audio",
        "zip" | "7z" | "rar" | "gz" | "tar" => "Archives",
        "pdf" | "doc" | "docx" | "txt" | "md" | "xlsx" | "csv" | "pptx" => "Documents",
        _ => "Other",
    }
}
pub use explorer_domain::storage::{Collection, Mutation, Record, RecordStore};
pub use explorer_domain::usage::{UsageClass, UsageEvidence};
pub fn evidence(file: &UsageFile) -> UsageEvidence {
    UsageEvidence {
        accessed: file.metadata.accessed.map(|t| t.seconds),
        modified: file.metadata.modified.map(|t| t.seconds),
        created: file.metadata.created.map(|t| t.seconds),
        ..Default::default()
    }
}
#[derive(Clone, Copy)]
pub enum UsageFilter {
    Large,
    Unused,
    Downloads,
}
#[derive(Default)]
pub struct UsageFileCriteria<'a> {
    pub query: Option<&'a str>,
    pub category: Option<&'a str>,
    pub min_bytes: Option<u64>,
}
impl UsageResult {
    pub fn file_indices(&self, filter: UsageFilter, days: u32, now: i64) -> Vec<usize> {
        self.file_indices_matching(filter, days, now, UsageFileCriteria::default())
    }
    pub fn file_indices_matching(
        &self,
        filter: UsageFilter,
        days: u32,
        now: i64,
        criteria: UsageFileCriteria<'_>,
    ) -> Vec<usize> {
        self.file_page(filter, days, now, criteria, 0..usize::MAX).0
    }
    /// Selection uses the same total order as a full sort, including equal sizes.
    pub fn file_page(
        &self,
        filter: UsageFilter,
        days: u32,
        now: i64,
        criteria: UsageFileCriteria<'_>,
        range: std::ops::Range<usize>,
    ) -> (Vec<usize>, usize) {
        let query = criteria.query.map(str::to_lowercase);
        let mut indices: Vec<_> = self
            .catalog
            .iter()
            .enumerate()
            .filter(|(_, file)| match filter {
                UsageFilter::Large => true,
                UsageFilter::Unused => {
                    evidence(file).classify(now, days) == UsageClass::InferredInactivity
                }
                UsageFilter::Downloads => {
                    file.downloads
                        && evidence(file).classify(now, days) == UsageClass::InferredInactivity
                }
            })
            .filter(|(_, file)| {
                if criteria.min_bytes.is_some_and(|minimum| {
                    file.metadata.logical_size.is_none_or(|size| size < minimum)
                }) {
                    return false;
                }
                if query.is_none() && criteria.category.is_none() {
                    return true;
                }
                let name = display_name(&file.name);
                criteria.category.is_none_or(|kind| category(&name) == kind)
                    && query
                        .as_ref()
                        .is_none_or(|q| name.to_lowercase().contains(q))
            })
            .map(|(index, _)| index)
            .collect();
        let total = indices.len();
        if range.is_empty() || range.start >= total {
            return (Vec::new(), total);
        }
        let compare = |a: &usize, b: &usize| {
            self.catalog[*b]
                .metadata
                .logical_size
                .cmp(&self.catalog[*a].metadata.logical_size)
                .then_with(|| a.cmp(b))
        };
        // Equal-size catalogs are common. Preserve their existing serial order
        // without partitioning and sorting an already ordered page.
        if indices.is_sorted_by(|a, b| compare(a, b).is_le()) {
            indices.truncate(range.end);
            indices.drain(..range.start);
            return (indices, total);
        }
        if range.end < total {
            indices.select_nth_unstable_by(range.end, compare);
            indices.truncate(range.end);
        }
        if range.start > 0 {
            indices.select_nth_unstable_by(range.start, compare);
            indices.drain(..range.start);
        }
        indices.sort_unstable_by(compare);
        (indices, total)
    }
}
pub mod growth;
mod scan;
pub use scan::{UsageOptions, UsageScan};
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn excludes_system_and_generated_names_without_excluding_personal_names() {
        for name in [
            "System",
            "WINDOWS",
            "AppData",
            "node_modules",
            "Editor.app",
            "Library",
            "Recovery",
        ] {
            assert!(excluded_component(name));
        }
        for name in [
            "Pictures",
            "Documents",
            "my-system-design",
            "appdata-notes.txt",
        ] {
            assert!(!excluded_component(name));
        }
    }
    #[test]
    fn join_preserves_bytes_and_rejects_traversal() {
        assert_eq!(
            join(
                &NativePath::Unix(b"/root".to_vec()),
                &NativePath::Unix(vec![255])
            ),
            Some(NativePath::Unix(vec![47, 114, 111, 111, 116, 47, 255]))
        );
        assert!(
            join(
                &NativePath::Unix(b"/root".to_vec()),
                &NativePath::Unix(b"../other".to_vec())
            )
            .is_none()
        );
    }
}

#[cfg(test)]
mod scan_tests {
    use super::*;
    use crate::{
        filesystem::FileKind,
        filesystem::{Observation, mock::MockFilesystem},
        jobs::{JobKind, JobManager, JobSpec},
        platform::FilePermissions,
        platform::Knowledge,
    };
    use std::time::{Duration, Instant};
    fn path(value: &str) -> NativePath {
        NativePath::Unix(value.as_bytes().to_vec())
    }
    fn meta(kind: FileKind) -> FsMetadata {
        FsMetadata {
            kind,
            logical_size: Some(10),
            allocated_size: None,
            link_count: None,
            clone_id: None,
            private_size: None,
            created: None,
            modified: Some(crate::filesystem::Timestamp {
                seconds: 1,
                nanos: 0,
            }),
            accessed: None,
            syncing: false,
            cloud_status: None,
            cloud_placeholder: Knowledge::No,
            permissions: FilePermissions {
                read_only: false,
                unix_mode: None,
                acl_present: Knowledge::Unknown,
            },
            hidden: false,
            package: Knowledge::No,
            application_bundle: Knowledge::No,
            object_id: None,
            volume_id: Some(1),
        }
    }
    fn run(root: &str, entries: Vec<Observation>) -> UsageResult {
        let mut provider = MockFilesystem::default();
        provider
            .metadata
            .insert(path(root), Ok(meta(FileKind::Directory)));
        provider
            .directories
            .insert(path(root), entries.into_iter().map(Ok).collect());
        let scan = UsageScan::new(Arc::new(provider), path(root));
        let result = scan.result.clone();
        let manager = JobManager::new(Default::default()).unwrap();
        let mut spec = JobSpec::new(JobKind::DiskUsage);
        spec.memory_bytes = 64 * 1024 * 1024;
        let id = manager.submit(spec, scan).unwrap();
        let deadline = Instant::now() + Duration::from_secs(10);
        while !manager.snapshot(id).unwrap().state.terminal() {
            assert!(Instant::now() < deadline);
            std::thread::sleep(Duration::from_millis(2));
        }
        manager.shutdown();
        result.lock().unwrap().clone()
    }
    #[test]
    fn selected_mount_replacement_fails_before_or_during_scan() {
        use crate::filesystem::{DirectoryStream, FilesystemProvider, ObjectId};
        use crate::jobs::JobState;
        use crate::platform::PlatformResult;
        use std::sync::atomic::{AtomicUsize, Ordering};
        struct ReplacedMount {
            inspections: AtomicUsize,
            replace_after: usize,
        }
        impl FilesystemProvider for ReplacedMount {
            fn inspect(&self, _: &NativePath) -> PlatformResult<FsMetadata> {
                let mut m = meta(FileKind::Directory);
                let n = self.inspections.fetch_add(1, Ordering::Relaxed);
                m.object_id = Some(ObjectId {
                    volume: 1,
                    file: if n < self.replace_after { 7 } else { 8 },
                });
                Ok(m)
            }
            fn read_directory(&self, _: &NativePath) -> PlatformResult<DirectoryStream> {
                Ok(Box::new((0..300).map(|n| {
                    Ok(Observation {
                        name: path(&format!("file-{n}")),
                        metadata: Ok(meta(FileKind::File)),
                    })
                })))
            }
        }
        for (replace_after, expected_files) in [(0, 0), (2, 256)] {
            let p = Arc::new(ReplacedMount {
                inspections: AtomicUsize::new(0),
                replace_after,
            });
            let id = ObjectId { volume: 1, file: 7 };
            let scan = UsageScan::new(p, path("/Volumes/Test")).expect_root(id);
            let result = scan.result.clone();
            let manager = JobManager::new(Default::default()).unwrap();
            let job = manager
                .submit(JobSpec::new(JobKind::DiskUsage), scan)
                .unwrap();
            let deadline = Instant::now() + Duration::from_secs(10);
            while !manager.snapshot(job).unwrap().state.terminal() {
                assert!(Instant::now() < deadline);
                std::thread::sleep(Duration::from_millis(2));
            }
            assert_eq!(manager.snapshot(job).unwrap().state, JobState::Failed);
            manager.shutdown();
            let r = result.lock().unwrap();
            assert_eq!(r.expected_root, Some(id));
            assert_eq!(r.files, expected_files);
            assert!(r.partial);
            assert!(!r.finished);
        }
    }

    #[test]
    fn explicit_system_root_cannot_bypass_exclusions() {
        let result = run(
            "/Users/person/Library",
            vec![Observation {
                name: path("secret"),
                metadata: Ok(meta(FileKind::File)),
            }],
        );
        assert_eq!(result.files, 0);
        assert!(result.partial);
        assert_eq!(result.exclusion_reasons["Protected root"], 1);
    }
    #[test]
    fn excludes_cloud_links_and_boundaries_and_preserves_evidence() {
        let mut cloud = meta(FileKind::File);
        cloud.cloud_placeholder = Knowledge::Yes;
        let mut other = meta(FileKind::File);
        other.volume_id = Some(2);
        let result = run(
            "/Users/person/Downloads",
            vec![
                Observation {
                    name: path("cloud.jpg"),
                    metadata: Ok(cloud),
                },
                Observation {
                    name: path("link"),
                    metadata: Ok(meta(FileKind::SymbolicLink)),
                },
                Observation {
                    name: path("boundary"),
                    metadata: Ok(other),
                },
                Observation {
                    name: path("personal.pdf"),
                    metadata: Ok(meta(FileKind::File)),
                },
            ],
        );
        assert_eq!(result.excluded, 3);
        assert_eq!(result.observed_excluded_bytes, 30);
        assert_eq!(result.files, 1);
        assert_eq!(result.catalog[0].metadata.accessed, None);
        assert_eq!(
            result.file_indices(UsageFilter::Downloads, 90, 2_000_000_000),
            vec![0]
        );
        assert_eq!(evidence(&result.catalog[0]).intentional_use, None);
    }
    #[test]
    fn rank_windows_match_full_sort_with_ties_and_filters() {
        let entries = (0..1025)
            .map(|i| {
                let mut file = meta(FileKind::File);
                file.logical_size = Some(i * 13 % 29);
                Observation {
                    name: path(&format!("item-{i}.jpg")),
                    metadata: Ok(file),
                }
            })
            .collect();
        let r = run("/Users/person/Downloads", entries);
        let criteria = || UsageFileCriteria {
            min_bytes: Some(3),
            ..Default::default()
        };
        let all = r.file_indices_matching(UsageFilter::Large, 90, 0, criteria());
        for start in (0..1200).step_by(128) {
            let (page, count) =
                r.file_page(UsageFilter::Large, 90, 0, criteria(), start..start + 128);
            assert_eq!(count, all.len());
            assert_eq!(page, all[start.min(count)..(start + 128).min(count)]);
        }
    }
    #[test]
    fn catalog_filters_apply_before_pagination_and_preserve_size_rank() {
        let mut entries: Vec<_> = (0..130)
            .map(|i| Observation {
                name: path(&format!("file-{i}.txt")),
                metadata: Ok(meta(FileKind::File)),
            })
            .collect();
        let mut large = meta(FileKind::File);
        large.logical_size = Some(1000);
        entries.push(Observation {
            name: path("Photo.JPG"),
            metadata: Ok(large),
        });
        let result = run("/Users/person/Downloads", entries);
        let matching = result.file_indices_matching(
            UsageFilter::Large,
            90,
            2_000_000_000,
            UsageFileCriteria {
                query: Some("PHOTO"),
                category: Some("Images"),
                min_bytes: Some(100),
            },
        );
        assert_eq!(matching.len(), 1);
        assert_eq!(display_name(&result.catalog[matching[0]].name), "Photo.JPG");
        assert!(
            result
                .file_indices_matching(
                    UsageFilter::Large,
                    90,
                    2_000_000_000,
                    UsageFileCriteria {
                        min_bytes: Some(1001),
                        ..Default::default()
                    }
                )
                .is_empty()
        );
        let docs = result.file_indices_matching(
            UsageFilter::Large,
            90,
            2_000_000_000,
            UsageFileCriteria {
                category: Some("Documents"),
                ..Default::default()
            },
        );
        assert_eq!(docs.len(), 130);
        assert_eq!(docs.into_iter().skip(128).count(), 2);
    }
    #[test]
    fn catalog_limit_does_not_corrupt_directory_totals_or_claim_complete_catalog() {
        let mut entries: Vec<_> = (0..50_001)
            .map(|i| Observation {
                name: path(&format!("file-{i}.txt")),
                metadata: Ok(meta(FileKind::File)),
            })
            .collect();
        entries
            .last_mut()
            .unwrap()
            .metadata
            .as_mut()
            .unwrap()
            .logical_size = Some(500);
        let result = run("/Users/person/Documents", entries);
        assert_eq!(
            result
                .catalog
                .iter()
                .filter(|f| f.metadata.logical_size == Some(500))
                .count(),
            1
        );
        assert_eq!(result.catalog.len(), 50_000);
        assert!(result.catalog_partial);
        assert!(!result.partial);
        assert_eq!(result.files, 50_001);
        assert_eq!(result.nodes[0].bytes, 500_500);
        assert!(result.catalog_bytes <= 32 * 1024 * 1024);
    }
    #[test]
    fn recent_access_prevents_inactivity_and_size_sort_is_stable() {
        let mut recent = meta(FileKind::File);
        recent.accessed = Some(crate::filesystem::Timestamp {
            seconds: 2_000_000_000,
            nanos: 0,
        });
        recent.logical_size = Some(99);
        let result = run(
            "/Users/person/Documents",
            vec![
                Observation {
                    name: path("old.txt"),
                    metadata: Ok(meta(FileKind::File)),
                },
                Observation {
                    name: path("recent.txt"),
                    metadata: Ok(recent),
                },
            ],
        );
        assert_eq!(
            result.file_indices(UsageFilter::Large, 90, 2_000_000_000),
            vec![1, 0]
        );
        assert_eq!(
            result.file_indices(UsageFilter::Unused, 90, 2_000_000_000),
            vec![0]
        );
    }

    #[test]
    fn clones_share_allocation_but_keep_logical_bytes_and_ages() {
        let mut m = meta(FileKind::File);
        m.link_count = Some(1);
        m.allocated_size = Some(4);
        m.private_size = Some(0);
        m.clone_id = Some(6);
        let mut unknown = m.clone();
        unknown.modified = None;
        let result = run(
            "/photos",
            vec![
                Observation {
                    name: path("a.jpg"),
                    metadata: Ok(m),
                },
                Observation {
                    name: path("b.jpg"),
                    metadata: Ok(unknown),
                },
            ],
        );
        let root = &result.nodes[0];
        assert_eq!((root.files, root.bytes, root.allocated), (2, 20, 4));
        assert_eq!(result.shared_clones, 1);
        assert_eq!(result.ages["1 year or more"], (10, 1));
        assert_eq!(result.ages["Unknown or future"], (10, 1));
        assert_eq!(result.categories["Images"], (20, 2));
        assert_eq!((result.private_unknown, result.private_bytes), (0, 0));
    }

    #[test]
    fn permission_and_disconnection_errors_keep_successful_siblings() {
        use crate::platform::{PlatformError, PlatformErrorKind};
        let mut entries: Vec<_> = (0..40)
            .map(|i| Observation {
                name: path(&format!("denied-{i}")),
                metadata: Err(PlatformError::new(
                    PlatformErrorKind::PermissionDenied,
                    "inspect",
                )),
            })
            .collect();
        entries.push(Observation {
            name: path("missing"),
            metadata: Err(PlatformError::new(
                PlatformErrorKind::Unavailable,
                "inspect",
            )),
        });
        entries.push(Observation {
            name: path("visible"),
            metadata: Ok(meta(FileKind::File)),
        });
        let result = run("/accessible", entries);
        assert!(result.partial && result.finished);
        assert_eq!(
            (result.permission_errors, result.errors, result.files),
            (40, 41, 1)
        );
        assert_eq!(result.issues.len(), 32);
        assert!(result.issues[0].contains("/accessible/denied-0"));
        assert_eq!(result.nodes[0].unknown_allocation, 1);
    }

    #[test]
    fn cancellation_preserves_progress_without_finishing_the_stream() {
        use crate::{
            filesystem::{DirectoryStream, FilesystemProvider},
            jobs::JobState,
            platform::PlatformResult,
        };
        struct Endless;
        impl FilesystemProvider for Endless {
            fn inspect(&self, _: &NativePath) -> PlatformResult<FsMetadata> {
                Ok(meta(FileKind::Directory))
            }
            fn read_directory(&self, _: &NativePath) -> PlatformResult<DirectoryStream> {
                Ok(Box::new((0u64..).map(|i| {
                    Ok(Observation {
                        name: path(&i.to_string()),
                        metadata: Ok(meta(FileKind::File)),
                    })
                })))
            }
        }
        let scan = UsageScan::new(Arc::new(Endless), path("/tree"));
        let result = scan.result.clone();
        let manager = JobManager::new(Default::default()).unwrap();
        let id = manager
            .submit(JobSpec::new(JobKind::DiskUsage), scan)
            .unwrap();
        let deadline = Instant::now() + Duration::from_secs(5);
        while manager.snapshot(id).unwrap().progress.completed < 256 {
            assert!(Instant::now() < deadline);
            std::thread::yield_now();
        }
        manager.cancel(id).unwrap();
        while !manager.snapshot(id).unwrap().state.terminal() {
            assert!(Instant::now() < deadline);
            std::thread::yield_now();
        }
        assert_eq!(manager.snapshot(id).unwrap().state, JobState::Cancelled);
        manager.shutdown();
        let r = result.lock().unwrap();
        assert!(r.files >= 256 && r.partial && !r.finished);
        assert_eq!(r.nodes[0].bytes, r.files * 10);
    }
}
