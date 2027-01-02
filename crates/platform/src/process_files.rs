//! On-demand regular file metadata for the latest verified current-user sample.
use super::read;
use explorer_application::{
    process_safety::{Identity, MonitorOnlyReason, Owner},
    system_inventory::{
        MAX_PROCESS_FILES, ProcessFile, ProcessFileKey, ProcessFiles, ProcessSample,
    },
};
use std::{
    collections::HashMap,
    sync::{LazyLock, Mutex},
    time::{Duration, Instant},
};

const MAX_DESCRIPTORS: usize = 512;
const TTL: Duration = Duration::from_secs(60);
struct Entry {
    identity: Identity,
    key: ProcessFileKey,
    sampled: Instant,
}
static TARGETS: LazyLock<Mutex<HashMap<u32, Entry>>> = LazyLock::new(Default::default);

fn new_key() -> ProcessFileKey {
    let mut bytes = [0u8; 16];
    // SAFETY: the buffer is writable for the supplied length.
    unsafe { libc::arc4random_buf(bytes.as_mut_ptr().cast(), bytes.len()) };
    ProcessFileKey::parse(format!("{:032x}", u128::from_ne_bytes(bytes))).expect("hex key")
}
fn eligible(id: Identity, reason: MonitorOnlyReason) -> bool {
    id.pid > 1
        && matches!(id.owner,Owner::Current(uid) if uid!=0)
        && id.started.is_some_and(|t| t > 0)
        && id.image_id.is_some_and(|uuid| uuid != [0; 16])
        && reason.allows_file_lookup()
}
pub(super) fn publish(rows: Vec<(ProcessSample, Identity)>) -> Vec<ProcessSample> {
    let Ok(mut previous) = TARGETS.lock() else {
        return rows.into_iter().map(|(row, _)| row).collect();
    };
    let mut next = HashMap::new();
    let sampled = Instant::now();
    let result = rows
        .into_iter()
        .map(|(mut row, identity)| {
            if eligible(identity, row.monitor_only_reason) {
                let key = previous
                    .get(&identity.pid)
                    .filter(|old| old.identity == identity && old.sampled.elapsed() < TTL)
                    .map_or_else(new_key, |old| old.key.clone());
                row.file_key = Some(key.clone());
                next.insert(
                    identity.pid,
                    Entry {
                        identity,
                        key,
                        sampled,
                    },
                );
            }
            row
        })
        .collect();
    *previous = next;
    result
}
fn resolve(key: &ProcessFileKey) -> Option<Identity> {
    TARGETS
        .lock()
        .ok()?
        .values()
        .find(|entry| entry.key == *key && entry.sampled.elapsed() < TTL)
        .map(|entry| entry.identity)
}
pub(in crate::system_inventory) fn inspect(key: &ProcessFileKey) -> ProcessFiles {
    let Some(expected) = resolve(key) else {
        return ProcessFiles::Stale;
    };
    let pid = expected.pid as i32;
    checked(
        expected,
        || {
            if resolve(key) != Some(expected) {
                return None;
            }
            let row = read(pid, true)?;
            let target = super::protection::classify(expected.pid, &row, false);
            eligible(target.identity, target.monitor_only_reason()).then_some(target.identity)
        },
        || list(pid),
    )
}
fn checked(
    expected: Identity,
    mut current: impl FnMut() -> Option<Identity>,
    scan: impl FnOnce() -> ProcessFiles,
) -> ProcessFiles {
    if current() != Some(expected) {
        return ProcessFiles::Stale;
    }
    let result = scan();
    if current() != Some(expected) {
        return ProcessFiles::Stale;
    }
    result
}

