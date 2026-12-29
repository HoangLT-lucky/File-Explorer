//! A published copy is independent of the optional, separately approved Trash step.
use super::*;
use std::io::Read;

// The transfer engine completes publication before the independent checksum
// pass. An interruption in between must still appear unfinished in the journal.
struct CopyJournal<'a>(&'a mut dyn Journal);
impl Journal for CopyJournal<'_> {
    fn record(&mut self, id: &str, index: usize, phase: &str, paths: &[&Path]) -> Result<()> {
        self.0.record(
            id,
            index,
            match phase {
                "planned Copy" => "planned migration",
                "completed" => "checking published copy",
                other => other,
            },
            paths,
        )
    }
}

pub struct VerifiedCopy {
    item: Item,
    checksums: Vec<blake3::Hash>,
}

fn checksum(
    n: &dyn Native,
    path: &Path,
    expected: &Stamp,
    c: &Control,
    buf: &mut [u8],
) -> Result<blake3::Hash> {
    if stamp(n, path)? != *expected {
        return Err(changed());
    }
    let mut input = n.open_read(path)?;
    let mut remaining = expected.len;
    let mut hash = blake3::Hasher::new();
    while remaining > 0 {
        c.checkpoint()?;
        let count = remaining.min(buf.len() as u64) as usize;
        input.read_exact(&mut buf[..count])?;
        hash.update(&buf[..count]);
        remaining -= count as u64;
    }
    if input.read(&mut buf[..1])? != 0 || stamp(n, path)? != *expected {
        return Err(changed());
    }
    Ok(hash.finalize())
}

fn compare(item: &Item, n: &dyn Native, c: &Control) -> Result<Vec<blake3::Hash>> {
    item.check(n, c)?;
    let source = item.source.as_ref().ok_or_else(changed)?;
    let destination = item.dest.as_ref().ok_or_else(changed)?;
    let copied = item.prior.as_ref().ok_or_else(changed)?;
    if copied.len() != item.tree.len() {
        return Err(changed());
    }
    let mut hashes = Vec::new();
    let mut buf = vec![0; 256 * 1024];
    for (rel, s) in &item.tree {
        c.checkpoint()?;
        let d = copied.get(rel).ok_or_else(changed)?;
        if s.kind != d.kind
            || s.id == d.id
            || s.permissions != d.permissions
            || s.modified != d.modified
        {
            return Err(changed());
        }
        if s.kind.is_file() {
            let digest = checksum(n, &at(source, rel), s, c, &mut buf)?;
            if s.len != d.len || digest != checksum(n, &at(destination, rel), d, c, &mut buf)? {
                return Err(ErrorKind::InvalidData.into());
            }
            hashes.push(digest);
        }
    }
    item.check(n, c)?;
    Ok(hashes)
}

impl Plan {
    pub fn validate_migration(&self, available: u64) -> Result<()> {
        if self.action != Action::Copy || self.items.len() != 1 {
            return Err(invalid("Copy one item"));
        }
        let item = &self.items[0];
        if item.prior.is_some() {
            return Err(ErrorKind::AlreadyExists.into());
        }
        if item.tree.values().any(|s| s.kind.is_symlink()) {
            return Err(ErrorKind::Unsupported.into());
        }
        if self.transfer_bytes() > available {
            return Err(ErrorKind::StorageFull.into());
        }
        Ok(())
    }
    pub fn migrate(
        self,
        n: &dyn Native,
        j: &mut dyn Journal,
        id: &str,
        c: &Control,
        available: u64,
    ) -> Result<VerifiedCopy> {
        self.validate_migration(available)?;
        let mut item = self.items[0].clone();
        self.execute(n, &mut CopyJournal(j), id, &[], false, c)?;
        let dst = item.dest.clone().ok_or_else(changed)?;
        let result = (|| {
            item.prior = Some(scan(n, &dst, c)?);
            let checksums = compare(&item, n, c)?;
            Ok(VerifiedCopy { item, checksums })
        })();
        j.record(
            id,
            0,
            if result.is_ok() {
                "completed"
            } else {
                "stopped verification"
            },
            &[],
        )?;
        result
    }
}

impl VerifiedCopy {
    pub fn files(&self) -> usize {
        self.checksums.len()
    }
    pub fn paths(&self) -> (&Path, &Path) {
        (
            self.item.source.as_deref().unwrap(),
            self.item.dest.as_deref().unwrap(),
        )
    }
    pub fn check_sources(&self, c: &Control, check: &dyn Fn(&Path) -> Result<()>) -> Result<()> {
        for rel in self.item.tree.keys() {
            c.checkpoint()?;
            check(&at(self.paths().0, rel))?;
        }
        Ok(())
    }
    pub fn trash(
        self,
        n: &dyn Native,
        j: &mut dyn Journal,
        id: &str,
        c: &Control,
        check: &dyn Fn(&Path) -> Result<()>,
        activity: &dyn Fn() -> Result<()>,
    ) -> Result<Vec<Receipt>> {
        let mut original = self.item.clone();
        original.dest = None;
        original.dest_parent = None;
        original.prior = None;
        let plan = Plan {
            action: Action::Trash,
            items: vec![original],
        };
        plan.execute_verified_trash(n, j, id, c, &|| {
            if compare(&self.item, n, c)? != self.checksums {
                return Err(changed());
            }
            self.check_sources(c, check)?;
            self.item.check_dest(n, c)?;
            activity()?;
            c.checkpoint()
        })
    }
}
