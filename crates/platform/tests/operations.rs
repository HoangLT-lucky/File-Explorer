//! Every path, including the fake recycle bin and simulated second volume, is private.
use explorer_application::{filesystem::ObjectId, operations::*};
use explorer_platform::NativePlatform;
use std::{
    fs,
    io::{ErrorKind, Result},
    path::{Path, PathBuf},
    time::Instant,
};

struct Fixture {
    root: tempfile::TempDir,
    native: NativePlatform,
    fault: &'static str,
    unavailable_trash: Option<PathBuf>,
}
impl Fixture {
    fn new() -> Self {
        let root = tempfile::tempdir().unwrap();
        fs::create_dir(root.path().join("other")).unwrap();
        Self {
            root,
            native: NativePlatform::default(),
            fault: "",
            unavailable_trash: None,
        }
    }
    fn p(&self, p: &str) -> PathBuf {
        self.root.path().join(p)
    }
    fn plan(&self, op: Action, items: &[(&str, &str)]) -> Result<Plan> {
        Plan::new(
            self,
            op,
            items
                .iter()
                .map(|(a, b)| {
                    (
                        (!a.is_empty()).then(|| self.p(a)),
                        (!b.is_empty()).then(|| self.p(b)),
                    )
                })
                .collect(),
            &Control::default(),
        )
    }
    fn run(&self, p: Plan) -> Result<Vec<Receipt>> {
        p.execute(self, &mut Log, "test", &[], true, &Control::default())
    }
}
#[derive(Default)]
struct Log;
impl Journal for Log {
    fn record(&mut self, _: &str, _: usize, _: &str, _: &[&Path]) -> Result<()> {
        Ok(())
    }
}
impl Native for Fixture {
    fn identity(&self, p: &Path, m: &fs::Metadata) -> Result<ObjectId> {
        assert!(p.starts_with(self.root.path()));
        let mut id = self.native.identity(p, m)?;
        if p.starts_with(self.p("other")) {
            id.volume ^= 1
        }
        Ok(id)
    }
    fn exclusive(&self, a: &Path, b: &Path) -> Result<()> {
        assert!(a.starts_with(self.root.path()) && b.starts_with(self.root.path()));
        self.native.exclusive(a, b)?;
        if self.fault == "published" && b == self.p("other/b") {
            fs::write(b, b"bad")?
        }
        Ok(())
    }
    fn trash_checked(
        &self,
        p: &Path,
        parent: ObjectId,
        expected: ObjectId,
    ) -> Result<Option<PathBuf>> {
        if self.unavailable_trash.as_deref() == Some(p) {
            return Err(ErrorKind::Unsupported.into());
        }
        if self.fault == "handoff" {
            self.exclusive(p, &self.p("saved"))?;
            fs::write(p, "replacement")?;
        }
        if self.identity(p, &fs::symlink_metadata(p)?)? != expected
            || self.identity(
                p.parent().unwrap(),
                &fs::symlink_metadata(p.parent().unwrap())?,
            )? != parent
        {
            return Err(ErrorKind::InvalidData.into());
        }
        if self.fault == "false-success" {
            return Ok(None);
        }
        let bin = if self.fault == "batch" {
            self.p(&format!("bin-{}", p.file_name().unwrap().to_string_lossy()))
        } else {
            self.p("bin")
        };
        self.exclusive(p, &bin)?;
        Ok(Some(bin))
    }
    fn link(&self, t: &Path, p: &Path, d: bool) -> Result<()> {
        self.native.link(t, p, d)
    }
    fn metadata(&self, a: &Path, b: &Path) -> Result<()> {
        self.native.metadata(a, b)
    }
    fn copy(&self, a: &Path, b: &Path, len: u64, c: &Control) -> Result<()> {
        match self.fault {
            "full" => {
                fs::write(b, b"x")?;
                return Err(ErrorKind::StorageFull.into());
            }
            "denied" => return Err(ErrorKind::PermissionDenied.into()),
            "disconnect" => return Err(ErrorKind::NotConnected.into()),
            "cancel" => c.cancel(),
            "source" => fs::write(a, b"longer")?,
            "destination" => fs::write(self.p("other/b"), b"new")?,
            _ => {}
        }
        self.native.copy(a, b, len, c)?;
        if self.fault == "corrupt" {
            fs::write(b, b"bad")?
        }
        Ok(())
    }
}
#[test]
fn create_duplicate_batch_rename_undo_and_guard() {
    let f = Fixture::new();
    f.run(f.plan(Action::Folder, &[("", "d")]).unwrap())
        .unwrap();
    f.run(f.plan(Action::File, &[("", "d/a")]).unwrap())
        .unwrap();
    fs::write(f.p("d/a"), b"abc").unwrap();
    f.run(f.plan(Action::Duplicate, &[("d/a", "d/a")]).unwrap())
        .unwrap();
    let r = f
        .run(
            f.plan(Action::Rename, &[("d/a", "d/b"), ("d/a (1)", "d/c")])
                .unwrap(),
        )
        .unwrap();
    f.run(r[0].restore(&f, &Control::default()).unwrap())
        .unwrap();
    assert_eq!(fs::read(f.p("d/a")).unwrap(), b"abc");
    fs::write(f.p("d/c"), b"changed").unwrap();
    assert!(r[1].restore(&f, &Control::default()).is_err());
    assert!(f.plan(Action::Copy, &[("d", "d/nested")]).is_err());
    for bad in ["..", "a/b", "a:b", "CON.txt", "a\\b", ""] {
        assert!(leaf(bad).is_err())
    }
}
#[test]
fn replacement_at_native_handoff_is_preserved() {
    let mut f = Fixture::new();
    f.fault = "handoff";
    fs::write(f.p("a"), "original").unwrap();
    assert!(f.run(f.plan(Action::Trash, &[("a", "")]).unwrap()).is_err());
    assert_eq!(fs::read(f.p("saved")).unwrap(), b"original");
    assert_eq!(fs::read(f.p("a")).unwrap(), b"replacement");
    assert!(!f.p("bin").exists());
}

