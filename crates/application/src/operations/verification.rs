//! Per-item evidence held only while the single writer is committing a transfer.
use super::*;
use std::io::Read;

pub(super) fn checksum(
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

// BTreeMap iteration fixes the order. The accompanying tree pins relative
// paths, identities, lengths, file types and link targets independently.
pub(super) struct Proof(Vec<blake3::Hash>);

impl Proof {
    pub(super) fn compare(
        n: &dyn Native,
        item: &Item,
        stage: &Path,
        tree: &Tree,
        c: &Control,
    ) -> Result<Self> {
        let source = item.source.as_ref().ok_or_else(changed)?;
        if tree.len() != item.tree.len() {
            return Err(changed());
        }
        let mut hashes = Vec::new();
        let mut a = vec![0; 256 * 1024];
        let mut b = vec![0; a.len()];
        for (rel, s) in &item.tree {
            c.checkpoint()?;
            let d = tree.get(rel).ok_or_else(changed)?;
            if d.kind != s.kind || d.target != s.target || d.id == s.id {
                return Err(changed());
            }
            if !s.kind.is_file() {
                continue;
            }
            let src = at(source, rel);
            let dst = at(stage, rel);
            if d.len != s.len || stamp(n, &src)? != *s || stamp(n, &dst)? != *d {
                return Err(changed());
            }
            let mut input = n.open_read(&src)?;
            let mut output = n.open_read(&dst)?;
            let mut hash = blake3::Hasher::new();
            let mut left = s.len;
            while left > 0 {
                c.checkpoint()?;
                let len = left.min(a.len() as u64) as usize;
                input.read_exact(&mut a[..len])?;
                output.read_exact(&mut b[..len])?;
                if a[..len] != b[..len] {
                    return Err(Error::new(ErrorKind::InvalidData, "Verification failed"));
                }
                hash.update(&a[..len]);
                left -= len as u64;
            }
            if input.read(&mut a[..1])? != 0 || output.read(&mut b[..1])? != 0 {
                return Err(changed());
            }
            hashes.push(hash.finalize());
        }
        if scan(n, source, c)? != item.tree || scan(n, stage, c)? != *tree {
            return Err(changed());
        }
        Ok(Self(hashes))
    }

    pub(super) fn check(
        &self,
        n: &dyn Native,
        root: &Path,
        tree: &Tree,
        c: &Control,
    ) -> Result<()> {
        if scan(n, root, c)? != *tree {
            return Err(changed());
        }
        let mut hashes = self.0.iter();
        let mut buf = vec![0; 256 * 1024];
        for (rel, stamp) in tree {
            if stamp.kind.is_file()
                && Some(&checksum(n, &at(root, rel), stamp, c, &mut buf)?) != hashes.next()
            {
                return Err(Error::new(ErrorKind::InvalidData, "Verification failed"));
            }
        }
        if hashes.next().is_some() || scan(n, root, c)? != *tree {
            return Err(changed());
        }
        Ok(())
    }
}
