//! Snapshot-based matching. Paths are always relative to the authorized source.
mod photos;
use crate::{
    filesystem::{ObjectId, Timestamp},
    search::Result,
};
pub use photos::Photo;
use std::{
    collections::{HashMap, HashSet},
    io::{Read, Seek, SeekFrom},
};

pub const LIMIT: usize = 100_000;
pub const CHANGED: &str = "File or storage changed. Scan the folder again.";
const CANCELLED: &str = "Cancelled.";
const SAMPLE: usize = 16 * 1024;
const BLOCK: usize = 256 * 1024;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct File {
    pub path: String,
    pub id: ObjectId,
    pub parent: ObjectId,
    pub size: u64,
    pub modified: Timestamp,
    pub created: Option<Timestamp>,
    pub links: Option<u64>,
    pub read_only: bool,
}
impl File {
    pub fn name(&self) -> &str {
        self.path.rsplit('/').next().unwrap_or_default()
    }
    pub fn ext(&self) -> &str {
        self.name().rsplit_once('.').map_or("", |(_, ext)| ext)
    }
    pub fn removable(&self) -> bool {
        self.links == Some(1) && !self.read_only
    }
}
pub trait Source {
    type Reader: Read + Seek;
    fn open(&self, file: &File) -> Result<Self::Reader>;
    fn check(&self, file: &File) -> Result<()>;
    fn photo(&self, file: &File, cancel: &dyn Fn() -> bool) -> Result<Option<Photo>>;
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum Kind {
    Exact,
    Similar,
    Name,
    Links,
}
#[derive(Debug)]
pub struct Group {
    pub kind: Kind,
    pub members: Vec<usize>,
    pub distance: Option<u32>,
}
#[derive(Default)]
pub struct Rules {
    pub folder: String,
    pub format: String,
    pub oldest: bool,
    pub resolution: bool,
}
impl Rules {
    fn rank(&self, file: &File, photo: Option<&Photo>) -> (bool, bool, bool, u64, i128) {
        let date =
            i128::from(file.modified.seconds) * 1_000_000_000 + i128::from(file.modified.nanos);
        (
            !file.removable(),
            !self.folder.is_empty()
                && file
                    .path
                    .strip_prefix(&self.folder)
                    .is_some_and(|s| s.starts_with('/')),
            !self.format.is_empty() && file.ext().eq_ignore_ascii_case(&self.format),
            if self.resolution {
                photo.map_or(0, |p| u64::from(p.width) * u64::from(p.height))
            } else {
                0
            },
            if self.oldest { -date } else { date },
        )
    }
}
#[derive(Default)]
pub struct Report {
    pub files: Vec<File>,
    pub groups: Vec<Group>,
    pub photos: HashMap<usize, Photo>,
    pub skipped: u64,
    pub sampled: usize,
    pub hashed: usize,
    hashes: HashMap<usize, blake3::Hash>,
}
fn checkpoint(cancel: &dyn Fn() -> bool) -> Result<()> {
    if cancel() { Err(CANCELLED) } else { Ok(()) }
}
fn read(reader: &mut impl Read, buf: &mut [u8]) -> Result<()> {
    reader.read_exact(buf).map_err(|_| CHANGED)
}
fn end(reader: &mut impl Read) -> Result<()> {
    if matches!(reader.read(&mut [0]), Ok(0)) {
        Ok(())
    } else {
        Err(CHANGED)
    }
}
pub(crate) fn fingerprint(
    source: &impl Source,
    file: &File,
    partial: bool,
    cancel: &dyn Fn() -> bool,
) -> Result<blake3::Hash> {
    let mut reader = source.open(file)?;
    let mut hash = blake3::Hasher::new();
    if partial {
        let mut buf = [0; SAMPLE];
        let n = file.size.min(SAMPLE as u64) as usize;
        read(&mut reader, &mut buf[..n])?;
        hash.update(&buf[..n]);
        let tail = (file.size - n as u64).min(SAMPLE as u64) as usize;
        if tail > 0 {
            reader
                .seek(SeekFrom::End(-(tail as i64)))
                .map_err(|_| CHANGED)?;
            read(&mut reader, &mut buf[..tail])?;
            hash.update(&buf[..tail]);
        }
    } else {
        let mut buf = vec![0; file.size.min(BLOCK as u64) as usize];
        let mut left = file.size;
        while left > 0 {
            checkpoint(cancel)?;
            let n = left.min(BLOCK as u64) as usize;
            read(&mut reader, &mut buf[..n])?;
            hash.update(&buf[..n]);
            left -= n as u64;
        }
    }
    end(&mut reader)?;
    source.check(file)?;
    Ok(hash.finalize())
}

// Different contents can occupy the same digest bucket. Compare with each
// representative so a real duplicate after a collision is still found.
fn equal(
    source: &impl Source,
    a: &File,
    b: &File,
    expected: Option<blake3::Hash>,
    cancel: &dyn Fn() -> bool,
) -> Result<bool> {
    if a.size != b.size || a.id == b.id {
        return Ok(false);
    }
    let (mut x, mut y) = (source.open(a)?, source.open(b)?);
    let mut left = a.size;
    let mut hash = blake3::Hasher::new();
    let mut first = vec![0; left.min(BLOCK as u64) as usize];
    let mut second = vec![0; first.len()];
    while left > 0 {
        checkpoint(cancel)?;
        let n = left.min(BLOCK as u64) as usize;
        read(&mut x, &mut first[..n])?;
        read(&mut y, &mut second[..n])?;
        if first[..n] != second[..n] {
            return Ok(false);
        }
        if expected.is_some() {
            hash.update(&first[..n]);
        }
        left -= n as u64;
    }
    end(&mut x)?;
    end(&mut y)?;
    source.check(a)?;
    source.check(b)?;
    checkpoint(cancel)?;
    Ok(expected.is_none_or(|digest| hash.finalize() == digest))
}
impl Report {
    /// Inventory only. No content reads or duplicate claims.
    pub fn inventory(files: Vec<File>) -> Self {
        Self {
            files,
            ..Default::default()
        }
    }

