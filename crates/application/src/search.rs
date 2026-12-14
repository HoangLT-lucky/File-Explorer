//! Shared grammar and matching semantics for direct, native and projected search.
use std::ops::RangeInclusive;

pub type Result<T> = std::result::Result<T, &'static str>;
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Text {
    Name,
    Path,
    Extension,
    Kind,
    Fuzzy,
    Content,
    Camera,
    Tag,
    Metadata,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Number {
    Size,
    Modified,
    Rating,
}
#[derive(Debug, PartialEq)]
pub enum Clause {
    Contains(Text, String),
    Range(Number, RangeInclusive<u64>),
}
#[derive(Debug)]
pub struct Query(pub Vec<Clause>);

#[derive(Default, Debug, Clone)]
pub struct Entry {
    /// Relative path, with slash separators on either platform.
    pub path: String,
    pub size: u64,
    pub modified: Option<u64>,
    pub rating: u8,
    pub camera: String,
    pub tags: String,
    pub metadata: String,
    pub content: String,
    pub incomplete: bool,
}
pub fn words(value: &str) -> impl Iterator<Item = &str> {
    value
        .split(|c: char| !c.is_alphanumeric())
        .filter(|s| !s.is_empty() && s.len() <= 128)
}
impl Entry {
    pub fn name(&self) -> &str {
        self.path.rsplit('/').next().unwrap_or_default()
    }
    pub fn ext(&self) -> &str {
        self.name().rsplit_once('.').map_or("", |p| p.1)
    }
    pub fn kind(&self) -> &'static str {
        match crate::disk_usage::category(self.name()) {
            "Images" | "RAW photographs" => "image",
            "Video" => "video",
            "Audio" => "audio",
            "Documents" => "document",
            "Archives" => "archive",
            _ => match self.ext().to_ascii_lowercase().as_str() {
                "bmp" | "avif" | "heif" | "crw" | "srw" | "pef" | "nrw" => "image",
                "json" | "log" | "xml" | "html" | "tsv" | "rtf" | "markdown" => "document",
                _ => "other",
            },
        }
    }
    pub fn text(&self, field: Text) -> &str {
        match field {
            Text::Name | Text::Fuzzy => self.name(),
            Text::Extension => self.ext(),
            Text::Kind => self.kind(),
            Text::Path => self.path.rsplit_once('/').map_or("", |p| p.0),
            Text::Content => &self.content,
            Text::Metadata => &self.metadata,
            Text::Camera => &self.camera,
            Text::Tag => &self.tags,
        }
    }
}
fn one_edit(a: &str, b: &str) -> bool {
    let mut left = a.chars();
    let mut right = b.chars();
    loop {
        let (l, r) = (left.clone(), right.clone());
        match (left.next(), right.next()) {
            (None, None) => return true,
            (x, y) if x == y => continue,
            _ => return left.clone().eq(right.clone()) || l.eq(right) || left.eq(r),
        }
    }
}
impl Query {
    pub fn matches(&self, e: &Entry) -> bool {
        self.0.iter().all(|c| match c {
            Clause::Contains(field, v) => {
                let s = e.text(*field).to_lowercase();
                match field {
                    Text::Extension | Text::Kind => s == *v,
                    Text::Fuzzy => words(&s).any(|w| one_edit(w, v)),
                    Text::Content => words(&s).any(|w| w == v),
                    _ => s.contains(v),
                }
            }
            Clause::Range(field, r) => match field {
                Number::Modified => e.modified.is_some_and(|s| r.contains(&s)),
                Number::Size => r.contains(&e.size),
                Number::Rating => r.contains(&u64::from(e.rating)),
            },
        })
    }
    pub fn parse(input: &str, now: u64) -> Result<Self> {
        if input.len() > 1024 || input.chars().any(char::is_control) {
            return Err("Use up to 1024 bytes without control characters.");
        }
        let mut quoted = false;
        let mut parts = Vec::new();
        let mut token = String::new();
        for c in input.chars().chain([' ']) {
            if c == '"' {
                quoted = !quoted;
            } else if c.is_whitespace() && !quoted {
                if !token.is_empty() {
                    parts.push(std::mem::take(&mut token));
                }
            } else {
                token.push(c);
            }
        }
        if quoted {
            return Err("Close the quoted value.");
        }
        if parts.is_empty() || parts.len() > 16 {
            return Err("Enter 1 to 16 search terms.");
        }
        let mut out = Vec::new();
        for part in parts {
            let lower = part.to_lowercase();
            let (key, v) = lower.split_once(':').unwrap_or(("name", &lower));
            if v.trim().is_empty() || v.len() > 128 {
                return Err("Each filter needs a value of 1 to 128 bytes.");
            }
            let field = match key {
                "name" => Text::Name,
                "path" => Text::Path,
                "camera" => Text::Camera,
                "tag" => Text::Tag,
                "meta" | "metadata" => Text::Metadata,
                "ext" if v.chars().all(char::is_alphanumeric) => Text::Extension,
                "ext" => return Err("Use an extension without a dot, such as ext:raf."),
                "type"
                    if matches!(
                        v,
                        "image" | "video" | "audio" | "document" | "archive" | "other"
                    ) =>
                {
                    Text::Kind
                }
                "type" => return Err("Choose image, video, audio, document, archive or other."),
                "content" if words(v).next() == Some(v) => Text::Content,
                "fuzzy" if words(v).next() == Some(v) && v.len() <= 48 => Text::Fuzzy,
                "content" | "fuzzy" => return Err("Use one word per content or fuzzy filter."),
                "size" | "modified" | "rating" => {
                    let field = match key {
                        "size" => Number::Size,
                        "rating" => Number::Rating,
                        _ => Number::Modified,
                    };
                    out.push(Clause::Range(field, numeric(field, v, now)?));
                    continue;
                }
                _ => {
                    return Err(
                        "Unknown filter. Use name, fuzzy, path, ext, type, size, modified, camera, tag, rating, meta or content.",
                    );
                }
            };
            out.push(Clause::Contains(field, v.to_owned()));
        }
        Ok(Self(out))
    }
}
fn numeric(field: Number, v: &str, now: u64) -> Result<RangeInclusive<u64>> {
    if field == Number::Modified
        && let Some(d) = v.strip_prefix("last").and_then(|v| v.strip_suffix("days"))
    {
        let days = d
            .parse::<u64>()
            .ok()
            .filter(|d| (1..=36500).contains(d))
            .ok_or("Use modified:last30days.")?;
        return Ok(now.saturating_sub(days * 86400)..=now);
    }
    let op = [">=", "<=", ">", "<", "="]
        .into_iter()
        .find(|op| v.starts_with(op))
        .unwrap_or("");
    let v = &v[op.len()..];
    let (digits, unit) = v.split_at(v.bytes().take_while(u8::is_ascii_digit).count());
    let n = digits
        .parse::<u64>()
        .map_err(|_| "Expected a nonnegative whole number.")?;
    let n = match field {
        Number::Size => n
            .checked_mul(match unit {
                "" | "b" => 1,
                "kb" => 1000,
                "mb" => 1_000_000,
                "gb" => 1_000_000_000,
                "tb" => 1_000_000_000_000,
                "kib" => 1024,
                "mib" => 1 << 20,
                "gib" => 1 << 30,
                _ => return Err("Use bytes, KB, MB, GB, TB, KiB, MiB or GiB."),
            })
            .ok_or("Size exceeds supported range.")?,
        Number::Rating if n <= 5 && unit.is_empty() => n,
        Number::Rating => return Err("Ratings range from 0 to 5."),
        Number::Modified if unit.is_empty() => n,
        Number::Modified => return Err("Use modified:last30days or compare Unix seconds."),
    };
    Ok(match op {
        ">" => n.checked_add(1).ok_or("Value too large.")?..=u64::MAX,
        ">=" => n..=u64::MAX,
        "<" => 0..=n.checked_sub(1).ok_or("Value too small.")?,
        "<=" => 0..=n,
        _ => n..=n,
    })
}

