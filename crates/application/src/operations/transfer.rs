use super::verification::Proof;
use super::*;
use std::{
    collections::HashMap,
    fs::File,
    io::{Read, Seek, SeekFrom, Write},
};

/// Stream into an exclusively created native handle, leaving zero chunks sparse.
pub fn stream(mut input: File, mut output: File, bytes: u64, c: &Control) -> Result<()> {
    let mut buf = vec![0; 256 * 1024];
    let mut left = bytes;
    while left > 0 {
        c.checkpoint()?;
        let len = left.min(buf.len() as u64) as usize;
        input.read_exact(&mut buf[..len])?;
        if buf[..len].iter().all(|&b| b == 0) {
            output.seek(SeekFrom::Current(len as i64))?;
        } else {
            output.write_all(&buf[..len])?
        }
        left -= len as u64;
        c.advance(len as u64, 0);
    }
    output.set_len(bytes)?;
    output.sync_all()
}
type Links = HashMap<(u64, u128, u64), (PathBuf, ObjectId)>;
fn build(n: &dyn Native, item: &Item, stage: &Path, c: &Control, links: &mut Links) -> Result<()> {
    let root = item.source.as_ref().unwrap();
    let volume = item.dest_parent.unwrap().volume;
    for (rel, s) in &item.tree {
        c.checkpoint()?;
        let src = at(root, rel);
        let dst = at(stage, rel);
        if stamp(n, &src)? != *s {
            return Err(changed());
        }
        if s.kind.is_dir() {
            n.create_staging_dir(&dst)?
        } else if let Some(target) = &s.target {
            n.link(target, &dst, n.directory_link(s.kind))?;
        } else {
            let key = (s.id.volume, s.id.file, volume);
            if let Some((other, id)) = links.get(&key) {
                if stamp(n, other)?.id != *id {
                    return Err(changed());
                }
                fs::hard_link(other, &dst)?;
                c.advance(s.len, 0);
            } else {
                n.copy(&src, &dst, s.len, c)?;
                links.insert(key, (dst.clone(), stamp(n, &dst)?.id));
            }
        }
    }
    for rel in item.tree.keys().rev() {
        c.checkpoint()?;
        n.metadata(&at(root, rel), &at(stage, rel))?;
    }
    Ok(())
}
// Never recursively delete an unexamined directory. Unexpected children make remove_dir fail.
fn remove(
    n: &dyn Native,
    root: &Path,
    tree: &Tree,
    root_parent: ObjectId,
    verified: Option<(&Path, &Tree)>,
) -> Result<()> {
    for (rel, s) in tree.iter().rev() {
        if let Some((dest, expected)) = verified
            && stamp(n, &at(dest, rel))? != expected[rel]
        {
            return Err(changed());
        }
        let path = at(root, rel);
        let now = stamp(n, &path)?;
        if now.id != s.id || (!s.kind.is_dir() && now != *s) {
            return Err(changed());
        }
        let parent_id = match rel.parent() {
            Some(parent) => tree.get(parent).ok_or_else(changed)?.id,
            None => root_parent,
        };
        n.remove_checked(&path, parent_id, s.id, s.kind.is_dir())?;
    }
    Ok(())
}
struct Transaction<'a> {
    n: &'a dyn Native,
    c: &'a Control,
    j: &'a mut dyn Journal,
    id: &'a str,
    index: usize,
    links: Links,
    before_trash: &'a dyn Fn(usize) -> Result<()>,
    outcome: TrashOutcome,
    unrecorded_receipt: Option<Receipt>,
}
impl Transaction<'_> {
    fn record(&mut self, phase: &str, paths: &[&Path]) -> Result<()> {
        self.j.record(self.id, self.index, phase, paths)
    }
    fn scratch(&self, p: &Path, role: &str) -> PathBuf {
        p.with_file_name(format!(".explorer-{}-{}-{role}", self.id, self.index))
    }
    // Rollback must never move a substituted sibling or overwrite a new entry.
    fn restore_sibling(
        &self,
        held: &Path,
        destination: &Path,
        tree: &Tree,
        expected_parent: Option<ObjectId>,
    ) -> Result<()> {
        if Some(directory(self.n, parent(held)?)?) != expected_parent
            || stamp(self.n, held)?.id != tree[Path::new("")].id
        {
            return Err(changed());
        }
        self.n.exclusive(held, destination)
    }
    fn purge(&mut self, item: &Item, verified: Option<(&Tree, &Proof)>) -> Result<()> {
        let src = item.source.as_ref().unwrap();
        let held = self.scratch(src, "source");
        self.record("removing", &[src, &held])?;
        self.c.checkpoint()?;
        // Recording can block on disk, or a pause can outlive the selection.
        if scan(self.n, src, self.c)? != item.tree
            || Some(directory(self.n, parent(src)?)?) != item.source_parent
            || stamp(self.n, src)? != item.tree[Path::new("")]
        {
            return Err(changed());
        }
        self.n.exclusive(src, &held)?;
        let check = (|| {
            self.record("quarantined", &[src, &held])?;
            if let Some((tree, proof)) = verified {
                // The journal and quarantine may have taken arbitrarily long.
                // Validate both copies before removing even the first child.
                let dst = item.dest.as_ref().unwrap();
                proof.check(self.n, &held, &item.tree, self.c)?;
                proof.check(self.n, dst, tree, self.c)?;
                if Some(directory(self.n, parent(dst)?)?) != item.dest_parent {
                    return Err(changed());
                }
            } else if scan(self.n, &held, self.c)? != item.tree {
                return Err(changed());
            }
            self.c.checkpoint()
        })();
        if let Err(e) = check {
            self.restore_sibling(&held, src, &item.tree, item.source_parent)?;
            return Err(e);
        }
        if let Err(e) = remove(
            self.n,
            &held,
            &item.tree,
            item.source_parent.unwrap(),
            item.dest.as_deref().zip(verified.map(|(tree, _)| tree)),
        ) {
            // Preserve any undeleted remainder at its original name if still free.
            self.restore_sibling(&held, src, &item.tree, item.source_parent)?;
            return Err(e);
        }
        Ok(())
    }
    fn run(&mut self, action: Action, item: &Item) -> Result<Option<Receipt>> {
        let n = self.n;
        let c = self.c;
        item.check(n, c)?;
        let src = item.source.as_deref();
        if action == Action::Delete {
            self.purge(item, None)?;
            return Ok(None);
        }
        if action == Action::Trash {
            let p = src.unwrap();
            self.record("trashing", &[p])?;
            (self.before_trash)(self.index)?;
            item.check(n, c)?;
            if Some(directory(n, parent(p)?)?) != item.source_parent
                || stamp(n, p)? != item.tree[Path::new("")]
            {
                return Err(changed());
            }
            let parent_id = item.source_parent.ok_or_else(changed)?;
            self.outcome = TrashOutcome::Uncertain;
            let location = n.trash_checked(p, parent_id, item.tree[Path::new("")].id)?;
            // A native success with a still-present source is ambiguous.
            if !matches!(fs::symlink_metadata(p),Err(e) if e.kind()==ErrorKind::NotFound) {
                return Err(changed());
            }
            self.outcome = TrashOutcome::Moved;
            if let Some(path) = location {
                let recorded = self.record("trashed", &[p, &path]);
                let receipt = scan(n, &path, c)
                    .is_ok_and(|t| t == item.tree)
                    .then(|| Receipt {
                        path,
                        original: p.into(),
                        tree: item.tree.clone(),
                        parent: parent_id,
                        trash: true,
                    });
                if let Err(error) = recorded {
                    self.unrecorded_receipt = receipt;
                    return Err(error);
                }
                return Ok(receipt);
            }
            return Ok(None);
        }
        let dst = item.dest.as_ref().unwrap();
        let stage = self.scratch(dst, "partial");
        let backup = self.scratch(dst, "previous");
        let copying = item.transfer(action);
        let direct = !copying && matches!(action, Action::Move | Action::Rename | Action::Restore);
        let publish = if direct { src.unwrap() } else { &stage };
        self.record("staging", &[publish, dst, &backup])?;
        c.checkpoint()?;
        if copying {
            build(n, item, &stage, c, &mut self.links)?;
        } else {
            match action {
                Action::File => File::create_new(&stage)?.sync_all()?,
                Action::Folder => fs::create_dir(&stage)?,
                Action::Link => {
                    n.link(src.unwrap(), &stage, item.tree[Path::new("")].kind.is_dir())?
                }
                _ => {}
            }
        }
        let expected = scan(n, publish, c)?;
        self.record("publishing", &[publish, dst, &backup])?;
        item.check(n, c)?;
        // Verify the exact staged tree after the durable intent, before
        // moving aside an existing destination or publishing any bytes.
        let proof = copying
            .then(|| Proof::compare(n, item, &stage, &expected, c))
            .transpose()?;
        if let Some(old) = &item.prior {
            if Some(directory(n, parent(dst)?)?) != item.dest_parent
                || stamp(n, dst)? != old[Path::new("")]
            {
                return Err(changed());
            }
            n.exclusive(dst, &backup)?;
            if !scan(n, &backup, c).is_ok_and(|t| t == *old) {
                self.restore_sibling(&backup, dst, old, item.dest_parent)?;
                return Err(changed());
            }
        }
        let commit = (|| {
            c.checkpoint()?;
            if scan(n, publish, c)? != expected
                || Some(directory(n, parent(dst)?)?) != item.dest_parent
                || (direct && Some(directory(n, parent(publish)?)?) != item.source_parent)
                || stamp(n, publish)? != expected[Path::new("")]
            {
                return Err(changed());
            }
            n.exclusive(publish, dst)
        })();
        if let Err(e) = commit {
            if let Some(old) = &item.prior {
                self.restore_sibling(&backup, dst, old, item.dest_parent)?
            }
            return Err(e);
        }
        self.record("published", &[dst])?;
        if let Some(proof) = &proof {
            proof.check(n, dst, &expected, c)?;
            if Some(directory(n, parent(dst)?)?) != item.dest_parent {
                return Err(changed());
            }
            for (p, _) in self.links.values_mut() {
                if let Ok(rel) = p.strip_prefix(&stage) {
                    *p = at(dst, rel)
                }
            }
            if action == Action::Move {
                self.record("verified", &[src.unwrap(), dst])?;
                self.purge(item, Some((&expected, proof)))?;
            }
        } else if scan(n, dst, c)? != expected {
            return Err(changed());
        }
        if let Some(old) = &item.prior {
            self.record("retiring previous destination", &[&backup])?;
            if let Some(proof) = &proof {
                proof.check(n, dst, &expected, c)?;
            } else if scan(n, dst, c)? != expected {
                return Err(changed());
            }
            if scan(n, &backup, c)? != *old || Some(directory(n, parent(dst)?)?) != item.dest_parent
            {
                return Err(changed());
            }
            remove(n, &backup, old, item.dest_parent.unwrap(), None)?;
        } else if direct && action != Action::Restore {
            return Ok(Some(Receipt {
                path: dst.clone(),
                original: src.unwrap().into(),
                tree: expected,
                parent: item.source_parent.unwrap(),
                trash: false,
            }));
        }
        Ok(None)
    }
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum TrashOutcome {
    NotStarted,
    Blocked,
    Uncertain,
    Moved,
}

