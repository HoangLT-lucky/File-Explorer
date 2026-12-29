//! Stop a disposable journal writer without running SQLite or Rust destructors.
use explorer_application::operations::Journal;
use explorer_infrastructure::journal::OperationJournal;
use std::{fs, path::Path, process::Command};

#[test]
fn cleanup_interruption_is_reported_without_replay() {
    const CHILD: &str = "EXPLORER_TEST_JOURNAL_CHILD";
    const INTERRUPTED: i32 = 73;
    if std::env::var_os(CHILD).is_some() {
        let state = Path::new("fixture-journal");
        fs::create_dir(state).unwrap();
        let mut journal = OperationJournal::open(state).unwrap();
        for name in ["planned", "pending", "receipt", "complete"] {
            let id = format!("cleanup-{name}");
            let source = Path::new(name);
            journal.record(&id, 0, "planned Trash", &[source]).unwrap();
            if name == "planned" {
                continue;
            }
            journal.record(&id, 0, "trashing", &[source]).unwrap();
            if name == "pending" {
                continue;
            }
            journal
                .record(&id, 0, "trashed", &[source, Path::new("bin")])
                .unwrap();
            if name == "complete" {
                journal.record(&id, 0, "completed", &[]).unwrap();
            }
        }
        std::process::exit(INTERRUPTED);
    }

    let fixture = tempfile::tempdir().unwrap();
    let root = fixture.path();
    for name in ["planned", "pending", "receipt", "complete"] {
        fs::write(root.join(name), name).unwrap();
    }
    let result = Command::new(std::env::current_exe().unwrap())
        .current_dir(root)
        .env(CHILD, "1")
        .args(["--exact", "cleanup_interruption_is_reported_without_replay"])
        .output()
        .unwrap();
    assert_eq!(result.status.code(), Some(INTERRUPTED), "{result:?}");

    for _ in 0..2 {
        let journal = OperationJournal::open(&root.join("fixture-journal")).unwrap();
        assert_eq!(journal.interrupted().unwrap(), 3);
        let history = journal.cleanup_history().unwrap();
        assert_eq!(history.len(), 4);
        for (row, (name, status)) in history.iter().zip([
            ("complete", "Moved to Trash"),
            ("receipt", "Moved to Trash (journal interrupted)"),
            (
                "pending",
                "Outcome unknown. Check Trash and original folder",
            ),
            ("planned", "Interrupted before Trash"),
        ]) {
            assert!(row.ends_with(&format!(" · {status} · {name:?}")), "{row}");
            assert_eq!(fs::read(root.join(name)).unwrap(), name.as_bytes());
        }
    }
}
