//! Bounded, cooperative metadata-only storage analysis using the filesystem port.
use crate::{
    filesystem::{DirectoryStream, FileKind, FilesystemProvider, FsMetadata, display_name},
    jobs::{JobContext, JobError, JobTask, Progress, Step},
    platform::{Knowledge, NativePath},
};
use std::{
    collections::{BTreeMap, VecDeque},
    sync::{Arc, Mutex},
};
#[derive(Clone, Debug)]
pub struct UsageNode {
    pub name: String,
    pub path: NativePath,
    pub parent: Option<usize>,
    pub bytes: u64,
}
#[derive(Clone, Debug)]
pub struct UsageFile {
    pub name: NativePath,
    pub parent: usize,
    pub metadata: FsMetadata,
    pub downloads: bool,
}
#[derive(Clone, Debug, Default)]
pub struct UsageResult {
    pub nodes: Vec<UsageNode>,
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
    matches!(
        name.to_ascii_lowercase().as_str(),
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
    ) || name.to_ascii_lowercase().ends_with(".app")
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
pub fn category(name: &str) -> &'static str {
    match name
        .rsplit('.')
        .next()
        .unwrap_or("")
        .to_ascii_lowercase()
        .as_str()
    {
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
impl UsageResult {
    pub fn file_indices(&self, filter: UsageFilter, days: u32, now: i64) -> Vec<usize> {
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
            .map(|(index, _)| index)
            .collect();
        indices.sort_unstable_by(|a, b| {
            self.catalog[*b]
                .metadata
                .logical_size
                .cmp(&self.catalog[*a].metadata.logical_size)
                .then_with(|| a.cmp(b))
        });
        indices
    }
}
pub struct UsageScan {
    provider: Arc<dyn FilesystemProvider>,
    pub result: Arc<Mutex<UsageResult>>,
    queue: VecDeque<usize>,
    current: Option<(usize, DirectoryStream)>,
    observed: u64,
    root_volume: Option<u64>,
}
impl UsageScan {
    pub fn new(provider: Arc<dyn FilesystemProvider>, root: NativePath) -> Self {
        let result = UsageResult {
            nodes: vec![UsageNode {
                name: display_name(&root),
                path: root,
                parent: None,
                bytes: 0,
            }],
            started_at: now(),
            ..Default::default()
        };
        Self {
            provider,
            result: Arc::new(Mutex::new(result)),
            queue: VecDeque::from([0]),
            current: None,
            observed: 0,
            root_volume: None,
        }
    }
}
impl JobTask for UsageScan {
    fn step(&mut self, context: &JobContext) -> Result<Step, JobError> {
        context.checkpoint()?;
        if self.observed >= 100_000 {
            let mut result = self.result.lock().map_err(|_| JobError::Permanent)?;
            result.partial = true;
            result.finished = true;
            result.finished_at = Some(now());
            return Ok(Step::Complete);
        }
        if self.current.is_none() {
            let Some(index) = self.queue.pop_front() else {
                let mut result = self.result.lock().map_err(|_| JobError::Permanent)?;
                result.finished = true;
                result.finished_at = Some(now());
                return Ok(Step::Complete);
            };
            let root = self.result.lock().map_err(|_| JobError::Permanent)?.nodes[index]
                .path
                .clone();
            if index == 0 {
                if excluded_path(&root) {
                    let mut result = self.result.lock().map_err(|_| JobError::Permanent)?;
                    exclude(&mut result, "Protected root", 0);
                    result.partial = true;
                    return Ok(Step::Yield);
                }
                self.root_volume = self.provider.inspect(&root).ok().and_then(|m| m.volume_id);
            }
            match self.provider.read_directory(&root) {
                Ok(stream) => self.current = Some((index, stream)),
                Err(_) => {
                    let mut result = self.result.lock().map_err(|_| JobError::Permanent)?;
                    result.errors += 1;
                    result.partial = true;
                    return Ok(Step::Yield);
                }
            }
        }
        for _ in 0..256 {
            context.checkpoint()?;
            let (index, stream) = self.current.as_mut().expect("directory stream");
            let Some(entry) = stream.next() else {
                self.current = None;
                break;
            };
            self.observed += 1;
            let mut result = self.result.lock().map_err(|_| JobError::Permanent)?;
            let entry = match entry {
                Ok(entry) => entry,
                Err(_) => {
                    result.errors += 1;
                    result.partial = true;
                    continue;
                }
            };
            let meta = match entry.metadata {
                Ok(meta) => meta,
                Err(_) => {
                    result.errors += 1;
                    result.partial = true;
                    continue;
                }
            };
            let name = display_name(&entry.name);
            let reason = if excluded_component(&name) {
                Some("System, application or generated content")
            } else if meta.cloud_placeholder != Knowledge::No {
                Some("Cloud-only or unknown residency")
            } else if !matches!(meta.kind, FileKind::Directory | FileKind::File) {
                Some("Link or special file")
            } else if self.root_volume.is_some() && meta.volume_id != self.root_volume {
                Some("Filesystem boundary")
            } else {
                None
            };
            if let Some(reason) = reason {
                exclude(&mut result, reason, meta.logical_size.unwrap_or(0));
                continue;
            }
            if meta.kind == FileKind::Directory {
                if result.nodes.len() >= 2048 {
                    result.partial = true;
                    result.excluded += 1;
                    continue;
                }
                if let Some(path) = join(&result.nodes[*index].path, &entry.name) {
                    if display_name(&path).len() > 4096 {
                        result.partial = true;
                        result.excluded += 1;
                        continue;
                    }
                    let child = result.nodes.len();
                    result.nodes.push(UsageNode {
                        name,
                        path,
                        parent: Some(*index),
                        bytes: 0,
                    });
                    self.queue.push_back(child);
                } else {
                    result.errors += 1;
                    result.partial = true;
                }
            } else {
                result.files += 1;
                if meta.logical_size.is_none() {
                    result.partial = true;
                }
                let category = category(&name);
                let totals = result.categories.entry(category.into()).or_default();
                totals.0 = totals.0.saturating_add(meta.logical_size.unwrap_or(0));
                totals.1 += 1;
                let cost = std::mem::size_of::<UsageFile>()
                    + match &entry.name {
                        NativePath::Unix(v) => v.len(),
                        NativePath::Windows(v) => v.len() * 2,
                    };
                if result.catalog.len() < 50_000 && result.catalog_bytes + cost <= 32 * 1024 * 1024
                {
                    let downloads = display_name(&result.nodes[*index].path)
                        .split(['/', '\\'])
                        .any(|part| part.eq_ignore_ascii_case("downloads"));
                    result.catalog_bytes += cost;
                    result.catalog.push(UsageFile {
                        name: entry.name,
                        parent: *index,
                        metadata: meta.clone(),
                        downloads,
                    });
                } else {
                    result.catalog_partial = true;
                }
                let mut ancestor = Some(*index);
                while let Some(id) = ancestor {
                    result.nodes[id].bytes = result.nodes[id]
                        .bytes
                        .saturating_add(meta.logical_size.unwrap_or(0));
                    ancestor = result.nodes[id].parent;
                }
            }
        }
        let _ = context.report(Progress {
            completed: self.observed,
            total: None,
        });
        Ok(Step::Yield)
    }
}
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
        filesystem::{Observation, mock::MockFilesystem},
        jobs::{JobKind, JobManager, JobSpec},
        platform::FilePermissions,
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
            created: None,
            modified: Some(crate::filesystem::Timestamp {
                seconds: 1,
                nanos: 0,
            }),
            accessed: None,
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
    fn catalog_limit_does_not_corrupt_directory_totals_or_claim_complete_catalog() {
        let entries = (0..50_001)
            .map(|i| Observation {
                name: path(&format!("file-{i}.txt")),
                metadata: Ok(meta(FileKind::File)),
            })
            .collect();
        let result = run("/Users/person/Documents", entries);
        assert_eq!(result.catalog.len(), 50_000);
        assert!(result.catalog_partial);
        assert!(!result.partial);
        assert_eq!(result.files, 50_001);
        assert_eq!(result.nodes[0].bytes, 500_010);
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
}
