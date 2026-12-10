//! Bounded, cooperative metadata-only storage analysis using the filesystem port.
use crate::{
    filesystem::{DirectoryStream, FileKind, FilesystemProvider, display_name},
    jobs::{JobContext, JobError, JobTask, Progress, Step},
    platform::NativePath,
};
use std::{
    collections::VecDeque,
    sync::{Arc, Mutex},
};
#[derive(Clone, Debug)]
pub struct UsageNode {
    pub name: String,
    pub path: NativePath,
    pub parent: Option<usize>,
    pub bytes: u64,
}
#[derive(Clone, Debug, Default)]
pub struct UsageResult {
    pub nodes: Vec<UsageNode>,
    pub files: u64,
    pub errors: u64,
    pub excluded: u64,
    pub partial: bool,
    pub finished: bool,
}
/// Conservative exclusions; no claim of never-opened or reclaimable storage is made.
pub fn excluded_component(name: &str) -> bool {
    matches!(
        name.to_ascii_lowercase().as_str(),
        "system"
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
fn join(root: &NativePath, name: &NativePath) -> Option<NativePath> {
    match (root, name) {
        (NativePath::Unix(root), NativePath::Unix(name))
            if !name.contains(&b'/') && name != b"." && name != b".." =>
        {
            let mut path = root.clone();
            if !path.ends_with(b"/") {
                path.push(b'/');
            }
            path.extend(name);
            Some(NativePath::Unix(path))
        }
        (NativePath::Windows(root), NativePath::Windows(name))
            if !name.contains(&47) && !name.contains(&92) && !name.contains(&58) =>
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
            return Ok(Step::Complete);
        }
        if self.current.is_none() {
            let Some(index) = self.queue.pop_front() else {
                self.result
                    .lock()
                    .map_err(|_| JobError::Permanent)?
                    .finished = true;
                return Ok(Step::Complete);
            };
            let root = self.result.lock().map_err(|_| JobError::Permanent)?.nodes[index]
                .path
                .clone();
            if index == 0 {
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
            // Skip links, filesystem boundaries and application/system trees. Never hydrate file contents.
            if excluded_component(&name)
                || !matches!(meta.kind, FileKind::Directory | FileKind::File)
                || (self.root_volume.is_some() && meta.volume_id != self.root_volume)
            {
                result.excluded += 1;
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
