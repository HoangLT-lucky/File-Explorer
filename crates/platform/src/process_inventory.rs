// macOS libproc read-only sampling; no command arguments or process control.
use super::native::{discover, roots};
use explorer_application::system_inventory::InstalledApplication;
use explorer_application::system_inventory::{ProcessInventory, ProcessSample};
use std::{
    collections::HashMap,
    os::unix::ffi::OsStrExt,
    path::{Path, PathBuf},
    time::{Duration, Instant},
};

const CAP: usize = 2048;
const BUDGET: Duration = Duration::from_secs(2);
struct Counters {
    start: (u64, u64),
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
    let (cpu_ns, disk) = if ok {
        // SAFETY: success initializes the requested flavor.
        let u = unsafe { usage.assume_init() };
        (
            u.ri_user_time
                .checked_add(u.ri_system_time)
                .and_then(cpu_ns),
            Some((u.ri_diskio_bytesread, u.ri_diskio_byteswritten)),
        )
    } else {
        (None, None)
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
    if identity(&task(pid)?) != identity(&info) {
        return None;
    }
    Some(Counters {
        start: identity(&info),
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
    let mut pids = vec![0i32; CAP];
    // SAFETY: buffer is a PID array and byte size matches its capacity.
    let count = unsafe {
        libc::proc_listallpids(
            pids.as_mut_ptr().cast(),
            (CAP * std::mem::size_of::<i32>()) as i32,
        )
    };
    if count <= 0 {
        return (HashMap::new(), false, 0);
    }
    let mut complete = (count as usize) < CAP;
    pids.truncate((count as usize).min(CAP));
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
fn matching_app<'a>(
    path: &Path,
    apps: &'a [(InstalledApplication, PathBuf)],
) -> Option<&'a InstalledApplication> {
    apps.iter()
        .filter(|(_, bundle)| {
            path.strip_prefix(bundle)
                .is_ok_and(|relative| relative.starts_with("Contents"))
        })
        .max_by_key(|(_, bundle)| bundle.components().count())
        .map(|(app, _)| app)
}
fn sample(
    pid: i32,
    before: Option<&Counters>,
    after: Counters,
    apps: &[(InstalledApplication, PathBuf)],
) -> ProcessSample {
    let previous = before.filter(|a| a.start == after.start);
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
    ProcessSample {
        pid: pid as u32,
        instance_id: (after.start.0 > 0)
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
    let (apps, apps_complete) = discover(&roots());
    let (before, first_complete, _) = snapshot(false);
    std::thread::sleep(Duration::from_millis(250));
    let (after, second_complete, unavailable) = snapshot(true);
    let mut processes: Vec<_> = after
        .into_iter()
        .map(|(pid, a)| sample(pid, before.get(&pid), a, &apps))
        .collect();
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
    fn rates_require_valid_counters_and_elapsed() {
        assert_eq!(delta(Some(100), Some(200), 0.5), Some(200.0));
        assert_eq!(delta(Some(200), Some(100), 0.5), None);
        assert_eq!(delta(None, Some(200), 0.5), None);
        assert_eq!(delta(Some(100), Some(200), 0.0), None);
    }
    #[test]
    fn exact_bundle_component_matching() {
        let apps = vec![(
            InstalledApplication {
                key: "a".into(),
                name: "Example".into(),
                location: "/Applications/Example.app".into(),
                scope: "Local",
            },
            PathBuf::from("/Applications/Example.app"),
        )];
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
        assert!(matching_app(Path::new("/tmp/Example"), &apps).is_none());
    }
    #[test]
    fn restarted_pid_has_no_rate() {
        let now = Instant::now();
        let counters = |start, sampled| Counters {
            start,
            sampled,
            cpu_ns: Some(100),
            disk: Some((100, 100)),
            resident: 42,
            name: "test".into(),
            path: None,
        };
        let a = counters((1, 0), now);
        let b = counters((2, 0), now + Duration::from_millis(250));
        let result = sample(123, Some(&a), b, &[]);
        assert_eq!(result.instance_id.as_deref(), Some("123:2:0"));
        let same = sample(
            123,
            Some(&a),
            counters((1, 0), now + Duration::from_millis(250)),
            &[],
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
        let after = read(pid, false).expect("current process");
        let measured = sample(pid, Some(&before), after, &[])
            .cpu_percent
            .expect("CPU rate");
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
        assert!(s.processes.len() <= CAP);
        assert!(start.elapsed() < Duration::from_secs(8));
        assert!(
            s.processes
                .iter()
                .all(|p| p.cpu_percent.is_none_or(|v| v.is_finite() && v >= 0.0))
        );
        eprintln!(
            "process sample: {} accessible, {} unavailable, {:?}",
            s.processes.len(),
            s.unavailable,
            start.elapsed()
        );
    }
}
