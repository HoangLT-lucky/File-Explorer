//! Thread-safe deterministic filesystem provider. Never touches native files.
use super::*;
use std::collections::HashMap;
#[derive(Default)]
pub struct MockFilesystem {
    pub directories: HashMap<NativePath, Vec<PlatformResult<Observation>>>,
    pub metadata: HashMap<NativePath, PlatformResult<FsMetadata>>,
    pub directory_errors: HashMap<NativePath, PlatformError>,
}
impl FilesystemProvider for MockFilesystem {
    fn inspect(&self, path: &NativePath) -> PlatformResult<FsMetadata> {
        self.metadata
            .get(path)
            .cloned()
            .unwrap_or_else(|| Err(error(PlatformErrorKind::NotFound, "mock_inspect")))
    }
    fn read_directory(&self, path: &NativePath) -> PlatformResult<DirectoryStream> {
        if let Some(e) = self.directory_errors.get(path) {
            return Err(e.clone());
        }
        self.directories
            .get(path)
            .cloned()
            .map(|items| Box::new(items.into_iter()) as DirectoryStream)
            .ok_or_else(|| error(PlatformErrorKind::NotFound, "mock_directory"))
    }
}