pub struct TrashBatch {
    pub outcomes: Vec<TrashOutcome>,
    pub receipts: Vec<Receipt>,
    pub journal_incomplete: bool,
}

impl Plan {
    /// Once dispatch starts, return observed outcomes even if a later write fails.
    /// No error following the first native call may discard a successful receipt.
    pub fn execute_cleanup(
        self,
        n: &dyn Native,
        j: &mut dyn Journal,
        id: &str,
        c: &Control,
        verify: &dyn Fn(usize) -> Result<()>,
    ) -> Result<TrashBatch> {
        if self.action != Action::Trash
            || self.items.len() > crate::cleanup::MAX_PLAN
            || !id.starts_with("cleanup-")
            || id.len() > 64
            || !id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-')
        {
            return Err(changed());
        }
        for item in &self.items {
            if item.tree.len() != 1 || !item.tree[Path::new("")].kind.is_file() {
                return Err(changed());
            }
            item.check(n, c)?;
        }
        let mut tx = Transaction {
            n,
            c,
            j,
            id,
            index: 0,
            links: Links::new(),
            before_trash: verify,
            outcome: TrashOutcome::NotStarted,
            unrecorded_receipt: None,
        };
        // Persist every reviewed source before allowing the first handoff.
        for (i, item) in self.items.iter().enumerate() {
            tx.index = i;
            tx.record(
                "planned Trash",
                &[item.source.as_deref().ok_or_else(changed)?],
            )?;
        }
        let mut batch = TrashBatch {
            outcomes: vec![TrashOutcome::NotStarted; self.items.len()],
            receipts: Vec::new(),
            journal_incomplete: false,
        };
        let mut stopped = false;
        for (i, item) in self.items.iter().enumerate() {
            tx.index = i;
            let phase = if stopped {
                "not started"
            } else {
                tx.outcome = TrashOutcome::Blocked;
                let result = tx.run(Action::Trash, item);
                batch.outcomes[i] = tx.outcome;
                match result {
                    Ok(receipt) => {
                        batch.receipts.extend(receipt);
                        "completed"
                    }
                    Err(_) => {
                        stopped = true;
                        match tx.outcome {
                            TrashOutcome::Moved => {
                                batch.receipts.extend(tx.unrecorded_receipt.take());
                                batch.journal_incomplete = true;
                                "completed"
                            }
                            TrashOutcome::Uncertain => "outcome unknown",
                            _ => "stopped before Trash",
                        }
                    }
                }
            };
            if tx.record(phase, &[]).is_err() {
                batch.journal_incomplete = true;
                stopped = true;
            }
        }
        Ok(batch)
    }