#[test]
fn native_trash_rejects_a_substituted_entry_or_parent() {
    let f = Fixture::new();
    let file = f.p("file");
    fs::write(&file, "original").unwrap();
    let id = |path: &Path| {
        f.native
            .identity(path, &fs::symlink_metadata(path).unwrap())
            .unwrap()
    };
    let original = id(&file);
    let parent = id(f.root.path());
    f.exclusive(&file, &f.p("saved")).unwrap();
    fs::write(&file, "replacement").unwrap();
    assert!(f.native.trash_checked(&file, parent, original).is_err());
    assert!(f.native.trash_checked(&file, original, id(&file)).is_err());
    assert_eq!(fs::read(file).unwrap(), b"replacement");
}

#[test]
fn isolated_trash_restore_and_confirmed_delete() {
    let f = Fixture::new();
    fs::create_dir(f.p("d")).unwrap();
    fs::write(f.p("d/a"), b"abc").unwrap();
    let receipts = f.run(f.plan(Action::Trash, &[("d", "")]).unwrap()).unwrap();
    assert!(receipts[0].trashed());
    f.run(receipts[0].restore(&f, &Control::default()).unwrap())
        .unwrap();
    let delete = || f.plan(Action::Delete, &[("d", "")]).unwrap();
    assert!(
        delete()
            .execute(&f, &mut Log, "d", &[], false, &Control::default())
            .is_err()
    );
    assert!(f.p("d/a").exists());
    assert!(f.run(delete()).unwrap().is_empty());
    assert!(!f.p("d").exists());
}
#[test]
fn replacement_skip_rename_and_keep_both() {
    let f = Fixture::new();
    for name in ["a", "b", "c", "d", "e"] {
        fs::write(f.p(name), b"abc").unwrap();
        fs::write(f.p(&format!("other/{name}")), b"old").unwrap();
    }
    let plan = || {
        f.plan(
            Action::Copy,
            &[
                ("a", "other/a"),
                ("b", "other/b"),
                ("c", "other/c"),
                ("d", "other/d"),
                ("e", "other/e"),
            ],
        )
        .unwrap()
    };
    assert!(f.run(plan()).is_err());
    let choices = [
        Choice::Replace,
        Choice::Rename("new".into()),
        Choice::Skip,
        Choice::KeepBoth,
    ]
    .into_iter()
    .enumerate()
    .map(|(index, choice)| Decision {
        index,
        choice,
        remaining: index == 3,
    })
    .collect::<Vec<_>>();
    plan()
        .execute(&f, &mut Log, "test", &choices, false, &Control::default())
        .unwrap();
    for p in ["a", "new", "d (1)", "e (1)"] {
        assert_eq!(fs::read(f.p(&format!("other/{p}"))).unwrap(), b"abc")
    }
    assert_eq!(fs::read(f.p("other/c")).unwrap(), b"old");
}
#[test]
fn cross_volume_failures_preserve_source() {
    for fault in [
        "full",
        "disconnect",
        "denied",
        "cancel",
        "source",
        "destination",
        "corrupt",
        "published",
    ] {
        let mut f = Fixture::new();
        f.fault = fault;
        fs::write(f.p("a"), b"abc").unwrap();
        let plan = f.plan(Action::Move, &[("a", "other/b")]).unwrap();
        assert!(f.run(plan).is_err(), "{fault}");
        assert!(f.p("a").exists(), "{fault}");
        if fault == "destination" {
            assert_eq!(fs::read(f.p("other/b")).unwrap(), b"new")
        }
    }
}
#[test]
fn cross_volume_tree_links_sparse_progress() {
    let f = Fixture::new();
    fs::create_dir(f.p("d")).unwrap();
    fs::File::create(f.p("d/a"))
        .unwrap()
        .set_len(8 << 20)
        .unwrap();
    fs::hard_link(f.p("d/a"), f.p("d/b")).unwrap();
    #[cfg(unix)]
    f.run(f.plan(Action::Link, &[("d/a", "d/link")]).unwrap())
        .unwrap();
    let p = f.plan(Action::Move, &[("d", "other/d")]).unwrap();
    let c = Control::default();
    let start = Instant::now();
    assert!(
        p.execute(&f, &mut Log, "test", &[], false, &c)
            .unwrap()
            .is_empty()
    );
    eprintln!("16 MiB logical move + verification: {:?}", start.elapsed());
    assert_eq!(c.progress().bytes, 16 << 20);
    assert_eq!(c.progress().remaining, Some(0));
    assert!(!f.p("d").exists());
    let id = |p: &str| f.identity(&f.p(p), &fs::metadata(f.p(p)).unwrap()).unwrap();
    assert_eq!(id("other/d/a"), id("other/d/b"));
    #[cfg(unix)]
    {
        use std::os::unix::fs::MetadataExt;
        assert!(fs::metadata(f.p("other/d/a")).unwrap().blocks() * 512 < 8 << 20);
        assert_eq!(fs::read_link(f.p("other/d/link")).unwrap(), f.p("d/a"));
    }
}
#[test]
fn stale_delete_and_missing_destination_fail_closed() {
    let f = Fixture::new();
    fs::write(f.p("a"), b"abc").unwrap();
    let p = f.plan(Action::Delete, &[("a", "")]).unwrap();
    fs::write(f.p("a"), b"changed").unwrap();
    assert!(f.run(p).is_err());
    let p = f.plan(Action::Move, &[("a", "other/b")]).unwrap();
    fs::remove_dir(f.p("other")).unwrap();
    assert!(f.run(p).is_err());
    assert!(f.p("a").exists());
}

