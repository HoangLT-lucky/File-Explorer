//! Deterministic in-memory provider, with operation-specific fault injection and call history.
use explorer_application::platform::*;
use std::{cell::RefCell, collections::HashMap};
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Operation {
    Directory,
    Volumes,
    Capabilities,
    Metadata,
    Icon,
    Association,
    Open,
    Reveal,
    Trash,
    ClipboardRead,
    ClipboardWrite,
    Appearance,
}
pub struct MockPlatform {
    pub directories: HashMap<UserDirectory, NativePath>,
    pub files: RefCell<HashMap<NativePath, FileMetadata>>,
    pub snapshot: VolumeSnapshot,
    pub capabilities: FilesystemCapabilities,
    pub icon: FileIcon,
    pub association: Option<FileAssociation>,
    pub failures: HashMap<Operation, PlatformErrorKind>,
    pub calls: RefCell<Vec<Operation>>,
    pub clipboard: RefCell<ClipboardContent>,
    pub appearance: Appearance,
    pub keyboard: KeyboardConventions,
}
impl MockPlatform {
    fn check(&self, op: Operation) -> PlatformResult<()> {
        self.calls.borrow_mut().push(op);
        self.failures
            .get(&op)
            .map_or(Ok(()), |kind| Err(PlatformError::new(*kind, "mock")))
    }
    fn exists(&self, path: &NativePath) -> PlatformResult<()> {
        if self.files.borrow().contains_key(path) {
            Ok(())
        } else {
            Err(PlatformError::new(PlatformErrorKind::NotFound, "mock"))
        }
    }
}
impl Default for MockPlatform {
    fn default() -> Self {
        let caps = FilesystemCapabilities {
            case_sensitive: Knowledge::Yes,
            case_preserving: Knowledge::Yes,
            read_only: Knowledge::No,
            symbolic_links: Knowledge::Yes,
            hard_links: Knowledge::Yes,
            persistent_permissions: Knowledge::Yes,
            max_component_units: Some(255),
        };
        Self {
            directories: HashMap::new(),
            files: RefCell::new(HashMap::new()),
            snapshot: VolumeSnapshot {
                volumes: vec![],
                complete: true,
                unavailable_count: 0,
            },
            capabilities: caps,
            icon: FileIcon {
                encoding: IconEncoding::Rgba8,
                bytes: vec![0, 0, 0, 255],
                width: 1,
                height: 1,
            },
            association: None,
            failures: HashMap::new(),
            calls: RefCell::new(vec![]),
            clipboard: RefCell::new(ClipboardContent::Empty),
            appearance: Appearance::Light,
            keyboard: KeyboardConventions {
                primary: PrimaryModifier::Control,
                open: "Enter",
                rename: "F2",
                trash: "Delete",
                path_separator: char::from(92),
            },
        }
    }
}
impl DirectoryProvider for MockPlatform {
    fn directory(&self, d: UserDirectory) -> PlatformResult<NativePath> {
        self.check(Operation::Directory)?;
        self.directories
            .get(&d)
            .cloned()
            .ok_or_else(|| PlatformError::new(PlatformErrorKind::Unavailable, "directory"))
    }
}
impl VolumeProvider for MockPlatform {
    fn volumes(&self) -> PlatformResult<VolumeSnapshot> {
        self.check(Operation::Volumes)?;
        Ok(self.snapshot.clone())
    }
    fn filesystem_capabilities(&self, _: &NativePath) -> PlatformResult<FilesystemCapabilities> {
        self.check(Operation::Capabilities)?;
        Ok(self.capabilities.clone())
    }
}
impl MetadataProvider for MockPlatform {
    fn metadata(&self, p: &NativePath, follow: FollowLinks) -> PlatformResult<FileMetadata> {
        self.check(Operation::Metadata)?;
        let files = self.files.borrow();
        let m = files
            .get(p)
            .cloned()
            .ok_or_else(|| PlatformError::new(PlatformErrorKind::NotFound, "metadata"))?;
        if follow == FollowLinks::Yes && m.link != LinkKind::None {
            let target = m
                .link_target
                .as_ref()
                .ok_or_else(|| PlatformError::new(PlatformErrorKind::Unavailable, "metadata"))?;
            return files
                .get(target)
                .cloned()
                .ok_or_else(|| PlatformError::new(PlatformErrorKind::NotFound, "metadata"));
        }
        Ok(m)
    }
}
impl ShellProvider for MockPlatform {
    fn file_icon(&self, p: &NativePath) -> PlatformResult<FileIcon> {
        self.check(Operation::Icon)?;
        self.exists(p)?;
        Ok(self.icon.clone())
    }
    fn association(&self, p: &NativePath) -> PlatformResult<Option<FileAssociation>> {
        self.check(Operation::Association)?;
        self.exists(p)?;
        Ok(self.association.clone())
    }
    fn open_file(&self, p: &NativePath) -> PlatformResult<()> {
        self.check(Operation::Open)?;
        self.exists(p)
    }
    fn reveal_file(&self, p: &NativePath) -> PlatformResult<()> {
        self.check(Operation::Reveal)?;
        self.exists(p)
    }
    fn trash(&self, p: &NativePath) -> PlatformResult<TrashReceipt> {
        self.check(Operation::Trash)?;
        self.exists(p)?;
        self.files.borrow_mut().remove(p);
        Ok(TrashReceipt {
            original: p.clone(),
            trashed_location: None,
        })
    }
}
impl ClipboardProvider for MockPlatform {
    fn read_clipboard(&self) -> PlatformResult<ClipboardContent> {
        self.check(Operation::ClipboardRead)?;
        Ok(self.clipboard.borrow().clone())
    }
    fn write_clipboard(&self, c: &ClipboardContent) -> PlatformResult<()> {
        self.check(Operation::ClipboardWrite)?;
        *self.clipboard.borrow_mut() = c.clone();
        Ok(())
    }
}
impl DesktopProvider for MockPlatform {
    fn appearance(&self) -> PlatformResult<Appearance> {
        self.check(Operation::Appearance)?;
        Ok(self.appearance)
    }
    fn keyboard_conventions(&self) -> KeyboardConventions {
        self.keyboard.clone()
    }
}
