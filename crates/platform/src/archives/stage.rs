use super::*;
use tempfile::TempDir;

pub(super) struct Stage {
    pub(super) dir: TempDir,
    id: ObjectId,
    folders: std::cell::RefCell<std::collections::HashMap<PathBuf, ObjectId>>,
}
impl Stage {
    pub fn new(job: &Job<'_>) -> Result<Self> {
        job.check_root()?;
        let mut builder = tempfile::Builder::new();
        builder.prefix(".explorer-archive-").rand_bytes(18);
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            builder.permissions(fs::Permissions::from_mode(0o700));
        }
        let dir = builder.tempdir_in(&job.root).map_err(|_| STORAGE)?;
        let id = inspect(dir.path())?.object_id.ok_or(STORAGE)?;
        Ok(Self {
            dir,
            id,
            folders: Default::default(),
        })
    }
    // Called only for paths already admitted to the catalog. Never merge with a user tree.
    pub fn output(&self, path: &str, directory: bool) -> Result<Option<File>> {
        let mut parts = path.split('/').peekable();
        let mut parent = self.dir.path().to_owned();
        let mut id = self.id;
        let mut known = self.folders.borrow_mut();
        while let Some(part) = parts.next() {
            let child = parent.join(part);
            if !directory && parts.peek().is_none() {
                return create_child(&parent, part, id, false).map_err(|_| STORAGE);
            }
            if let Some(previous) = known.get(&child) {
                id = *previous;
            } else {
                // A directory already present under another spelling is a conflict too.
                create_child(&parent, part, id, true).map_err(|_| STORAGE)?;
                let m = inspect(&child)?;
                if m.kind != FileKind::Directory
                    || m.volume_id.is_some_and(|vol| vol != self.id.volume)
                {
                    return Err(UNSAFE);
                }
                id = m.object_id.ok_or(STORAGE)?;
                known.insert(child.clone(), id);
            }
            parent = child;
        }
        Ok(None)
    }
    pub fn publish(
        self,
        job: &Job<'_>,
        file: Option<&str>,
        name: &str,
        extension: &str,
        both: bool,
    ) -> Result<String> {
        let staged = match file {
            Some(f) => self.dir.path().join(f),
            None => self.dir.path().to_owned(),
        };
        for n in 1..=1000 {
            let base = if n == 1 {
                name.to_owned()
            } else {
                format!("{name} ({n})")
            };
            let dest = format!("{base}{extension}");
            leaf(&dest)?;
            job.check_root()?;
            if inspect(self.dir.path())?.object_id != Some(self.id) {
                return Err(CHANGED);
            }
            match NativePlatform::default().exclusive(&staged, &job.root.join(&dest)) {
                Ok(()) => {
                    if file.is_none() {
                        let _ = self.dir.keep();
                    }
                    return Ok(dest);
                }
                Err(e) if e.kind() == io::ErrorKind::AlreadyExists => {
                    if !both {
                        return Err("Destination exists. Choose another name or Keep both.");
                    }
                }
                Err(_) => return Err(STORAGE),
            }
        }
        Err(STORAGE)
    }
}

#[cfg(target_os = "macos")]
fn create_child(parent: &Path, name: &str, id: ObjectId, folder: bool) -> io::Result<Option<File>> {
    use std::{
        ffi::CString,
        os::{
            fd::{AsRawFd, FromRawFd},
            unix::fs::OpenOptionsExt,
        },
    };
    let dir = fs::OpenOptions::new()
        .read(true)
        .custom_flags(libc::O_DIRECTORY | libc::O_NOFOLLOW_ANY)
        .open(parent)?;
    if NativePlatform::default().identity(parent, &dir.metadata()?)? != id {
        return Err(io::Error::other(CHANGED));
    }
    let leaf = CString::new(name)?;
    if folder {
        // SAFETY: the directory handle and the terminated leaf are borrowed for this call only.
        if unsafe { libc::mkdirat(dir.as_raw_fd(), leaf.as_ptr(), 0o700) } != 0 {
            return Err(io::Error::last_os_error());
        }
        return Ok(None);
    }
    // SAFETY: dir is an owned, checked directory descriptor and leaf is a live terminated component.
    let fd = unsafe {
        libc::openat(
            dir.as_raw_fd(),
            leaf.as_ptr(),
            libc::O_WRONLY | libc::O_CREAT | libc::O_EXCL | libc::O_NOFOLLOW | libc::O_CLOEXEC,
            0o600 as libc::c_int,
        )
    };
    if fd < 0 {
        return Err(io::Error::last_os_error());
    }
    // SAFETY: the successful openat transfers sole ownership of this descriptor.
    Ok(Some(unsafe { File::from_raw_fd(fd) }))
}
#[cfg(windows)]
fn create_child(parent: &Path, name: &str, id: ObjectId, folder: bool) -> io::Result<Option<File>> {
    let _guard = crate::windows::thumbnail::pin_directory(parent, id)?;
    if folder {
        fs::create_dir(parent.join(name))?;
        Ok(None)
    } else {
        File::create_new(parent.join(name)).map(Some)
    }
}