#[test]
fn real_volume_move_in_isolated_roots() {
    let source = tempfile::tempdir().unwrap();
    let destination = tempfile::tempdir_in(std::env::current_dir().unwrap()).unwrap();
    let a = source.path().join("isolated-data");
    let b = destination.path().join("verified-data");
    let n = NativePlatform::default();
    fs::write(&a, vec![37; 4 << 20]).unwrap();
    let volume = |p: &Path| {
        n.identity(p, &fs::symlink_metadata(p).unwrap())
            .unwrap()
            .volume
    };
    let cross = volume(&a) != volume(destination.path());
    let modified = fs::metadata(&a).unwrap().modified().unwrap();
    let c = Control::default();
    let p = Plan::new(
        &n,
        Action::Move,
        vec![(Some(a.clone()), Some(b.clone()))],
        &c,
    )
    .unwrap();
    let start = Instant::now();
    let receipts = p.execute(&n, &mut Log, "real", &[], false, &c).unwrap();
    eprintln!(
        "4 MiB native move, cross-volume={cross}: {:?}",
        start.elapsed()
    );
    assert_eq!(receipts.is_empty(), cross);
    assert_eq!(fs::read(b.clone()).unwrap(), vec![37; 4 << 20]);
    assert_eq!(modified, fs::metadata(&b).unwrap().modified().unwrap());
    assert!(!a.exists());
}
#[test]
fn paused_worker_resumes_or_cancels_before_commit() {
    for cancel in [false, true] {
        let f = Fixture::new();
        fs::write(f.p("a"), b"abc").unwrap();
        let plan = f.plan(Action::Delete, &[("a", "")]).unwrap();
        let c = Control::default();
        c.pause(true);
        std::thread::scope(|scope| {
            let handle = scope.spawn(|| plan.execute(&f, &mut Log, "pause", &[], true, &c));
            let start = Instant::now();
            while !c.progress().paused && start.elapsed().as_secs() < 3 {
                std::thread::yield_now()
            }
            let paused = c.progress().paused;
            if cancel {
                c.cancel()
            } else {
                c.pause(false)
            }
            assert!(paused);
            assert_eq!(handle.join().unwrap().is_err(), cancel);
            assert_eq!(f.p("a").exists(), cancel);
        });
    }
}

