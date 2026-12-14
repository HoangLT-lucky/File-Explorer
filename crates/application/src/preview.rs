//! A provider receives only an already authorized stream and a bounded rendering request.
use std::fs::File;

#[derive(Debug, PartialEq, Eq, Clone, Copy)]
pub enum Failure {
    Unsupported,
    Invalid,
    Limit,
    Cancelled,
    Changed,
    Unavailable,
}

impl From<std::io::Error> for Failure {
    fn from(_: std::io::Error) -> Self {
        Self::Unavailable
    }
}

pub type Result<T> = std::result::Result<T, Failure>;

pub struct Input<'a> {
    pub file: &'a mut File,
    pub extension: &'a str,
    pub page: u32,
    pub cancelled: &'a dyn Fn() -> bool,
}
impl Input<'_> {
    pub fn check(&self) -> Result<()> {
        if (self.cancelled)() {
            Err(Failure::Cancelled)
        } else {
            Ok(())
        }
    }
}

#[derive(Debug)]
pub enum Content {
    Properties,
    Text(String),
    Table(Vec<Vec<String>>),
    Bitmap { png: Vec<u8>, pages: u32 },
    Playback(&'static str),
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Fallback {
    Properties,
}

#[derive(Clone, Copy)]
pub struct Capabilities {
    pub kind: &'static str,
    pub searchable: bool,
    pub paged: bool,
    pub zoom: bool,
    pub playback: bool,
    pub max_bytes: u64,
    pub fallback: Fallback,
}

pub trait PreviewProvider: Sync {
    fn detects(&self, extension: &str) -> bool;
    fn capabilities(&self) -> Capabilities;
    fn generate(&self, input: &mut Input<'_>) -> Result<Content>;
}
