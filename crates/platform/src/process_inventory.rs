// macOS libproc read-only sampling; no command arguments or process control.
use super::native::activity_inventory;
use explorer_application::process_safety::{Identity, KernelState, Owner};
use explorer_application::system_inventory::{ApplicationScope, ProcessOwner, ProcessStatus};
use explorer_application::system_inventory::{InstalledApplication, MAX_PROCESSES};
use explorer_application::system_inventory::{ProcessInventory, ProcessSample};
use std::{
    collections::HashMap,
    os::unix::ffi::OsStrExt,
    path::{Path, PathBuf},
    time::{Duration, Instant},
};

#[path = "process_files.rs"]
pub(super) mod files;
#[path = "graceful_quit.rs"]
pub(super) mod graceful;
#[path = "process_protection.rs"]
mod protection;

const BUDGET: Duration = Duration::from_secs(2);
struct Counters {
    kernel: KernelState,
    status: Option<ProcessStatus>,
    parent_pid: u32,
    thread_count: Option<u32>,
    start: (u64, u64),
    owner: Owner,
    image_id: Option<[u8; 16]>,
    cpu_ns: Option<u64>,
    resident: u64,
    disk: Option<(u64, u64)>,
    sampled: Instant,
    name: String,
    path: Option<PathBuf>,
}
fn task(pid: i32) -> Option<libc::proc_taskallinfo> {
    let mut info = std::mem::MaybeUninit::<libc::proc_taskallinfo>::zeroed();
    let size = std::mem::size_of::<libc::proc_taskallinfo>() as i32;
    // SAFETY: buffer and size match the requested libproc flavor.
    let count = unsafe {
        libc::proc_pidinfo(
            pid,
            libc::PROC_PIDTASKALLINFO,
            0,
            info.as_mut_ptr().cast(),
            size,
        )
    };
    if count != size {
        return None;
    }
    // SAFETY: the full structure was written.
    Some(unsafe { info.assume_init() })
}
fn identity(info: &libc::proc_taskallinfo) -> (u64, u64) {
    (info.pbsd.pbi_start_tvsec, info.pbsd.pbi_start_tvusec)
}
fn process_status(value: u32) -> Option<ProcessStatus> {
    // BSD process state is a snapshot. Runnable does not imply CPU use.
    Some(match value {
        libc::SIDL => ProcessStatus::Starting,
        libc::SRUN => ProcessStatus::Runnable,
        libc::SSLEEP => ProcessStatus::Sleeping,
        libc::SSTOP => ProcessStatus::Stopped,
        libc::SZOMB => ProcessStatus::Zombie,
        _ => return None,
    })
}
fn credentials(info: &libc::proc_taskallinfo) -> [u32; 3] {
    [info.pbsd.pbi_uid, info.pbsd.pbi_ruid, info.pbsd.pbi_svuid]
}

fn owner(ids: [u32; 3], current: u32) -> Owner {
    if ids.contains(&0) {
        Owner::Privileged
    } else if ids.contains(&u32::MAX) || ids != [ids[0]; 3] || current == u32::MAX {
        Owner::Unknown
    } else if ids[0] == current {
        Owner::Current(current.into())
    } else {
        Owner::Other
    }
}