unsafe extern "C" {
    fn explorer_regular_file(
        pid: i32,
        fd: i32,
        name: *mut u8,
        capacity: usize,
        size: *mut i64,
    ) -> i32;
}
fn list(pid: i32) -> ProcessFiles {
    let start = Instant::now();
    let mut entries = [libc::proc_fdinfo {
        proc_fd: -1,
        proc_fdtype: 0,
    }; MAX_DESCRIPTORS];
    let capacity = std::mem::size_of_val(&entries);
    // SAFETY: entries is an initialized, correctly aligned array of proc_fdinfo.
    let bytes = unsafe {
        libc::proc_pidinfo(
            pid,
            libc::PROC_PIDLISTFDS,
            0,
            entries.as_mut_ptr().cast(),
            capacity as i32,
        )
    };
    if bytes <= 0 {
        return match std::io::Error::last_os_error().raw_os_error() {
            Some(libc::EPERM | libc::EACCES) => ProcessFiles::Denied,
            _ => ProcessFiles::Unavailable,
        };
    }
    let bytes = bytes as usize;
    if bytes > capacity || !bytes.is_multiple_of(std::mem::size_of::<libc::proc_fdinfo>()) {
        return ProcessFiles::Unavailable;
    }
    let mut complete = bytes < capacity;
    let mut files = vec![];
    for entry in &entries[..bytes / std::mem::size_of::<libc::proc_fdinfo>()] {
        if entry.proc_fdtype != libc::PROX_FDTYPE_VNODE as u32 {
            continue;
        }
        if files.len() >= MAX_PROCESS_FILES || start.elapsed() >= Duration::from_millis(150) {
            complete = false;
            break;
        }
        let mut name = [0u8; 255];
        let mut size = -1;
        // SAFETY: the SDK shim copies at most name.len() bytes and writes one i64.
        let n = unsafe {
            explorer_regular_file(pid, entry.proc_fd, name.as_mut_ptr(), name.len(), &mut size)
        };
        if n == 0 {
            continue;
        }
        let Some(text) = name
            .get(..n as usize)
            .and_then(|bytes| std::str::from_utf8(bytes).ok())
        else {
            complete = false;
            continue;
        };
        files.push(ProcessFile {
            descriptor: entry.proc_fd as u32,
            name: text.into(),
            logical_bytes: u64::try_from(size).ok(),
        });
    }
    ProcessFiles::Ready { complete, files }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn fixture() -> Identity {
        Identity {
            pid: 22,
            started: Some(100),
            owner: Owner::Current(501),
            image_id: Some([1; 16]),
        }
    }
    #[test]
    fn inspection_rejects_untrusted_owners_and_protected_or_missing_identity() {
        let id = fixture();
        for owner in [
            Owner::Other,
            Owner::Privileged,
            Owner::Current(0),
            Owner::Unknown,
        ] {
            assert!(!eligible(
                Identity { owner, ..id },
                MonitorOnlyReason::ProtectionUnknown
            ));
        }
        assert!(!eligible(
            Identity {
                image_id: None,
                ..id
            },
            MonitorOnlyReason::FileExplorer
        ));
        assert!(!eligible(
            Identity {
                started: None,
                ..id
            },
            MonitorOnlyReason::ProtectionUnknown
        ));
        for reason in [
            MonitorOnlyReason::System,
            MonitorOnlyReason::Critical,
            MonitorOnlyReason::SecurityService,
        ] {
            assert!(!eligible(id, reason));
        }
        assert!(matches!(inspect(&new_key()), ProcessFiles::Stale));
    }
    #[test]
    fn changed_identity_discards_file_results() {
        let id = fixture();
        for changed in [
            None,
            Some(Identity {
                started: Some(101),
                ..id
            }),
            Some(Identity {
                owner: Owner::Other,
                ..id
            }),
            Some(Identity {
                image_id: Some([2; 16]),
                ..id
            }),
        ] {
            assert!(matches!(
                checked(id, || changed, || panic!("read after change")),
                ProcessFiles::Stale
            ));
            let mut checks = [Some(id), changed].into_iter();
            assert!(matches!(
                checked(
                    id,
                    || checks.next().unwrap(),
                    || ProcessFiles::Ready {
                        complete: true,
                        files: vec![]
                    }
                ),
                ProcessFiles::Stale
            ));
        }
    }
    #[test]
    fn reads_only_metadata_for_a_disposable_open_file() {
        use std::os::fd::AsRawFd;
        let file = tempfile::NamedTempFile::new().unwrap();
        file.as_file().set_len(23).unwrap();
        let pid = std::process::id();
        let row = super::super::processes()
            .processes
            .into_iter()
            .find(|p| p.pid == pid)
            .unwrap();
        let key = row.file_key.expect("current user process");
        let start = Instant::now();
        let ProcessFiles::Ready { files, .. } = inspect(&key) else {
            panic!("current process not inspected")
        };
        assert!(files.iter().any(|f| f.descriptor == file.as_raw_fd() as u32
            && f.logical_bytes == Some(23)
            && f.name == file.path().file_name().unwrap().to_string_lossy()));
        assert!(files.iter().all(|f| !f.name.contains('/')));
        eprintln!(
            "File inspection: {} descriptors in {:?}",
            files.len(),
            start.elapsed()
        );
    }
}