    pub fn execute(
        self,
        n: &dyn Native,
        j: &mut dyn Journal,
        id: &str,
        decisions: &[Decision],
        confirmed: bool,
        c: &Control,
    ) -> Result<Vec<Receipt>> {
        self.execute_inner(n, j, id, (decisions, confirmed), c, &|_| Ok(()))
    }
    /// Run the comparison after journal writes, immediately before the final
    /// plan stamp check and native Trash call.
    pub fn execute_verified_trash(
        self,
        n: &dyn Native,
        j: &mut dyn Journal,
        id: &str,
        c: &Control,
        verify: &dyn Fn() -> Result<()>,
    ) -> Result<Vec<Receipt>> {
        if self.action != Action::Trash || self.items.len() != 1 {
            return Err(changed());
        }
        self.execute_inner(n, j, id, (&[], false), c, &|_| verify())
    }
    fn execute_inner(
        mut self,
        n: &dyn Native,
        j: &mut dyn Journal,
        id: &str,
        (decisions, confirmed): (&[Decision], bool),
        c: &Control,
        before_trash: &dyn Fn(usize) -> Result<()>,
    ) -> Result<Vec<Receipt>> {
        if id.is_empty()
            || id.len() > 64
            || !id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-')
        {
            return Err(invalid("Invalid transaction ID"));
        }
        if self.action == Action::Delete && !confirmed {
            return Err(invalid("Permanent deletion requires confirmation"));
        }
        self.resolve(decisions)?;
        let mut total = 0u64;
        for item in self.items.iter().filter(|i| !i.skip) {
            item.check(n, c)?;
            if item.transfer(self.action) {
                for s in item.tree.values().filter(|s| s.kind.is_file()) {
                    total = total
                        .checked_add(s.len)
                        .ok_or_else(|| invalid("Transfer size overflow"))?;
                }
            }
        }
        c.start(total, self.items.len());
        let mut tx = Transaction {
            before_trash,
            outcome: TrashOutcome::NotStarted,
            unrecorded_receipt: None,
            n,
            c,
            j,
            id,
            index: 0,
            links: Links::new(),
        };
        let mut receipts = Vec::new();
        for (i, item) in self.items.iter().enumerate() {
            tx.index = i;
            tx.record(
                &format!("planned {:?}", self.action),
                &item
                    .source
                    .iter()
                    .chain(item.dest.iter())
                    .map(PathBuf::as_path)
                    .collect::<Vec<_>>(),
            )?;
        }
        for (i, item) in self.items.iter().enumerate() {
            tx.index = i;
            if item.skip {
                tx.record("skipped", &[])?
            } else {
                tx.outcome = TrashOutcome::NotStarted;
                match tx.run(self.action, item) {
                    Ok(receipt) => {
                        receipts.extend(receipt);
                        tx.record("completed", &[])?
                    }
                    Err(error) => {
                        let phase = match tx.outcome {
                            TrashOutcome::Uncertain => "outcome unknown".to_owned(),
                            TrashOutcome::Moved => "Trash receipt incomplete".to_owned(),
                            _ if self.action == Action::Trash => "stopped before Trash".to_owned(),
                            _ => format!("stopped {:?}", error.kind()),
                        };
                        tx.record(&phase, &[])?;
                        for k in i + 1..self.items.len() {
                            tx.index = k;
                            tx.record("not started", &[])?
                        }
                        return Err(error);
                    }
                }
            }
            c.advance(0, 1);
        }
        Ok(receipts)
    }
}