    pub fn pair(&self, group: usize, left: usize, right: usize) -> Result<(usize, usize)> {
        let g = self.groups.get(group).ok_or(CHANGED)?;
        if left == right {
            return Err(CHANGED);
        }
        Ok((
            *g.members.get(left).ok_or(CHANGED)?,
            *g.members.get(right).ok_or(CHANGED)?,
        ))
    }
    pub fn revalidate(
        &self,
        source: &impl Source,
        group: usize,
        left: usize,
        right: usize,
        cancel: &dyn Fn() -> bool,
    ) -> Result<&File> {
        let (a, b) = self.pair(group, left, right)?;
        let target = &self.files[b];
        crate::cleanup_safety::keeper(&self.files[a])?;
        crate::cleanup_safety::independent_target(target)?;
        if self.hashes.get(&a) != self.hashes.get(&b) {
            return Err(CHANGED);
        }
        if self.groups[group].kind != Kind::Exact
            || !target.removable()
            || !equal(
                source,
                &self.files[a],
                target,
                Some(*self.hashes.get(&b).ok_or(CHANGED)?),
                cancel,
            )?
        {
            return Err(CHANGED);
        }
        Ok(target)
    }
    fn group(&mut self, kind: Kind, members: Vec<usize>, distance: Option<u32>) {
        if members.len() > 1 {
            self.groups.push(Group {
                kind,
                members,
                distance,
            });
        }
    }
    fn refine(
        &mut self,
        source: &impl Source,
        buckets: Vec<Vec<usize>>,
        partial: bool,
        failed: &mut HashSet<usize>,
        cancel: &dyn Fn() -> bool,
    ) -> Result<Vec<Vec<usize>>> {
        let mut next = Vec::new();
        for bucket in buckets {
            let mut split = HashMap::<_, Vec<usize>>::new();
            for i in bucket {
                checkpoint(cancel)?;
                if partial {
                    self.sampled += 1;
                } else {
                    self.hashed += 1;
                }
                match fingerprint(source, &self.files[i], partial, cancel) {
                    Ok(key) => {
                        if !partial {
                            self.hashes.insert(i, key);
                        }
                        split.entry(key).or_default().push(i);
                    }
                    Err(_) => {
                        failed.insert(i);
                    }
                }
            }
            next.extend(split.into_values().filter(|v| v.len() > 1));
        }
        Ok(next)
    }
    fn verify(
        &mut self,
        source: &impl Source,
        bucket: Vec<usize>,
        failed: &mut HashSet<usize>,
        cancel: &dyn Fn() -> bool,
    ) -> Result<()> {
        let mut classes: Vec<Vec<usize>> = Vec::new();
        'candidate: for i in bucket {
            for class in &mut classes {
                checkpoint(cancel)?;
                match equal(source, &self.files[class[0]], &self.files[i], None, cancel) {
                    Ok(true) => {
                        class.push(i);
                        continue 'candidate;
                    }
                    Ok(false) => {}
                    Err(_) => {
                        failed.insert(i);
                        continue 'candidate;
                    }
                }
            }
            classes.push(vec![i]);
        }
        for class in classes {
            self.group(Kind::Exact, class, None);
        }
        Ok(())
    }
}