#[test]
fn journal_failure_before_removal_keeps_both_verified_copies() {
    struct Failing;
    impl Journal for Failing {
        fn record(&mut self, _: &str, _: usize, phase: &str, _: &[&Path]) -> Result<()> {
            if phase == "verified" {
                return Err(ErrorKind::StorageFull.into());
            }
            Ok(())
        }
    }
    let f = Fixture::new();
    fs::write(f.p("a"), b"abc").unwrap();
    let p = f.plan(Action::Move, &[("a", "other/b")]).unwrap();
    assert!(
        p.execute(&f, &mut Failing, "failure", &[], false, &Control::default())
            .is_err()
    );
    for p in ["a", "other/b"] {
        assert_eq!(fs::read(f.p(p)).unwrap(), b"abc")
    }
}
#[test]
fn changed_conflict_and_alias_cannot_be_replaced() {
    let f = Fixture::new();
    fs::write(f.p("a"), b"abc").unwrap();
    fs::write(f.p("b"), b"old").unwrap();
    let p = f.plan(Action::Move, &[("a", "b")]).unwrap();
    fs::write(f.p("b"), b"intervening edit").unwrap();
    let replace = |p: Plan| {
        p.execute(
            &f,
            &mut Log,
            "replace",
            &[Decision {
                index: 0,
                choice: Choice::Replace,
                remaining: false,
            }],
            false,
            &Control::default(),
        )
    };
    assert!(replace(p).is_err());
    assert_eq!(fs::read(f.p("b")).unwrap(), b"intervening edit");
    fs::hard_link(f.p("a"), f.p("alias")).unwrap();
    assert!(replace(f.plan(Action::Copy, &[("a", "alias")]).unwrap()).is_err());
    assert_eq!(fs::read(f.p("a")).unwrap(), b"abc");
}
#[cfg(unix)]
#[test]
fn deleting_link_does_not_traverse_or_remove_target() {
    let f = Fixture::new();
    fs::write(f.p("other/a"), b"abc").unwrap();
    std::os::unix::fs::symlink(f.p("other"), f.p("link")).unwrap();
    f.run(f.plan(Action::Delete, &[("link", "")]).unwrap())
        .unwrap();
    assert_eq!(fs::read(f.p("other/a")).unwrap(), b"abc");
}

#[test]
fn duplicate_trash_rechecks_the_target_after_verification_and_preserves_the_keeper() {
    let f = Fixture::new();
    fs::write(f.p("keep"), b"copy").unwrap();
    fs::write(f.p("copy"), b"copy").unwrap();
    let execute = |verify: &dyn Fn() -> Result<()>| {
        f.plan(Action::Trash, &[("copy", "")])?
            .execute_verified_trash(&f, &mut Log, "duplicates", &Control::default(), verify)
    };
    assert!(execute(&|| Err(ErrorKind::NotConnected.into())).is_err());
    assert!(execute(&|| fs::write(f.p("copy"), b"changed")).is_err());
    assert_eq!(fs::read(f.p("copy")).unwrap(), b"changed");
    assert!(!f.p("bin").exists());
    fs::write(f.p("copy"), b"copy").unwrap();
    let receipts = execute(&|| {
        assert_eq!(fs::read(f.p("keep"))?, fs::read(f.p("copy"))?);
        Ok(())
    })
    .unwrap();
    assert!(receipts[0].trashed());
    assert_eq!(fs::read(f.p("bin")).unwrap(), b"copy");
    assert_eq!(fs::read(f.p("keep")).unwrap(), b"copy");
}

#[test]
fn removal_revalidates_after_journal_wait() -> Result<()> {
    struct Change(bool);
    impl Journal for Change {
        fn record(&mut self, _: &str, _: usize, phase: &str, paths: &[&Path]) -> Result<()> {
            if phase == "removing" {
                if self.0 {
                    let mut mode = fs::metadata(paths[0])?.permissions();
                    mode.set_readonly(true);
                    fs::set_permissions(paths[0], mode)?;
                } else {
                    fs::rename(paths[0], paths[0].with_file_name("gone"))?;
                }
            }
            Ok(())
        }
    }
    for permission in [true, false] {
        let f = Fixture::new();
        let original = f.p("item");
        fs::write(&original, b"private")?;
        let mode = fs::metadata(&original)?.permissions();
        let p = f.plan(Action::Delete, &[("item", "")])?;
        let result = p.execute(
            &f,
            &mut Change(permission),
            "race",
            &[],
            true,
            &Control::default(),
        );
        let path = if permission {
            fs::set_permissions(&original, mode)?;
            original
        } else {
            f.p("gone")
        };
        assert!(result.is_err());
        assert_eq!(fs::read(path)?, b"private");
    }
    Ok(())
}