#[allow(deprecated)] // Stable Darwin ABI via libc.
fn cpu_ns(ticks: u64) -> Option<u64> {
    static TIMEBASE: std::sync::OnceLock<Option<(u32, u32)>> = std::sync::OnceLock::new();
    let (numer, denom) = (*TIMEBASE.get_or_init(|| {
        let mut info = std::mem::MaybeUninit::<libc::mach_timebase_info>::zeroed();
        // SAFETY: writable buffer for the Darwin timebase struct.
        if unsafe { libc::mach_timebase_info(info.as_mut_ptr()) } != 0 {
            return None;
        }
        // SAFETY: success initializes the structure.
        let info = unsafe { info.assume_init() };
        (info.numer > 0 && info.denom > 0).then_some((info.numer, info.denom))
    }))?;
    u64::try_from(u128::from(ticks) * u128::from(numer) / u128::from(denom)).ok()
}
fn read(pid: i32, with_path: bool) -> Option<Counters> {
    let info = task(pid)?;
    let mut usage = std::mem::MaybeUninit::<libc::rusage_info_v2>::zeroed();
    // SAFETY: libproc expects a flavor-specific writable structure behind this opaque pointer.
    let ok =
        unsafe { libc::proc_pid_rusage(pid, libc::RUSAGE_INFO_V2, usage.as_mut_ptr().cast()) } == 0;
    let (cpu_ns, disk, image_id) = if ok {
        // SAFETY: success initializes the requested flavor.
        let u = unsafe { usage.assume_init() };
        (
            u.ri_user_time
                .checked_add(u.ri_system_time)
                .and_then(cpu_ns),
            Some((u.ri_diskio_bytesread, u.ri_diskio_byteswritten)),
            (u.ri_uuid != [0; 16]).then_some(u.ri_uuid),
        )
    } else {
        (None, None, None)
    };
    let sampled = Instant::now();
    let name: Vec<u8> = info
        .pbsd
        .pbi_name
        .iter()
        .map(|&c| c as u8)
        .take_while(|&c| c != 0)
        .collect();
    let path = if with_path {
        let mut buf = [0u8; 4096];
        // SAFETY: buffer has the stated capacity.
        let n = unsafe { libc::proc_pidpath(pid, buf.as_mut_ptr().cast(), buf.len() as u32) };
        if n > 0 && (n as usize) < buf.len() {
            let end = buf.iter().position(|&b| b == 0).unwrap_or(buf.len());
            Some(PathBuf::from(std::ffi::OsStr::from_bytes(&buf[..end])))
        } else {
            None
        }
    } else {
        None
    };
    // Reject a PID substituted while collecting metrics or executable path.
    let last = task(pid)?;
    if last.pbsd.pbi_pid != pid as u32
        || info.pbsd.pbi_pid != last.pbsd.pbi_pid
        || identity(&last) != identity(&info)
        || credentials(&last) != credentials(&info)
    {
        return None;
    }
    Some(Counters {
        kernel: protection::kernel(&info.pbsd, &last.pbsd),
        status: process_status(info.pbsd.pbi_status),
        parent_pid: info.pbsd.pbi_ppid,
        thread_count: u32::try_from(info.ptinfo.pti_threadnum).ok(),
        start: identity(&info),
        // SAFETY: geteuid has no arguments or preconditions.
        owner: owner(credentials(&info), unsafe { libc::geteuid() }),
        image_id,
        cpu_ns,
        resident: info.ptinfo.pti_resident_size,
        disk,
        sampled,
        name: if name.is_empty() {
            format!("Process {pid}")
        } else {
            String::from_utf8_lossy(&name).into_owned()
        },
        path,
    })
}
fn snapshot(with_path: bool) -> (HashMap<i32, Counters>, bool, u32) {
    let mut pids = vec![0i32; MAX_PROCESSES];
    // SAFETY: buffer is a PID array and byte size matches its capacity.
    let count = unsafe {
        libc::proc_listallpids(
            pids.as_mut_ptr().cast(),
            (MAX_PROCESSES * std::mem::size_of::<i32>()) as i32,
        )
    };
    if count <= 0 {
        return (HashMap::new(), false, 0);
    }
    let mut complete = (count as usize) < MAX_PROCESSES;
    pids.truncate((count as usize).min(MAX_PROCESSES));
    let start = Instant::now();
    let mut unavailable = 0;
    let mut result = HashMap::new();
    for pid in pids.into_iter().filter(|&pid| pid > 0) {
        if start.elapsed() >= BUDGET {
            complete = false;
            break;
        }
        match read(pid, with_path) {
            Some(sample) => {
                result.insert(pid, sample);
            }
            None => {
                unavailable += 1;
            }
        }
    }
    (result, complete, unavailable)
}
fn delta(a: Option<u64>, b: Option<u64>, elapsed: f64) -> Option<f64> {
    if elapsed <= 0.0 {
        return None;
    }
    Some(b?.checked_sub(a?)? as f64 / elapsed)
}
type Bundles = HashMap<PathBuf, InstalledApplication>;

fn matching_app<'a>(path: &Path, apps: &'a Bundles) -> Option<&'a InstalledApplication> {
    // Walk outward from the image. A nested helper belongs to the closest
    // discovered bundle, even when it has its own undiscovered .app directory.
    if !path.is_absolute()
        || path
            .components()
            .any(|part| part == std::path::Component::ParentDir)
    {
        return None;
    }
    path.parent()?
        .ancestors()
        .filter(|dir| dir.file_name().is_some_and(|name| name == "Contents"))
        .find_map(|dir| apps.get(dir.parent()?))
}
fn sampled_identity(pid: u32, after: &Counters) -> Identity {
    let started = after
        .start
        .0
        .checked_mul(1_000_000)
        .and_then(|s| s.checked_add(after.start.1))
        .filter(|_| after.start.0 > 0 && after.start.1 < 1_000_000);

    Identity {
        pid,
        started,
        owner: after.owner,
        image_id: after.image_id,
    }
}

