//! Bounded, display-only leaf names. Never use these to resolve a job or a file.
use crate::platform::NativePath;
use std::sync::Arc;

#[derive(Clone, PartialEq, Eq)]
pub struct JobLabel(Arc<str>);

impl std::fmt::Debug for JobLabel {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("JobLabel(redacted)")
    }
}

impl JobLabel {
    pub fn from_path(path: &NativePath) -> Option<Self> {
        let leaf = match path {
            NativePath::Unix(bytes) => {
                let name = bytes.rsplit(|&c| c == b'/').find(|part| !part.is_empty())?;
                if name.len() > 384 {
                    return None;
                }
                std::str::from_utf8(name).ok()?.to_owned()
            }
            NativePath::Windows(units) => {
                let name = units
                    .rsplit(|&c| c == 47 || c == 92)
                    .find(|part| !part.is_empty())?;
                if name.len() > 192 || name.contains(&58) {
                    return None;
                }
                String::from_utf16(name).ok()?
            }
        };
        if leaf.trim().is_empty() || matches!(leaf.as_str(), "." | "..")
            || leaf.chars().count() > 96
            || leaf.chars().any(|c| c.is_control() || matches!(c,
                '/' | '\\' | '\u{061c}' | '\u{200e}' | '\u{200f}' | '\u{2028}'..='\u{202e}' | '\u{2066}'..='\u{2069}')) {
            return None;
        }
        Some(Self(leaf.into()))
    }
    pub fn as_str(&self) -> &str {
        &self.0
    }
}