#[cfg(target_os = "macos")]
#[test]
#[ignore = "requires the isolated 32 MiB image created by mount-smoke.mjs"]
fn disposable_full_volume() {
    let mount = PathBuf::from(std::env::var_os("EXPLORER_TEST_SMALL_MOUNT").unwrap());
    assert_eq!(mount.parent(), Some(Path::new("/Volumes")));
    let name = mount.file_name().unwrap().to_str().unwrap();
    assert!(
        name.starts_with("FE")
            && name.len() == 10
            && name[2..].bytes().all(|b| b.is_ascii_hexdigit())
    );
    let destination = tempfile::tempdir_in(mount).unwrap();
    let source = tempfile::tempdir().unwrap();
    let from = source.path().join("large");
    let to = destination.path().join("large");
    let bytes = vec![37; 40 << 20];
    fs::write(&from, &bytes).unwrap();
    let n = NativePlatform::default();
    let c = Control::default();
    let plan = Plan::new(
        &n,
        Action::Move,
        vec![(Some(from.clone()), Some(to.clone()))],
        &c,
    )
    .unwrap();
    let failure = plan
        .execute(&n, &mut Log, "full", &[], false, &c)
        .err()
        .unwrap();
    assert_eq!(failure.kind(), ErrorKind::StorageFull);
    assert_eq!(fs::read(from).unwrap(), bytes);
    assert!(!to.exists());
}

#[test]
#[ignore = "release throughput on a disposable local volume"]
fn transfer_benchmark() {
    use std::io::Write;
    let f = Fixture::new();
    let mut source = fs::File::create_new(f.p("source")).unwrap();
    let block: Vec<_> = (0..1_u32 << 20)
        .map(|n| n.wrapping_mul(2654435761).to_be_bytes()[0])
        .collect();
    for _ in 0..64 {
        source.write_all(&block).unwrap();
    }
    source.sync_all().unwrap();
    drop(source);
    for i in 0..3 {
        let dest = format!("copy-{i}");
        let plan = f.plan(Action::Copy, &[("source", &dest)]).unwrap();
        let start = Instant::now();
        f.run(plan).unwrap();
        let seconds = start.elapsed().as_secs_f64();
        assert_eq!(
            fs::read(f.p(&dest)).unwrap(),
            fs::read(f.p("source")).unwrap()
        );
        println!(
            "{{\"mib\":64,\"seconds\":{seconds},\"mib_s\":{}}}",
            64.0 / seconds
        );
    }
}

#[cfg(target_os = "macos")]
#[test]
#[ignore = "uses native Trash with a generated disposable file"]
fn native_checked_trash_and_restore() {
    let f = Fixture::new();
    let file = f.p("native-checked-trash.txt");
    fs::write(&file, b"disposable").unwrap();
    let c = Control::default();
    let plan = Plan::new(
        &f.native,
        Action::Trash,
        vec![(Some(file.clone()), None)],
        &c,
    )
    .unwrap();
    let receipts = plan
        .execute(&f.native, &mut Log, "checked-trash", &[], false, &c)
        .unwrap();
    assert!(!file.exists());
    let receipt = receipts.first().expect("native restore receipt");
    receipt
        .restore(&f.native, &c)
        .unwrap()
        .execute(&f.native, &mut Log, "checked-restore", &[], false, &c)
        .unwrap();
    assert_eq!(fs::read(file).unwrap(), b"disposable");
}