fn sample(pid: i32, before: Option<&Counters>, after: Counters, apps: &Bundles) -> ProcessSample {
    let previous = before.filter(|a| {
        a.start.0 != 0
            && a.start == after.start
            && a.image_id == after.image_id
            && a.owner == after.owner
    });
    let elapsed = previous
        .map(|a| {
            after
                .sampled
                .saturating_duration_since(a.sampled)
                .as_secs_f64()
        })
        .unwrap_or(0.0);
    let cpu = delta(previous.and_then(|a| a.cpu_ns), after.cpu_ns, elapsed).map(|v| v / 1e7);
    let read = delta(
        previous.and_then(|a| a.disk.map(|d| d.0)),
        after.disk.map(|d| d.0),
        elapsed,
    )
    .map(|v| v as u64);
    let write = delta(
        previous.and_then(|a| a.disk.map(|d| d.1)),
        after.disk.map(|d| d.1),
        elapsed,
    )
    .map(|v| v as u64);
    let app = after
        .path
        .as_deref()
        .and_then(|path| matching_app(path, apps));
    let pid = pid as u32;
    let target = protection::classify(
        pid,
        &after,
        app.is_some_and(|a| a.scope == ApplicationScope::System),
    );
    let started = target.identity.started;
    ProcessSample {
        quit_key: None,
        file_key: None,
        monitor_only_reason: target.monitor_only_reason(),
        status: after.status,
        owner: match after.owner {
            Owner::Current(_) => Some(ProcessOwner::CurrentUser),
            Owner::Privileged => Some(ProcessOwner::Privileged),
            Owner::Other => Some(ProcessOwner::OtherUser),
            Owner::Unknown => None,
        },
        parent_pid: Some(after.parent_pid),
        thread_count: after.thread_count,
        cpu_time_ms: after.cpu_ns.map(|n| n / 1_000_000),
        started_unix_ms: started.map(|n| n / 1_000),
        pid,
        instance_id: started
            .is_some()
            .then(|| format!("{pid}:{}:{}", after.start.0, after.start.1)),
        name: after.name,
        app_key: app.map(|a| a.key.clone()),
        app_name: app.map(|a| a.name.clone()),
        cpu_percent: cpu,
        resident_bytes: Some(after.resident),
        read_bytes_per_second: read,
        write_bytes_per_second: write,
    }
}
pub(super) fn processes() -> ProcessInventory {
    let (apps, apps_complete) = activity_inventory();
    let apps: Bundles = apps.into_iter().map(|(app, path)| (path, app)).collect();
    let (before, first_complete, _) = snapshot(false);
    std::thread::sleep(Duration::from_millis(250));
    let (after, second_complete, unavailable) = snapshot(true);
    let mut rows: Vec<_> = after
        .into_iter()
        .map(|(pid, a)| {
            let identity = sampled_identity(pid as u32, &a);
            let image = a.path.as_deref().and_then(graceful::product);
            (sample(pid, before.get(&pid), a, &apps), identity, image)
        })
        .collect();
    graceful::publish(&mut rows);
    let mut processes = files::publish(rows.into_iter().map(|(row, id, _)| (row, id)).collect());
    processes.sort_by_key(|p| p.pid);
    ProcessInventory {
        supported: true,
        complete: apps_complete && first_complete && second_complete && unavailable == 0,
        unavailable,
        processes,
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn unknown_process_states_do_not_imply_sleep_or_cpu_use() {
        assert_eq!(process_status(libc::SRUN), Some(ProcessStatus::Runnable));
        assert_eq!(process_status(libc::SSTOP), Some(ProcessStatus::Stopped));
        assert_eq!(process_status(libc::SZOMB), Some(ProcessStatus::Zombie));
        assert_eq!(process_status(u32::MAX), None);
    }
    #[test]
    fn rates_require_valid_counters_and_elapsed() {
        assert_eq!(delta(Some(100), Some(200), 0.5), Some(200.0));
        assert_eq!(delta(Some(200), Some(100), 0.5), None);
        assert_eq!(delta(None, Some(200), 0.5), None);
        assert_eq!(delta(Some(100), Some(200), 0.0), None);
    }
    #[test]
    fn exact_bundle_component_matching() {
        let apps = Bundles::from([(
            PathBuf::from("/Applications/Example.app"),
            InstalledApplication {
                key: "a".into(),
                name: "Example".into(),
                location: "/Applications/Example.app".into(),
                scope: explorer_application::system_inventory::ApplicationScope::Local,
            },
        )]);
        assert!(
            matching_app(
                Path::new("/Applications/Example.app/Contents/MacOS/Helper"),
                &apps
            )
            .is_some()
        );
        assert!(
            matching_app(
                Path::new("/Applications/Example.app.fake/Contents/MacOS/Helper"),
                &apps
            )
            .is_none()
        );
        for other in [
            "/tmp/Example",
            "/Applications/Example.app/Contents",
            "/Applications/Example.app/Contents2/MacOS/Helper",
            "/Applications/Example.app/Contents/../../Other.app/Contents/MacOS/Helper",
        ] {
            assert!(matching_app(Path::new(other), &apps).is_none());
        }
    }
    #[test]
    fn nested_helpers_match_only_the_nearest_discovered_bundle() {
        let mut apps = Bundles::new();
        let outer = "/Applications/Editor.app";
        let nested = "/Applications/Editor.app/Contents/Frameworks/Editor.app";
        let helper = Path::new(
            "/Applications/Editor.app/Contents/Frameworks/Editor.app/Contents/MacOS/Helper",
        );
        for (key, location) in [("outer", outer), ("nested", nested)] {
            apps.insert(
                location.into(),
                InstalledApplication {
                    key: key.into(),
                    name: "Editor".into(),
                    location: location.into(),
                    scope: ApplicationScope::Local,
                },
            );
            assert_eq!(matching_app(helper, &apps).unwrap().key, key);
        }
    }
    #[test]
    fn creative_helper_is_linked_but_never_published_as_a_quit_candidate() {
        use explorer_application::system_inventory::CreativeProfile;
        let dir = "/Applications/Adobe Photoshop 2026/Adobe Photoshop 2026.app";
        let apps = Bundles::from([(
            dir.into(),
            InstalledApplication {
                key: "abcd".into(),
                name: "Adobe Photoshop 2026".into(),
                location: dir.into(),
                scope: ApplicationScope::Local,
            },
        )]);
        let now = Instant::now();
        let counters = |sampled, written| Counters {
            kernel: KernelState::Ordinary,
            status: Some(ProcessStatus::Runnable),
            parent_pid: 1,
            thread_count: Some(3),
            start: (7, 0),
            owner: Owner::Current(501),
            image_id: Some([1; 16]),
            sampled,
            cpu_ns: Some(100),
            disk: Some((0, written)),
            resident: 42,
            name: "Worker".into(),
            path: Some(Path::new(dir).join("Contents/Frameworks/Helper.app/Contents/MacOS/Helper")),
        };
        let before = counters(now, 0);
        let after = counters(now + Duration::from_millis(250), 1000);
        let id = sampled_identity(123, &after);
        let row = sample(123, Some(&before), after, &apps);
        assert_eq!(row.creative_profile(), Some(CreativeProfile::Photoshop));
        assert_eq!(row.write_bytes_per_second, Some(4000));
        // Deliberately supply conflicting eligibility. Never open a process.
        let product = graceful::product(Path::new(
            "/Applications/Firefox.app/Contents/MacOS/firefox",
        ))
        .unwrap();
        let mut rows = [(row, id, Some(product))];
        graceful::publish(&mut rows);
        assert!(rows[0].0.quit_key.is_none());
    }

    #[test]
    fn process_credentials_must_match_and_never_trust_elevated_owners() {
        assert!(matches!(owner([501; 3], 501), Owner::Current(501)));
        assert!(matches!(owner([502; 3], 501), Owner::Other));
        assert!(matches!(owner([501, 502, 501], 501), Owner::Unknown));
        assert!(matches!(owner([u32::MAX; 3], 501), Owner::Unknown));
        assert!(matches!(owner([501, 501, 0], 501), Owner::Privileged));
        assert!(matches!(owner([0; 3], 0), Owner::Privileged));
    }
    #[test]
    fn restarted_pid_has_no_rate() {
        let now = Instant::now();
        let counters = |start, sampled| Counters {
            kernel: KernelState::Ordinary,
            status: Some(ProcessStatus::Sleeping),
            parent_pid: 1,
            thread_count: Some(3),
            start,
            owner: Owner::Current(501),
            image_id: Some([1; 16]),
            sampled,
            cpu_ns: Some(100),
            disk: Some((100, 100)),
            resident: 42,
            name: "test".into(),
            path: Some("/Applications/Editor.app/Contents/MacOS/Editor".into()),
        };
        let a = counters((1, 0), now);
        let b = counters((2, 0), now + Duration::from_millis(250));
        let result = sample(123, Some(&a), b, &Bundles::new());
        assert_eq!(result.status, Some(ProcessStatus::Sleeping));
        assert_eq!(result.parent_pid, Some(1));
        assert_eq!(result.owner, Some(ProcessOwner::CurrentUser));
        assert_eq!(result.thread_count, Some(3));
        assert_eq!(result.started_unix_ms, Some(2000));
        assert_eq!(result.cpu_time_ms, Some(0));
        assert_eq!(result.instance_id.as_deref(), Some("123:2:0"));
        let same = sample(
            123,
            Some(&a),
            counters((1, 0), now + Duration::from_millis(250)),
            &Bundles::new(),
        );
        use explorer_application::process_safety::MonitorOnlyReason;
        assert_eq!(
            same.monitor_only_reason,
            MonitorOnlyReason::ProtectionUnknown
        );
        let mut changed = counters((1, 0), now + Duration::from_millis(250));
        changed.image_id = Some([2; 16]);
        assert!(
            sample(123, Some(&a), changed, &Bundles::new())
                .cpu_percent
                .is_none()
        );
        assert_ne!(same.instance_id, result.instance_id);
        assert_eq!(result.cpu_percent, None);
        assert_eq!(result.read_bytes_per_second, None);
        assert_eq!(result.write_bytes_per_second, None);
        assert_eq!(result.resident_bytes, Some(42));
    }
    #[test]
    fn cpu_units_against_busy_current_thread() {
        let pid = std::process::id() as i32;
        let before = read(pid, false).expect("current process");
        let start = Instant::now();
        while start.elapsed() < Duration::from_millis(300) {
            std::hint::black_box(start.elapsed());
        }
        let after = read(pid, true).expect("current process");
        let row = sample(pid, Some(&before), after, &Bundles::new());
        assert_eq!(
            row.monitor_only_reason,
            explorer_application::process_safety::MonitorOnlyReason::FileExplorer
        );
        assert!(row.thread_count.is_some_and(|n| n > 0));
        assert!(row.started_unix_ms.is_some_and(|n| n > 0));
        assert!(row.cpu_time_ms.is_some_and(|n| n > 0));
        assert!(row.status.is_some());
        let measured = row.cpu_percent.expect("CPU rate");
        eprintln!("Busy thread CPU: {measured:.1}%");
        assert!(
            (20.0..=200.0).contains(&measured),
            "unexpected busy thread rate {measured}"
        );
    }
    #[test]
    fn live_sample_is_bounded() {
        let start = Instant::now();
        let s = processes();
        assert!(s.supported);
        assert!(s.processes.len() <= MAX_PROCESSES);
        assert!(start.elapsed() < Duration::from_secs(8));
        assert!(
            s.processes
                .iter()
                .all(|p| p.cpu_percent.is_none_or(|v| v.is_finite() && v >= 0.0))
        );
        let mut counts = HashMap::new();
        let mut seen = std::collections::HashSet::new();
        for row in &s.processes {
            assert!(seen.insert(row.pid));
            assert_eq!(row.app_key.is_some(), row.app_name.is_some());
            if let Some(key) = &row.app_key {
                *counts.entry(key).or_insert(0usize) += 1;
            }
        }
        eprintln!(
            "process columns: {} states, {} owners, {} thread counts, {} CPU times, {} starts",
            s.processes.iter().filter(|p| p.status.is_some()).count(),
            s.processes.iter().filter(|p| p.owner.is_some()).count(),
            s.processes
                .iter()
                .filter(|p| p.thread_count.is_some())
                .count(),
            s.processes
                .iter()
                .filter(|p| p.cpu_time_ms.is_some())
                .count(),
            s.processes
                .iter()
                .filter(|p| p.started_unix_ms.is_some())
                .count()
        );
        eprintln!(
            "process sample: {} accessible, {} unavailable, {} matched across {} apps, {} multi-process, {:?}",
            s.processes.len(),
            s.unavailable,
            counts.values().sum::<usize>(),
            counts.len(),
            counts.values().filter(|&&n| n > 1).count(),
            start.elapsed()
        );
    }
}
