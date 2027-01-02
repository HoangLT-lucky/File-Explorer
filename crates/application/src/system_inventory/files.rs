use crate::AppError;
pub const MAX_PROCESS_FILES: usize = 64;

#[derive(Clone, PartialEq, Eq)]
pub struct ProcessFileKey(String);
impl std::fmt::Debug for ProcessFileKey {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("ProcessFileKey(redacted)")
    }
}
impl ProcessFileKey {
    pub fn parse(key: String) -> Result<Self, AppError> {
        if key.len() != 32 || !key.bytes().all(|b| b.is_ascii_hexdigit()) {
            return Err(AppError::InvalidRequest);
        }
        Ok(Self(key))
    }
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Debug)]
pub struct ProcessFile {
    pub descriptor: u32,
    pub name: String,
    pub logical_bytes: Option<u64>,
}

#[derive(Debug)]
pub enum ProcessFiles {
    Ready {
        complete: bool,
        files: Vec<ProcessFile>,
    },
    Denied,
    Stale,
    Unavailable,
    Unsupported,
}

impl ProcessFiles {
    pub(super) fn bounded(mut self) -> Self {
        if let Self::Ready { complete, files } = &mut self {
            let count = files.len();
            files.truncate(MAX_PROCESS_FILES);
            files.retain(|file| {
                let name = &file.name;
                !matches!(name.as_str(), "" | "." | "..")
                    && name.len() <= 255
                    && !name.contains(['/', '\\'])
                    && !name.chars().any(|c| {
                        c.is_control()
                            || matches!(c,'\u{202a}'..='\u{202e}'|'\u{2066}'..='\u{2069}')
                    })
            });
            *complete &= count == files.len();
        }
        self
    }
}

#[test]
fn inspection_rejects_paths_and_unsafe_labels_and_bounds_output() {
    let files = ["/tmp/hidden", "..", "a\nb", "C:\\private", "a\u{202e}b"]
        .into_iter()
        .chain(std::iter::repeat_n("safe.txt", 80))
        .enumerate()
        .map(|(index, name)| ProcessFile {
            descriptor: index as u32,
            name: name.into(),
            logical_bytes: None,
        })
        .collect();
    let ProcessFiles::Ready { complete, files } = (ProcessFiles::Ready {
        complete: true,
        files,
    })
    .bounded() else {
        panic!()
    };
    assert!(!complete);
    assert_eq!(files.len(), MAX_PROCESS_FILES - 5);
    assert!(files.iter().all(|file| file.name == "safe.txt"));
}