#[derive(Default)]
struct CleanupLog {
    events: Vec<(usize, String)>,
    fail: Option<(usize, &'static str)>,
}
impl Journal for CleanupLog {
    fn record(&mut self, _: &str, i: usize, phase: &str, _: &[&Path]) -> Result<()> {
        if self.fail == Some((i, phase)) {
            return Err(ErrorKind::StorageFull.into());
        }
        self.events.push((i, phase.to_owned()));
        Ok(())
    }
}
fn reviewed_batch(f: &Fixture) -> Plan {
    for name in ["one", "two", "three"] {
        fs::write(f.p(name), name).unwrap();
    }
    f.plan(Action::Trash, &[("one", ""), ("two", ""), ("three", "")])
        .unwrap()
}
#[test]
fn cleanup_stops_at_changed_item_and_preserves_earlier_receipts() {
    let mut f = Fixture::new();
    f.fault = "batch";
    let mut log = CleanupLog::default();
    let c = Control::default();
    let batch = reviewed_batch(&f)
        .execute_cleanup(&f, &mut log, "cleanup-test", &c, &|i| {
            if i == 1 {
                fs::write(f.p("two"), b"changed since review")?;
            }
            Ok(())
        })
        .unwrap();
    assert_eq!(
        batch.outcomes,
        [
            TrashOutcome::Moved,
            TrashOutcome::Blocked,
            TrashOutcome::NotStarted
        ]
    );
    assert!(
        log.events[..3]
            .iter()
            .all(|(_, phase)| phase == "planned Trash")
    );
    assert_eq!(log.events.last().unwrap(), &(2, "not started".into()));
    assert_eq!(fs::read(f.p("two")).unwrap(), b"changed since review");
    assert_eq!(fs::read(f.p("three")).unwrap(), b"three");
    f.run(batch.receipts[0].restore(&f, &c).unwrap()).unwrap();
    assert_eq!(fs::read(f.p("one")).unwrap(), b"one");
}
#[test]
fn cleanup_failure_before_and_after_handoff_is_reported_conservatively() {
    for phase in ["planned Trash", "trashed", "completed"] {
        let f = Fixture::new();
        let mut log = CleanupLog {
            fail: Some((if phase == "planned Trash" { 2 } else { 0 }, phase)),
            ..Default::default()
        };
        let result = reviewed_batch(&f).execute_cleanup(
            &f,
            &mut log,
            "cleanup-test",
            &Control::default(),
            &|_| Ok(()),
        );
        if phase == "planned Trash" {
            assert!(result.is_err());
            assert!(f.p("one").exists());
        } else {
            let batch = result.unwrap();
            assert!(batch.journal_incomplete);
            assert_eq!(
                batch.outcomes,
                [
                    TrashOutcome::Moved,
                    TrashOutcome::NotStarted,
                    TrashOutcome::NotStarted
                ]
            );
            assert_eq!(batch.receipts.len(), 1);
            assert_eq!(fs::read(f.p("bin")).unwrap(), b"one");
        }
        assert!(f.p("two").exists() && f.p("three").exists());
    }
    for fault in ["handoff", "false-success"] {
        let mut f = Fixture::new();
        f.fault = fault;
        let result = reviewed_batch(&f)
            .execute_cleanup(&f, &mut Log, "cleanup-test", &Control::default(), &|_| {
                Ok(())
            })
            .unwrap();
        assert_eq!(
            result.outcomes,
            [
                TrashOutcome::Uncertain,
                TrashOutcome::NotStarted,
                TrashOutcome::NotStarted
            ]
        );
        assert!(f.p("one").exists() && f.p("two").exists() && f.p("three").exists());
    }
}
#[test]
fn unavailable_trash_at_each_handoff_preserves_the_remaining_batch() -> Result<()> {
    let names = ["one", "two", "three"];
    for (stop, name) in names.iter().enumerate() {
        let mut f = Fixture::new();
        f.fault = "batch";
        f.unavailable_trash = Some(f.p(name));
        let mut log = CleanupLog::default();
        let control = Control::default();
        let batch = reviewed_batch(&f).execute_cleanup(
            &f,
            &mut log,
            "cleanup-unavailable",
            &control,
            &|_| Ok(()),
        )?;
        assert_eq!(batch.receipts.len(), stop);
        assert!(log.events.contains(&(stop, "outcome unknown".into())));
        for (i, name) in names.iter().enumerate() {
            let bin = f.p(&format!("bin-{name}"));
            if i < stop {
                assert_eq!(batch.outcomes[i], TrashOutcome::Moved);
                assert_eq!(fs::read(bin)?, name.as_bytes());
                f.run(batch.receipts[i].restore(&f, &control)?)?;
            } else {
                assert_eq!(
                    batch.outcomes[i],
                    if i == stop {
                        TrashOutcome::Uncertain
                    } else {
                        TrashOutcome::NotStarted
                    }
                );
                assert!(!bin.exists());
            }
            assert_eq!(fs::read(f.p(name))?, name.as_bytes());
        }
    }
    Ok(())
}

#[test]
fn cleanup_only_accepts_trash_and_keeps_every_verified_receipt() {
    let mut f = Fixture::new();
    f.fault = "batch";
    let c = Control::default();
    let plan = reviewed_batch(&f);
    assert!(
        f.plan(Action::Delete, &[("one", "")])
            .unwrap()
            .execute_cleanup(&f, &mut Log, "cleanup-test", &c, &|_| Ok(()))
            .is_err()
    );
    let result = plan
        .execute_cleanup(&f, &mut Log, "cleanup-test", &c, &|_| Ok(()))
        .unwrap();
    assert_eq!(result.receipts.len(), 3);
    assert_eq!(result.outcomes, [TrashOutcome::Moved; 3]);
    fs::write(f.p("three"), "new occupant").unwrap();
    assert!(result.receipts[2].restore(&f, &c).is_err());
    assert_eq!(fs::read(f.p("three")).unwrap(), b"new occupant");
    for receipt in &result.receipts[..2] {
        f.run(receipt.restore(&f, &c).unwrap()).unwrap();
    }
    assert_eq!(fs::read(f.p("one")).unwrap(), b"one");
    assert_eq!(fs::read(f.p("two")).unwrap(), b"two");
}

#[test]
fn verified_migration_keeps_source_until_checked_trash_and_supports_restore() -> Result<()> {
    let f = Fixture::new();
    fs::write(f.p("a"), b"archive")?;
    let c = Control::default();
    let proof = f
        .plan(Action::Copy, &[("a", "other/b")])?
        .migrate(&f, &mut Log, "copy", &c, 7)?;
    assert_eq!(fs::read(f.p("a"))?, b"archive");
    assert_eq!(fs::read(f.p("other/b"))?, b"archive");
    assert!(!f.p("bin").exists());
    let receipts = proof.trash(&f, &mut Log, "original", &c, &|_| Ok(()), &|| Ok(()))?;
    assert!(!f.p("a").exists());
    assert_eq!(fs::read(f.p("other/b"))?, b"archive");
    f.run(receipts[0].restore(&f, &c)?)?;
    assert_eq!(fs::read(f.p("a"))?, b"archive");
    Ok(())
}

#[test]
fn failed_migration_never_dispatches_trash() -> Result<()> {
    for fault in [
        "full",
        "denied",
        "disconnect",
        "cancel",
        "corrupt",
        "published",
        "destination",
    ] {
        let mut f = Fixture::new();
        f.fault = fault;
        fs::write(f.p("a"), b"abc")?;
        let plan = f.plan(Action::Copy, &[("a", "other/b")])?;
        assert!(
            plan.migrate(&f, &mut Log, "copy", &Control::default(), 3)
                .is_err(),
            "{fault}"
        );
        assert_eq!(fs::read(f.p("a"))?, b"abc");
        assert!(!f.p("bin").exists());
    }
    Ok(())
}

#[test]
fn changed_activity_preserves_both_migration_copies() -> Result<()> {
    let f = Fixture::new();
    fs::write(f.p("a"), b"archive")?;
    let c = Control::default();
    let proof = f
        .plan(Action::Copy, &[("a", "other/b")])?
        .migrate(&f, &mut Log, "copy", &c, 7)?;
    assert!(
        proof
            .trash(&f, &mut Log, "busy", &c, &|_| Ok(()), &|| Err(
                std::io::Error::other("busy")
            ))
            .is_err()
    );
    assert_eq!(fs::read(f.p("a"))?, b"archive");
    assert_eq!(fs::read(f.p("other/b"))?, b"archive");
    Ok(())
}

#[test]
fn restored_timestamps_cannot_hide_changes_at_commit_boundaries() -> Result<()> {
    struct Edit {
        phase: &'static str,
        target: PathBuf,
        fired: bool,
    }
    impl Journal for Edit {
        fn record(&mut self, _: &str, _: usize, phase: &str, _: &[&Path]) -> Result<()> {
            if phase == self.phase {
                self.fired = true;
                let modified = fs::metadata(&self.target)?.modified()?;
                fs::write(&self.target, b"bad")?;
                fs::File::options()
                    .write(true)
                    .open(&self.target)?
                    .set_modified(modified)?;
                assert_eq!(fs::metadata(&self.target)?.modified()?, modified);
            }
            Ok(())
        }
    }
    for (action, phase, target) in [
        (Action::Copy, "publishing", "other/.explorer-edit-0-partial"),
        (Action::Copy, "published", "other/b"),
        (Action::Copy, "retiring previous destination", "other/b"),
        (Action::Move, "verified", "other/b"),
        (Action::Move, "removing", "other/b"),
        (Action::Move, "removing", "a"),
        (Action::Move, "quarantined", ".explorer-edit-0-source"),
        (Action::Move, "quarantined", "other/b"),
    ] {
        let f = Fixture::new();
        fs::write(f.p("a"), b"new")?;
        fs::write(f.p("other/b"), b"old")?;
        let mut log = Edit {
            phase,
            target: f.p(target),
            fired: false,
        };
        let result = f.plan(action, &[("a", "other/b")])?.execute(
            &f,
            &mut log,
            "edit",
            &[Decision {
                index: 0,
                choice: Choice::Replace,
                remaining: false,
            }],
            false,
            &Control::default(),
        );
        assert!(log.fired && result.is_err(), "{phase} {target}");
        let source = if target == "a" || target.ends_with("-source") {
            b"bad"
        } else {
            b"new"
        };
        assert_eq!(fs::read(f.p("a"))?, source, "{phase}");
        let prior = if phase == "publishing" {
            "other/b"
        } else {
            "other/.explorer-edit-0-previous"
        };
        assert_eq!(fs::read(f.p(prior))?, b"old", "{phase}");
    }
    Ok(())
}

#[test]
fn failed_quarantine_record_restores_source_without_overwriting_a_new_entry() -> Result<()> {
    struct Fail(bool);
    impl Journal for Fail {
        fn record(&mut self, _: &str, _: usize, phase: &str, paths: &[&Path]) -> Result<()> {
            if phase == "quarantined" {
                if self.0 {
                    fs::write(paths[0], b"another file")?;
                }
                return Err(ErrorKind::StorageFull.into());
            }
            Ok(())
        }
    }
    for occupied in [false, true] {
        let f = Fixture::new();
        fs::write(f.p("a"), b"original")?;
        let result = f.plan(Action::Move, &[("a", "other/b")])?.execute(
            &f,
            &mut Fail(occupied),
            "io",
            &[],
            false,
            &Control::default(),
        );
        assert!(result.is_err());
        if occupied {
            assert_eq!(fs::read(f.p("a"))?, b"another file");
            assert_eq!(fs::read(f.p(".explorer-io-0-source"))?, b"original");
        } else {
            assert_eq!(fs::read(f.p("a"))?, b"original");
        }
        assert_eq!(fs::read(f.p("other/b"))?, b"original");
    }
    Ok(())
}

#[test]
fn ordinary_trash_batch_separates_uncertain_handoffs_from_unstarted_items() -> Result<()> {
    let mut f = Fixture::new();
    f.fault = "batch";
    f.unavailable_trash = Some(f.p("two"));
    let plan = reviewed_batch(&f);
    let mut log = CleanupLog::default();
    assert!(
        plan.execute(&f, &mut log, "trash", &[], false, &Control::default())
            .is_err()
    );
    assert_eq!(
        &log.events[..3],
        &[
            (0, "planned Trash".into()),
            (1, "planned Trash".into()),
            (2, "planned Trash".into())
        ]
    );
    assert!(log.events.contains(&(0, "completed".into())));
    assert!(log.events.contains(&(1, "outcome unknown".into())));
    assert_eq!(log.events.last(), Some(&(2, "not started".into())));
    for (name, value) in [("bin-one", "one"), ("two", "two"), ("three", "three")] {
        assert_eq!(fs::read_to_string(f.p(name))?, value);
    }
    Ok(())
}

#[test]
fn quarantine_cancellation_recovers_only_the_identified_source() -> Result<()> {
    struct Stop<'a>(&'a Control, bool);
    impl Journal for Stop<'_> {
        fn record(&mut self, _: &str, _: usize, phase: &str, paths: &[&Path]) -> Result<()> {
            if phase == "quarantined" {
                if self.1 {
                    fs::rename(paths[1], paths[1].with_file_name("saved"))?;
                    fs::write(paths[1], b"substitute")?;
                }
                self.0.cancel();
            }
            Ok(())
        }
    }
    for swap in [false, true] {
        let f = Fixture::new();
        let c = Control::default();
        fs::write(f.p("a"), b"original")?;
        let result = f.plan(Action::Move, &[("a", "other/b")])?.execute(
            &f,
            &mut Stop(&c, swap),
            "stop",
            &[],
            false,
            &c,
        );
        assert!(result.is_err());
        assert_eq!(fs::read(f.p("other/b"))?, b"original");
        if swap {
            assert!(!f.p("a").exists());
            assert_eq!(fs::read(f.p("saved"))?, b"original");
            assert_eq!(fs::read(f.p(".explorer-stop-0-source"))?, b"substitute");
        } else {
            assert_eq!(fs::read(f.p("a"))?, b"original");
        }
    }
    Ok(())
}
