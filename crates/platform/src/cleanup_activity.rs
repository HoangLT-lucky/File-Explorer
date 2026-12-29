//! Read-only foreground-user inventory and a short system disk sample.
//! No process handles with control rights, command lines or executable paths.
use explorer_application::cleanup::activity::Activity;
use std::time::Duration;
const LIMIT: usize = 4096;
const INTERVAL: Duration = Duration::from_millis(100);

pub fn sample() -> Activity {
    let mut activity = Activity {
        disk_bytes_per_second: disk_rate(),
        ..Default::default()
    };
    activity.processes = processes(&mut activity).filter(|&n| n > 0);
    activity
}

#[cfg(target_os = "macos")]
fn processes(activity: &mut Activity) -> Option<usize> {
    let mut pids = vec![0i32; LIMIT];
    let capacity = std::mem::size_of_val(&pids[..]) as i32;
    // SAFETY: PROC_UID_ONLY from sys/proc_info.h, writable PID buffer sized in bytes.
    let bytes =
        unsafe { libc::proc_listpids(4, libc::geteuid(), pids.as_mut_ptr().cast(), capacity) };
    if bytes <= 0 || bytes >= capacity || bytes % 4 != 0 {
        return None;
    }
    let mut complete = true;
    let count = bytes as usize / 4;
    for &pid in &pids[..count] {
        let mut buf = [0u8; 256];
        // SAFETY: libproc receives the capacity of a live writable byte array.
        let size = unsafe { libc::proc_name(pid, buf.as_mut_ptr().cast(), buf.len() as u32) };
        if size <= 0 || size as usize >= buf.len() {
            complete = false;
            continue;
        }
        let name = std::str::from_utf8(&buf[..size as usize])
            .ok()?
            .trim_end_matches('\0');
        if name.is_empty() {
            complete = false
        }
        activity.observe(name);
    }
    complete.then_some(count)
}

#[cfg(target_os = "macos")]
fn disk_rate() -> Option<u64> {
    crate::system_inventory::hardware_monitor::cleanup_disk_rate(INTERVAL)
}

#[cfg(windows)]
fn processes(activity: &mut Activity) -> Option<usize> {
    use windows::Win32::System::RemoteDesktop::*;
    let mut session = 0;
    let mut data = std::ptr::null_mut();
    let mut count = 0;
    // SAFETY: local session lookup and WTS version 1 with writable output pointers.
    unsafe {
        ProcessIdToSessionId(std::process::id(), &mut session).ok()?;
        WTSEnumerateProcessesW(None, 0, 1, &mut data, &mut count).ok()?;
    }
    if data.is_null() {
        return None;
    }
    let mut read = || {
        if count as usize >= LIMIT {
            return None;
        }
        // SAFETY: WTS owns count entries until WTSFreeMemory below.
        let rows = unsafe { std::slice::from_raw_parts(data, count as usize) };
        let mut seen = 0;
        for row in rows.iter().filter(|r| r.SessionId == session) {
            if row.pProcessName.is_null() {
                return None;
            }
            // SAFETY: WTS returns terminated names valid for the lifetime of the array.
            let name = unsafe { row.pProcessName.to_string() }.ok()?;
            if name.is_empty() {
                return None;
            }
            activity.observe(&name);
            seen += 1;
        }
        Some(seen)
    };
    let result = read();
    // SAFETY: the single WTS allocation is no longer borrowed.
    unsafe { WTSFreeMemory(data.cast()) };
    result
}

#[cfg(windows)]
fn disk_rate() -> Option<u64> {
    use windows::Win32::System::Performance::*;
    use windows_core::{PCWSTR, w};
    struct Query(PDH_HQUERY);
    impl Drop for Query {
        fn drop(&mut self) {
            // SAFETY: this owns the successfully opened query and its counters.
            unsafe {
                PdhCloseQuery(self.0);
            }
        }
    }
    let mut query = PDH_HQUERY::default();
    let mut counter = PDH_HCOUNTER::default();
    let mut value = PDH_FMT_COUNTERVALUE::default();
    // SAFETY: null data source selects local counters. The query outlives the counter
    // and the requested LARGE format determines which result union field is valid.
    unsafe {
        if PdhOpenQueryW(PCWSTR::null(), 0, &mut query) != 0 {
            return None;
        }
        let query = Query(query);
        if PdhAddEnglishCounterW(
            query.0,
            w!("\\PhysicalDisk(_Total)\\Disk Bytes/sec"),
            0,
            &mut counter,
        ) != 0
            || PdhCollectQueryData(query.0) != 0
        {
            return None;
        }
        std::thread::sleep(INTERVAL);
        if PdhCollectQueryData(query.0) != 0
            || PdhGetFormattedCounterValue(counter, PDH_FMT_LARGE, None, &mut value) != 0
            || value.CStatus > 1
        {
            return None;
        }
        u64::try_from(value.Anonymous.largeValue).ok()
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn activity_sample_is_bounded_and_unknown_defers() {
        let start = std::time::Instant::now();
        let state = super::sample();
        println!("{state:?} in {:?}", start.elapsed());
        if state.processes.is_none() || state.disk_bytes_per_second.is_none() {
            assert!(state.check().is_err())
        }
        assert!(start.elapsed() < std::time::Duration::from_secs(5));
    }
}
