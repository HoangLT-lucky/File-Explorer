use super::*;
use explorer_platform::providers::migration_folder;
use std::path::{Component, Path};

pub(super) struct Migration {
    pub token: String,
    pub created: std::time::Instant,
    pub copy: VerifiedCopy,
}
impl Migration {
    pub fn validate(&self, r: &Request) -> Result<()> {
        if r.plan.as_ref() != Some(&self.token)
            || self.created.elapsed().as_secs() > 600
            || r.confirmation.as_deref() != Some("TRASH")
            || !r.decisions.is_empty()
        {
            return Err(invalid());
        }
        Ok(())
    }
}

pub(super) fn folders(src: &Path, dst: &Path) -> Result<u64> {
    for path in [src, dst] {
        for part in path.components() {
            if let Component::Normal(name) = part
                && name
                    .to_str()
                    .is_none_or(explorer_application::search::Policy::protected)
            {
                return Err(std::io::ErrorKind::PermissionDenied.into());
            }
        }
    }
    migration_folder(src.parent().ok_or_else(invalid)?, false)?;
    migration_folder(dst.parent().ok_or_else(invalid)?, true)
}

pub(super) fn migration_space(plan: &Plan) -> Result<u64> {
    let (src, dst, _) = plan.preview().next().ok_or_else(invalid)?;
    folders(src.ok_or_else(invalid)?, dst.ok_or_else(invalid)?)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn migration_cancel_after_publish_never_removes_original() {
        struct Cancel<'a>(&'a Control);
        impl Journal for Cancel<'_> {
            fn record(&mut self, _: &str, _: usize, phase: &str, _: &[&Path]) -> Result<()> {
                if phase == "checking published copy" {
                    self.0.cancel();
                }
                Ok(())
            }
        }
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("source");
        let dst = dir.path().join("archive");
        fs::write(&src, b"stay").unwrap();
        let n = NativePlatform::default();
        let c = Control::default();
        let plan = Plan::new(
            &n,
            Action::Copy,
            vec![(Some(src.clone()), Some(dst.clone()))],
            &c,
        )
        .unwrap();
        assert!(plan.migrate(&n, &mut Cancel(&c), "stop", &c, 1024).is_err());
        assert_eq!(fs::read(&src).unwrap(), b"stay");
        assert_eq!(fs::read(dst).unwrap(), b"stay");
    }
    #[cfg(unix)]
    #[test]
    fn migration_refuses_nested_symlinks() {
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("source");
        fs::create_dir(&src).unwrap();
        let dst = dir.path().join("archive");
        std::os::unix::fs::symlink(dir.path(), src.join("link")).unwrap();
        let plan = Plan::new(
            &NativePlatform::default(),
            Action::Copy,
            vec![(Some(src), Some(dst.clone()))],
            &Control::default(),
        );
        assert!(plan.and_then(|p| p.validate_migration(1024)).is_err());
        assert!(!dst.exists());
    }
    #[test]
    fn migration_checks_data_even_when_timestamps_match() {
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("album");
        let dest = dir.path().join("archive");
        fs::create_dir(&src).unwrap();
        let data = vec![42u8; 8 * 1024 * 1024];
        fs::write(src.join("photo"), &data).unwrap();
        fs::write(src.join("notes"), []).unwrap();
        let n = NativePlatform::default();
        let c = Control::default();
        let mut journal = OperationJournal::open(&dir.path().join("db")).unwrap();
        let plan = || {
            Plan::new(
                &n,
                Action::Copy,
                vec![(Some(src.clone()), Some(dest.clone()))],
                &c,
            )
            .unwrap()
        };
        assert!(plan().validate_migration(100).is_err());
        let cancelled = Control::default();
        cancelled.cancel();
        assert!(
            plan()
                .migrate(&n, &mut journal, "cancel", &cancelled, u64::MAX)
                .is_err()
        );
        assert!(!dest.exists());
        let start = std::time::Instant::now();
        let copy = plan()
            .migrate(&n, &mut journal, "proof", &c, u64::MAX)
            .unwrap();
        eprintln!("8 MiB verified migration {:?}", start.elapsed());
        assert_eq!(copy.files(), 2);
        assert!(plan().validate_migration(u64::MAX).is_err());
        let file = dest.join("photo");
        let modified = fs::metadata(&file).unwrap().modified().unwrap();
        fs::write(&file, vec![7u8; data.len()]).unwrap();
        fs::File::options()
            .write(true)
            .open(&file)
            .unwrap()
            .set_modified(modified)
            .unwrap();
        assert!(
            copy.trash(
                &n,
                &mut journal,
                "reject",
                &c,
                &|_| panic!("changed content must fail before dispatch"),
                &|| panic!("activity check must follow verification")
            )
            .is_err()
        );
        assert_eq!(fs::read(src.join("photo")).unwrap(), data);
    }
}