#[derive(Debug)]
pub struct Policy {
    pub excluded: Vec<String>,
    pub content: bool,
}
impl Policy {
    pub fn new(mut excluded: Vec<String>, content: bool) -> Result<Self> {
        if excluded.len() > 64
            || excluded.iter().any(|s| {
                s.trim().is_empty() || s.len() > 128 || s.contains(['/', '\\', '\0']) || s == ".."
            })
        {
            return Err("Use up to 64 individual file or folder names, without separators.");
        }
        for name in &mut excluded {
            *name = name.to_lowercase();
        }
        excluded.sort();
        excluded.dedup();
        Ok(Self { excluded, content })
    }
    pub fn excludes(&self, name: &str) -> bool {
        Self::protected(name) || self.excluded.binary_search(&name.to_lowercase()).is_ok()
    }
    pub fn protected(name: &str) -> bool {
        let s = name.trim_end_matches([' ', '.']).to_lowercase();
        name.starts_with('.')
            || s.ends_with(".app")
            || s.ends_with(".keychain-db")
            || matches!(
                s.as_str(),
                "system"
                    | "library"
                    | "windows"
                    | "program files"
                    | "program files (x86)"
                    | "programdata"
                    | "appdata"
                    | "system volume information"
                    | "$recycle.bin"
                    | "node_modules"
                    | "target"
                    | "keychains"
                    | "mobile documents"
                    | "cloudstorage"
                    | "etc"
                    | "dev"
                    | "proc"
                    | "bin"
                    | "sbin"
                    | "usr"
                    | "var"
                    | "private"
                    | "recovery"
                    | "boot"
            )
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn exclusion_policy() {
        let p = Policy::new(vec!["Camera imports".into()], false).unwrap();
        for name in [
            "System",
            "Windows",
            "AppData",
            "Library",
            ".SSH",
            "Camera IMPORTS",
            "Photos.app",
        ] {
            assert!(p.excludes(name));
        }
        assert!(!p.excludes("family"));
        assert!(Policy::new(vec!["../secret".into()], false).is_err());
    }
    #[test]
    fn grammar_and_boundaries() {
        let mut e = Entry {
            path: "My Pictures/Holiday.RAF".into(),
            size: 100_000_001,
            modified: Some(86400),
            rating: 4,
            camera: "SONY".into(),
            ..Default::default()
        };
        let q=Query::parse(r#"name:holiday ext:raf type:image size:>100MB modified:last30days camera:Sony rating:>=4 path:"My Pictures""#,31*86400).unwrap();
        assert!(q.matches(&e));
        e.size -= 1;
        assert!(!q.matches(&e));
        for v in [
            "",
            "name:",
            "type:any",
            "rating:6",
            "modified:last0days",
            "size:>99999999999999999GB",
            "size:<0",
            "foo:x",
            "\"broken",
            "content:one-two",
            "ext:.jpg",
        ] {
            assert!(Query::parse(v, 0).is_err(), "{v}");
        }
        for w in ["holiday", "holida", "holiiday", "holidxy", "xholiday"] {
            assert!(one_edit("holiday", w), "{w}");
        }
        assert!(!one_edit("holiday", "holixxy"));
    }
}
