//! Streaming archive adapter. Codecs never receive an extraction path.
mod read;
mod stage;
#[cfg(test)]
mod tests;
mod write;

use crate::{NativePlatform, from_path};
use explorer_application::{
    archives::*,
    filesystem::{FileKind, FilesystemProvider, FsMetadata, ObjectId},
    operations::Native,
    platform::Knowledge,
};
use stage::Stage;
use std::{
    cell::Cell,
    fs::{self, File},
    io::{self, Read, Seek, Write},
    path::{Path, PathBuf},
    time::Instant,
};

const STORAGE: &str = "Cannot stage or publish output. Check space, permissions and destination.";
const PASSWORD: &str = "Use a password only for ZIP or 7Z archives (up to 256 UTF-8 bytes).";
const CANCELLED: &str = "Archive operation cancelled.";
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Format {
    Zip,
    Tar,
    TarGz,
    Gzip,
    Seven,
}
impl Format {
    fn detect(name: &str) -> Result<Self> {
        let n = name.to_ascii_lowercase();
        if n.ends_with(".tar.gz") || n.ends_with(".tgz") {
            Ok(Self::TarGz)
        } else if n.ends_with(".gz") || n.ends_with(".gzip") {
            Ok(Self::Gzip)
        } else if n.ends_with(".zip") {
            Ok(Self::Zip)
        } else if n.ends_with(".tar") {
            Ok(Self::Tar)
        } else if n.ends_with(".7z") {
            Ok(Self::Seven)
        } else {
            Err("Select a ZIP, TAR, TAR.GZ, GZIP or 7Z file.")
        }
    }
    fn extension(self) -> &'static str {
        match self {
            Self::Zip => "zip",
            Self::Tar => "tar",
            Self::TarGz => "tar.gz",
            Self::Gzip => "gz",
            Self::Seven => "7z",
        }
    }
}
#[derive(Clone)]
pub struct Input {
    pub name: String,
    pub meta: FsMetadata,
}
pub struct Job<'a> {
    root: PathBuf,
    id: ObjectId,
    limits: Limits,
    password: &'a str,
    cancel: &'a dyn Fn() -> bool,
    progress: &'a dyn Fn(&str),
    start: Instant,
    last: Cell<u128>,
}
fn inspect(p: &Path) -> Result<FsMetadata> {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        if fs::symlink_metadata(p)
            .map_err(|_| CHANGED)?
            .file_attributes()
            & 0x400
            != 0
        {
            return Err(UNSAFE);
        }
    }
    let m = NativePlatform::default()
        .inspect(&from_path(p))
        .map_err(|_| CHANGED)?;
    if !matches!(m.kind, FileKind::Directory | FileKind::File)
        || m.cloud_placeholder != Knowledge::No
        || m.object_id.is_none()
    {
        return Err(UNSAFE);
    }
    Ok(m)
}
impl<'a> Job<'a> {
    pub fn new(
        root: &Path,
        id: ObjectId,
        limits: Limits,
        password: &'a str,
        cancel: &'a dyn Fn() -> bool,
        progress: &'a dyn Fn(&str),
    ) -> Result<Self> {
        if password.len() > 256 || password.contains('\0') {
            return Err(PASSWORD);
        }
        if inspect(root)?.object_id != Some(id) {
            return Err(CHANGED);
        }
        let root = fs::canonicalize(root).map_err(|_| CHANGED)?;
        let job = Self {
            root,
            id,
            limits: limits.check()?,
            password,
            cancel,
            progress,
            start: Instant::now(),
            last: Cell::new(0),
        };
        job.check_root()?;
        Ok(job)
    }
    fn check(&self) -> Result<()> {
        if (self.cancel)() {
            return Err(CANCELLED);
        }
        if self.start.elapsed().as_secs() >= self.limits.seconds {
            return Err(LIMIT);
        }
        Ok(())
    }
    fn check_root(&self) -> Result<()> {
        self.check()?;
        let meta = inspect(&self.root)?;
        if meta.kind != FileKind::Directory || meta.object_id != Some(self.id) {
            return Err(CHANGED);
        }
        Ok(())
    }
    fn tick(&self, bytes: u64) -> Result<()> {
        self.check()?;
        let now = self.start.elapsed().as_millis() + 1;
        if self.last.get() == 0 || now - self.last.get() >= 125 {
            self.last.set(now);
            (self.progress)(&format!("Processed {} KiB", bytes / 1024));
        }
        Ok(())
    }
    fn verify(&self, format: Format) -> Result<()> {
        if !self.password.is_empty() && !matches!(format, Format::Zip | Format::Seven) {
            return Err(PASSWORD);
        }
        Ok(())
    }
    fn open(&self, input: &Input, parent: ObjectId) -> Result<File> {
        self.check_root()?;
        let p = self.root.join(&input.name);
        let meta = &input.meta;
        if meta.kind != FileKind::File
            || meta.object_id.is_none_or(|id| id.volume != self.id.volume)
        {
            return Err(UNSAFE);
        }
        let f = crate::thumbnail::open_source(
            p.parent().ok_or(UNSAFE)?,
            Path::new(p.file_name().ok_or(UNSAFE)?),
            parent,
            meta.object_id.ok_or(CHANGED)?,
        )
        .map_err(|_| CHANGED)?;
        if !crate::preview::matches_snapshot(&p, &f.metadata().map_err(|_| CHANGED)?, meta) {
            return Err(CHANGED);
        }
        Ok(f)
    }
    pub fn browse(&self, source: &Input) -> Result<Catalog> {
        self.scan(source, Target::Browse)
    }
    pub fn preview(&self, source: &Input, tree: &Catalog, path: &str) -> Result<File> {
        let member = tree.get(path)?;
        if member.directory || member.size > 32 * MIB {
            return Err("Choose a file up to 32 MiB for preview.");
        }
        let mut f = tempfile::tempfile().map_err(|_| STORAGE)?;
        if &self.scan(source, Target::Preview(path, &mut f))? != tree {
            return Err(CHANGED);
        }
        f.rewind().map_err(|_| STORAGE)?;
        Ok(f)
    }
    pub fn extract(
        &self,
        source: &Input,
        tree: &Catalog,
        paths: Option<&[String]>,
        name: &str,
        keep_both: bool,
    ) -> Result<String> {
        leaf(name)?;
        if let Some(paths) = paths {
            tree.selection(paths)?
        }
        let stage = Stage::new(self)?;
        if &self.scan(source, Target::Extract(paths, &stage))? != tree {
            return Err(CHANGED);
        }
        stage.publish(self, None, name, "", keep_both)
    }
}
enum Target<'a> {
    Browse,
    Preview(&'a str, &'a mut File),
    Extract(Option<&'a [String]>, &'a Stage),
}
