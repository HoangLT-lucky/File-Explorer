//! Blocking, single-writer file transactions. Plans and undo receipts stay in the host.
mod control;
mod migration;
pub use migration::VerifiedCopy;
mod transfer;
mod verification;
use crate::filesystem::ObjectId;
pub use control::*;
use std::{
    collections::{BTreeMap, HashSet},
    fs,
    io::{Error, ErrorKind, Result},
    path::{Path, PathBuf},
    time::SystemTime,
};
pub use transfer::{TrashBatch, TrashOutcome, stream};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Action {
    File,
    Folder,
    Copy,
    Move,
    Rename,
    Duplicate,
    Trash,
    Delete,
    Link,
    Restore,
}
#[derive(Clone, Debug)]
pub enum Choice {
    Skip,
    Replace,
    KeepBoth,
    Rename(String),
}
pub struct Decision {
    pub index: usize,
    pub choice: Choice,
    pub remaining: bool,
}
pub trait Native {
    fn check_residency(&self, _path: &Path, _metadata: &fs::Metadata) -> Result<()> {
        Ok(())
    }
    fn identity(&self, path: &Path, metadata: &fs::Metadata) -> Result<ObjectId>;
    fn exclusive(&self, from: &Path, to: &Path) -> Result<()>;
    /// Revalidate at the native handoff, after platform-specific preparation.
    fn trash_checked(
        &self,
        path: &Path,
        expected_parent: ObjectId,
        expected: ObjectId,
    ) -> Result<Option<PathBuf>>;
    fn link(&self, target: &Path, path: &Path, directory: bool) -> Result<()>;
    fn metadata(&self, from: &Path, to: &Path) -> Result<()>;
    fn copy(&self, from: &Path, to: &Path, bytes: u64, control: &Control) -> Result<()>;
    fn open_read(&self, path: &Path) -> Result<fs::File> {
        fs::File::open(path)
    }
    fn directory_link(&self, _kind: fs::FileType) -> bool {
        false
    }
    /// Adapters can pin the parent across the last identity check and unlink.
    fn remove_checked(
        &self,
        path: &Path,
        expected_parent: ObjectId,
        expected: ObjectId,
        folder: bool,
    ) -> Result<()> {
        let dir = parent(path)?;
        if self.identity(dir, &fs::symlink_metadata(dir)?)? != expected_parent
            || self.identity(path, &fs::symlink_metadata(path)?)? != expected
        {
            return Err(changed());
        }
        if folder {
            fs::remove_dir(path)
        } else {
            fs::remove_file(path)
        }
    }
    fn create_staging_dir(&self, path: &Path) -> Result<()> {
        fs::create_dir(path)
    }
}
pub trait Journal {
    fn record(&mut self, id: &str, index: usize, phase: &str, paths: &[&Path]) -> Result<()>;
}
fn invalid(message: &'static str) -> Error {
    Error::new(ErrorKind::InvalidInput, message)
}
fn changed() -> Error {
    Error::other("Source or destination changed. Refresh and plan again.")
}
pub fn leaf(name: &str) -> Result<&Path> {
    let path = Path::new(name);
    if name.is_empty()
        || name.len() > 255
        || name.chars().any(char::is_control)
        || name.contains(['/', '\\', ':', '\0'])
        || name.ends_with(['.', ' '])
        || path.file_name() != Some(name.as_ref())
    {
        return Err(invalid("Enter a single valid file name"));
    }
    let stem = name
        .split('.')
        .next()
        .unwrap_or("")
        .trim()
        .to_ascii_uppercase();
    if matches!(
        stem.as_str(),
        "CON" | "PRN" | "AUX" | "NUL" | "CONIN$" | "CONOUT$"
    ) || (stem.starts_with("COM") || stem.starts_with("LPT"))
        && stem.chars().count() == 4
        && stem
            .chars()
            .last()
            .is_some_and(|c| c.is_ascii_digit() || matches!(c, '¹' | '²' | '³'))
    {
        return Err(invalid("Reserved device name"));
    }
    Ok(path)
}
#[derive(Clone, Debug, PartialEq, Eq)]
struct Stamp {
    id: ObjectId,
    kind: fs::FileType,
    len: u64,
    modified: SystemTime,
    created: Option<SystemTime>,
    permissions: fs::Permissions,
    target: Option<PathBuf>,
}
fn stamp(n: &dyn Native, path: &Path) -> Result<Stamp> {
    let m = fs::symlink_metadata(path)?;
    if !(m.is_symlink() || m.is_file() || m.is_dir()) {
        return Err(invalid("Unsupported special file"));
    }
    n.check_residency(path, &m)?;
    Ok(Stamp {
        id: n.identity(path, &m)?,
        kind: m.file_type(),
        len: m.len(),
        modified: m.modified()?,
        created: m.created().ok(),
        permissions: m.permissions(),
        target: m.is_symlink().then(|| fs::read_link(path)).transpose()?,
    })
}
fn parent(path: &Path) -> Result<&Path> {
    path.parent()
        .ok_or_else(|| invalid("Volume roots cannot be modified"))
}
fn directory(n: &dyn Native, path: &Path) -> Result<ObjectId> {
    let s = stamp(n, path)?;
    if !s.kind.is_dir() {
        return Err(invalid("Expected a directory"));
    }
    Ok(s.id)
}
type Tree = BTreeMap<PathBuf, Stamp>;
fn scan(n: &dyn Native, root: &Path, c: &Control) -> Result<Tree> {
    let mut tree = Tree::new();
    let mut stack = vec![PathBuf::new()];
    let mut volume = None;
    let mut seen = HashSet::new();
    while let Some(rel) = stack.pop() {
        c.checkpoint()?;
        let path = at(root, &rel);
        let s = stamp(n, &path)?;
        if *volume.get_or_insert(s.id.volume) != s.id.volume
            || (s.kind.is_dir() && !seen.insert((s.id.volume, s.id.file)))
        {
            return Err(invalid("Nested mount or directory cycle"));
        }
        if s.kind.is_dir() {
            for entry in fs::read_dir(&path)? {
                c.checkpoint()?;
                if tree.len() + stack.len() >= 200_000 {
                    return Err(invalid("Plan exceeds the entry limit"));
                }
                stack.push(rel.join(entry?.file_name()));
            }
        }
        tree.insert(rel, s);
    }
    Ok(tree)
}
fn at(base: &Path, rel: &Path) -> PathBuf {
    if rel.as_os_str().is_empty() {
        base.into()
    } else {
        base.join(rel)
    }
}
fn existing(n: &dyn Native, path: &Path, c: &Control) -> Result<Option<Tree>> {
    match fs::symlink_metadata(path) {
        Ok(_) => scan(n, path, c).map(Some),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e),
    }
}
fn unique(path: &Path, reserved: &HashSet<PathBuf>) -> Result<PathBuf> {
    for i in 1..=10000 {
        let mut name = path.file_stem().ok_or_else(changed)?.to_owned();
        name.push(format!(" ({i})"));
        if let Some(ext) = path.extension() {
            name.push(".");
            name.push(ext)
        }
        let p = path.with_file_name(name);
        if !reserved.contains(&p) {
            match fs::symlink_metadata(&p) {
                Err(e) if e.kind() == ErrorKind::NotFound => return Ok(p),
                Err(e) => return Err(e),
                Ok(_) => {}
            }
        }
    }
    Err(invalid("No available name"))
}
#[derive(Clone)]
struct Item {
    source: Option<PathBuf>,
    tree: Tree,
    source_parent: Option<ObjectId>,
    dest: Option<PathBuf>,
    prior: Option<Tree>,
    dest_parent: Option<ObjectId>,
    skip: bool,
}
impl Item {
    fn transfer(&self, op: Action) -> bool {
        matches!(op, Action::Copy | Action::Duplicate)
            || op == Action::Move
                && self.source_parent.unwrap().volume != self.dest_parent.unwrap().volume
    }
    fn check(&self, n: &dyn Native, c: &Control) -> Result<()> {
        c.checkpoint()?;
        if let Some(p) = &self.source
            && (Some(directory(n, parent(p)?)?) != self.source_parent
                || scan(n, p, c)? != self.tree)
        {
            return Err(changed());
        }
        self.check_dest(n, c)
    }
    fn check_dest(&self, n: &dyn Native, c: &Control) -> Result<()> {
        if let Some(p) = &self.dest
            && (Some(directory(n, parent(p)?)?) != self.dest_parent
                || existing(n, p, c)? != self.prior)
        {
            return Err(changed());
        }
        Ok(())
    }
}
pub struct Plan {
    action: Action,
    items: Vec<Item>,
}
pub struct Receipt {
    path: PathBuf,
    original: PathBuf,
    tree: Tree,
    parent: ObjectId,
    trash: bool,
}
impl Receipt {
    pub fn restore(&self, n: &dyn Native, c: &Control) -> Result<Plan> {
        if directory(n, parent(&self.original)?)? != self.parent
            || self.original.try_exists()?
            || scan(n, &self.path, c)? != self.tree
        {
            return Err(changed());
        }
        let plan = Plan::new(
            n,
            Action::Restore,
            vec![(Some(self.path.clone()), Some(self.original.clone()))],
            c,
        )?;
        if plan.items[0].prior.is_some() || plan.items[0].tree != self.tree {
            return Err(changed());
        }
        Ok(plan)
    }
    pub fn trashed(&self) -> bool {
        self.trash
    }
}
impl Plan {
    pub fn new(
        n: &dyn Native,
        action: Action,
        pairs: Vec<(Option<PathBuf>, Option<PathBuf>)>,
        c: &Control,
    ) -> Result<Self> {
        if pairs.is_empty() || pairs.len() > 256 {
            return Err(invalid("Select 1 to 256 items"));
        }
        let mut items = Vec::new();
        let mut reserved = HashSet::new();
        let mut sources = HashSet::new();
        let mut entries = 0;
        for (source, mut dest) in pairs {
            if source.is_none() != matches!(action, Action::File | Action::Folder)
                || dest.is_none() != matches!(action, Action::Trash | Action::Delete)
            {
                return Err(invalid("Invalid operation"));
            }
            for p in source.iter().chain(dest.iter()) {
                if !p.is_absolute()
                    || p.file_name().is_none()
                    || p.components().any(|x| x == std::path::Component::ParentDir)
                {
                    return Err(invalid("Invalid path"));
                }
            }
            let mut tree = Tree::new();
            let mut source_parent = None;
            if let Some(p) = &source {
                if !sources.insert(p.clone()) {
                    return Err(invalid("Duplicate selection"));
                }
                let id = directory(n, parent(p)?)?;
                source_parent = Some(id);
                tree = scan(n, p, c)?;
                if tree[Path::new("")].id.volume != id.volume {
                    return Err(invalid("Cannot operate on mount points"));
                }
            }
            let mut prior = None;
            let mut dest_parent = None;
            if let Some(p) = &mut dest {
                if action == Action::Duplicate {
                    *p = unique(p, &reserved)?
                }
                let id = directory(n, parent(p)?)?;
                if action != Action::Link && tree.values().any(|s| s.kind.is_dir() && s.id == id) {
                    return Err(invalid("Destination is inside source"));
                }
                dest_parent = Some(id);
                if !reserved.insert(p.clone()) {
                    return Err(invalid("Duplicate destination"));
                }
                prior = existing(n, p, c)?;
                if prior
                    .as_ref()
                    .is_some_and(|t| t[Path::new("")].id.volume != id.volume)
                {
                    return Err(invalid("Cannot replace a mount point"));
                }
            }
            entries += tree.len() + prior.as_ref().map_or(0, Tree::len);
            if entries > 200_000 {
                return Err(invalid("Plan exceeds the entry limit"));
            }
            items.push(Item {
                source,
                tree,
                source_parent,
                dest,
                prior,
                dest_parent,
                skip: false,
            });
        }
        if items.iter().any(|i| {
            i.source
                .as_ref()
                .is_some_and(|p| p.ancestors().skip(1).any(|a| sources.contains(a)))
        }) {
            return Err(invalid("Overlapping sources"));
        }
        Ok(Self { action, items })
    }
    pub fn preview(&self) -> impl Iterator<Item = (Option<&Path>, Option<&Path>, bool)> {
        self.items
            .iter()
            .map(|i| (i.source.as_deref(), i.dest.as_deref(), i.prior.is_some()))
    }
    pub fn matches_selection(&self, sources: &[ObjectId], destination: ObjectId) -> bool {
        self.items
            .iter()
            .filter_map(|i| i.tree.values().next().map(|s| s.id))
            .eq(sources.iter().copied())
            && self
                .items
                .iter()
                .all(|i| i.dest_parent.is_none_or(|id| id == destination))
    }
    pub fn transfer_bytes(&self) -> u64 {
        self.items
            .iter()
            .filter(|i| i.transfer(self.action))
            .flat_map(|i| i.tree.values())
            .filter(|s| s.kind.is_file())
            .fold(0, |sum, s| sum.saturating_add(s.len))
    }
    pub fn action(&self) -> Action {
        self.action
    }
    fn resolve(&mut self, decisions: &[Decision]) -> Result<()> {
        let mut resolved = HashSet::new();
        if decisions.iter().any(|d| {
            !resolved.insert(d.index) || self.items.get(d.index).is_none_or(|i| i.prior.is_none())
        }) {
            return Err(invalid("Unexpected conflict choice"));
        }
        let mut reserved: HashSet<_> = self.items.iter().filter_map(|i| i.dest.clone()).collect();
        let mut default = None;
        let sources: Vec<_> = self
            .items
            .iter()
            .filter_map(|i| i.tree.values().next().map(|s| s.id))
            .collect();
        for (index, item) in self.items.iter_mut().enumerate() {
            let Some(prior) = &item.prior else { continue };
            let choice = if let Some(d) = decisions.iter().find(|d| d.index == index) {
                if d.remaining {
                    default = Some(&d.choice)
                }
                &d.choice
            } else {
                default.ok_or_else(|| invalid("Resolve every conflict"))?
            };
            let path = item.dest.as_mut().unwrap();
            match choice {
                Choice::Skip => {
                    item.skip = true;
                    continue;
                }
                Choice::Replace => {
                    if prior.values().any(|s| sources.contains(&s.id)) {
                        return Err(invalid("Cannot replace a selected source"));
                    }
                    continue;
                }
                Choice::KeepBoth => *path = unique(path, &reserved)?,
                Choice::Rename(name) => *path = parent(path)?.join(leaf(name)?),
            }
            if !reserved.insert(path.clone()) {
                return Err(invalid("Duplicate destination"));
            }
            item.prior = None;
        }
        Ok(())
    }
}