pub fn scan(
    source: &impl Source,
    mut files: Vec<File>,
    threshold: Option<u32>,
    rules: &Rules,
    cancel: &dyn Fn() -> bool,
    stage: &dyn Fn(&str),
) -> Result<Report> {
    if files.len() > LIMIT || threshold.is_some_and(|t| t > 16) {
        return Err("Invalid scan size or threshold.");
    }
    checkpoint(cancel)?;
    files.sort_unstable_by(|a, b| a.path.cmp(&b.path));
    let mut report = Report::inventory(files);
    stage("Grouping by size");
    let mut objects = HashMap::<_, Vec<usize>>::new();
    for (i, f) in report.files.iter().enumerate() {
        objects.entry(f.id).or_default().push(i);
    }
    let mut sizes = HashMap::<_, Vec<usize>>::new();
    let mut canonical = vec![0; report.files.len()];
    for paths in objects.into_values() {
        let first = paths[0];
        for &i in &paths {
            canonical[i] = first;
        }
        sizes
            .entry(report.files[first].size)
            .or_default()
            .push(first);
        report.group(Kind::Links, paths, None);
    }
    let mut failed = HashSet::new();
    stage("Sampling file ends");
    let sizes = sizes.into_values().filter(|v| v.len() > 1).collect();
    let partial = report.refine(source, sizes, true, &mut failed, cancel)?;
    stage("Hashing full contents");
    let full = report.refine(source, partial, false, &mut failed, cancel)?;
    stage("Verifying bytes");
    for bucket in full {
        report.verify(source, bucket, &mut failed, cancel)?;
    }
    let mut content = canonical.clone();
    for g in report.groups.iter().filter(|g| g.kind == Kind::Exact) {
        for &i in &g.members {
            content[i] = g.members[0];
        }
    }
    let mut names = HashMap::<String, HashMap<usize, usize>>::new();
    let mut images = Vec::new();
    let mut decoded = HashMap::<usize, usize>::new();
    stage("Comparing names and photos");
    for (i, file) in report.files.iter().enumerate() {
        checkpoint(cancel)?;
        let object = canonical[i];
        if failed.contains(&object) {
            continue;
        }
        let key = content[object];
        names
            .entry(file.name().to_lowercase())
            .or_default()
            .entry(key)
            .or_insert(i);
        if threshold.is_some() {
            // Reuse the descriptor for verified copies and hard links.
            if let Some(previous) = decoded.get(&key) {
                report.photos.insert(i, report.photos[previous].clone());
                continue;
            }
            match source.photo(file, cancel) {
                Ok(Some(photo)) => {
                    report.photos.insert(i, photo);
                    decoded.insert(key, i);
                    images.push(i);
                }
                Ok(None) => {}
                Err(_) => report.skipped += 1,
            }
        }
    }
    for name in names.into_values() {
        if name.len() > 1 {
            report.group(Kind::Name, name.into_values().collect(), None);
        }
    }
    if let Some(distance) = threshold {
        photos::matches(&mut report, images, distance, cancel)?;
    }
    report.skipped += failed.len() as u64;
    for group in &mut report.groups {
        checkpoint(cancel)?;
        group.members.sort_by_cached_key(|&i| {
            (
                group.kind == Kind::Exact
                    && crate::cleanup_safety::keeper(&report.files[i]).is_err(),
                std::cmp::Reverse(rules.rank(&report.files[i], report.photos.get(&i))),
                i,
            )
        });
    }
    report
        .groups
        .sort_unstable_by(|a, b| (a.kind, &a.members).cmp(&(b.kind, &b.members)));
    checkpoint(cancel)?;
    Ok(report)
}

#[cfg(test)]
mod tests;
