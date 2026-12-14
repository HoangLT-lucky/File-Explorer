//! Read-only virtual tree. Only validated member names from a decoder enter this namespace.
use std::collections::{BTreeMap, HashSet};
use unicode_normalization::UnicodeNormalization;

pub type Result<T> = std::result::Result<T, &'static str>;
pub const LIMIT: &str =
    "Archive limit exceeded. Check entry, depth, byte, time and expansion limits.";
pub const INVALID: &str = "Damaged or unsupported archive. For encrypted files check the password.";
pub const UNSAFE: &str = "Unsafe, ambiguous or unsupported archive entry.";
pub const CHANGED: &str = "Source changed or expired. Refresh and open it again.";
pub const MIB: u64 = 1 << 20;

#[derive(Clone, Copy, Debug)]
pub struct Limits {
    pub entries: usize,
    pub depth: usize,
    pub member: u64,
    pub total: u64,
    pub ratio: u64,
    pub seconds: u64,
}
impl Limits {
    pub fn check(self) -> Result<Self> {
        if !(1..=20_000).contains(&self.entries)
            || !(1..=64).contains(&self.depth)
            || !(1..=2048 * MIB).contains(&self.total)
            || !(1..=self.total).contains(&self.member)
            || !(1..=2000).contains(&self.ratio)
            || !(1..=1800).contains(&self.seconds)
        {
            return Err(LIMIT);
        }
        Ok(self)
    }
    pub fn capacity(self, packed: u64) -> u64 {
        self.total.min(packed.saturating_mul(self.ratio))
    }
}
pub fn leaf(name: &str) -> Result<()> {
    crate::operations::leaf(name).map_err(|_| UNSAFE)?;
    if name.contains(['<', '>', '"', '|', '?', '*', '\u{fffd}'])
        || name
            .chars()
            .any(|c| matches!(c, '\u{202a}'..='\u{202e}'|'\u{2066}'..='\u{2069}'))
    {
        return Err(UNSAFE);
    }
    Ok(())
}
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Member {
    pub directory: bool,
    pub size: u64,
    explicit: bool,
    digest: Option<blake3::Hash>,
}
#[derive(Default, Debug, PartialEq, Eq)]
pub struct Catalog {
    nodes: BTreeMap<String, Member>,
    aliases: HashSet<String>,
    names: usize,
    count: usize,
    pub total: u64,
}
impl Catalog {
    pub fn get(&self, path: &str) -> Result<&Member> {
        self.nodes.get(path).ok_or(CHANGED)
    }
    pub fn children(&self, parent: &str) -> Result<impl Iterator<Item = (&String, &Member)>> {
        if !parent.is_empty() && !self.get(parent)?.directory {
            return Err(CHANGED);
        }
        Ok(self
            .nodes
            .iter()
            .filter(move |(path, _)| path.rsplit_once('/').map_or("", |x| x.0) == parent))
    }
    pub fn selection(&self, paths: &[String]) -> Result<()> {
        if paths.is_empty() || paths.len() > 256 {
            return Err(LIMIT);
        }
        for path in paths {
            self.get(path)?;
        }
        Ok(())
    }
    pub fn insert(&mut self, path: &str, directory: bool, size: u64, limits: Limits) -> Result<()> {
        self.count += 1;
        if self.count > limits.entries
            || path.len() > 1024
            || path.split('/').count() > limits.depth
            || size > limits.member
            || size > limits.total - self.total
        {
            return Err(LIMIT);
        }
        if directory && size != 0 {
            return Err(UNSAFE);
        }
        self.total += size;
        let mut prefix = String::new();
        for part in path.split('/') {
            leaf(part)?;
            if !prefix.is_empty() {
                prefix.push('/')
            }
            prefix.push_str(part);
            let last = prefix == path;
            let dir = !last || directory;
            if let Some(old) = self.nodes.get_mut(&prefix) {
                if !old.directory || !dir || (last && old.explicit) {
                    return Err(UNSAFE);
                }
                old.explicit |= last;
                continue;
            }
            self.names += prefix.len();
            if self.names > 8 * MIB as usize || self.nodes.len() >= 40_000 {
                return Err(LIMIT);
            }
            let key = prefix
                .nfkc()
                .flat_map(char::to_lowercase)
                .collect::<String>();
            if key.len() > 1024 {
                return Err(LIMIT);
            }
            if !self.aliases.insert(key) {
                return Err(UNSAFE);
            }
            self.nodes.insert(
                prefix.clone(),
                Member {
                    directory: dir,
                    size: if last { size } else { 0 },
                    explicit: last,
                    digest: None,
                },
            );
        }
        Ok(())
    }
    pub fn consume(
        &mut self,
        path: &str,
        source: &mut dyn std::io::Read,
        out: &mut dyn std::io::Write,
        mut tick: impl FnMut(u64) -> Result<()>,
    ) -> Result<()> {
        let item = self.nodes.get_mut(path).ok_or(CHANGED)?;
        let mut hash = blake3::Hasher::new();
        let mut buffer = [0; 64 * 1024];
        let mut left = item.size;
        loop {
            tick(item.size - left)?;
            let len = source.read(&mut buffer).map_err(|_| INVALID)?;
            if len == 0 {
                break;
            }
            left = left.checked_sub(len as u64).ok_or(INVALID)?;
            hash.update(&buffer[..len]);
            out.write_all(&buffer[..len])
                .map_err(|_| "Cannot write staged data. Check space and permissions.")?;
        }
        if left != 0 {
            return Err(INVALID);
        }
        item.digest = Some(hash.finalize());
        Ok(())
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn portable_paths_and_implicit_directories() {
        let l = Limits {
            entries: 20,
            depth: 3,
            member: 8,
            total: 10,
            ratio: 2,
            seconds: 1,
        };
        for p in [
            "../escape",
            "/a",
            "a//b",
            "C:escape",
            "\\\\server\\x",
            "f:stream",
            "CON.txt",
            "x. ",
            "a/./b",
            "a/../b",
            "a/b/c/d",
            "x\0",
            "a\\b",
            "a/",
        ] {
            assert!(Catalog::default().insert(p, false, 1, l).is_err(), "{p:?}");
        }
        let mut c = Catalog::default();
        c.insert("é/doc", false, 4, l).unwrap();
        c.insert("é", true, 0, l).unwrap();
        assert_eq!(c.children("").unwrap().count(), 1);
        assert_eq!(c.children("é").unwrap().count(), 1);
        for p in ["É/a", "e\u{301}/b", "é/doc/sub", "é/doc", "é"] {
            assert!(c.insert(p, false, 0, l).is_err());
        }
        assert_eq!(c.insert("x", false, 7, l), Err(LIMIT));
        assert!(
            c.consume("é/doc", &mut &b"extra"[..], &mut std::io::sink(), |_| Ok(
                ()
            ))
            .is_err()
        );
    }
}
