//! Normalize host time once per interval. Per-process 100% still means one logical CPU.
use super::ResourceSample;

#[derive(Debug, PartialEq)]
pub(super) struct CpuLoad {
    pub busy: f64,
    user: f64,
    system: f64,
}

impl CpuLoad {
    pub(super) fn from_ticks(user: u64, system: u64, idle: u64) -> Option<Self> {
        let busy = user.checked_add(system)?;
        let total = busy.checked_add(idle)?;
        if total == 0 {
            return None;
        }
        let percent = |ticks: u64| ticks as f64 / total as f64 * 100.0;
        Some(Self {
            busy: percent(busy),
            user: percent(user),
            system: percent(system),
        })
    }

    pub(super) fn write_to(self, sample: &mut ResourceSample) {
        sample.cpu_percent = Some(self.busy);
        sample.cpu_user_percent = Some(self.user);
        sample.cpu_system_percent = Some(self.system);
    }
}

#[cfg(any(windows, test))]
fn windows_delta(before: [u64; 3], after: [u64; 3]) -> Option<CpuLoad> {
    let idle = after[0].checked_sub(before[0])?;
    // GetSystemTimes includes idle time in the kernel counter.
    let system = after[1].checked_sub(before[1])?.checked_sub(idle)?;
    let user = after[2].checked_sub(before[2])?;
    CpuLoad::from_ticks(user, system, idle)
}

#[cfg(windows)]
mod win {
    use super::*;
    use explorer_application::system_inventory::DiskDeviceRate;
    use windows::Win32::{
        Foundation::FILETIME,
        System::{
            Performance::*,
            Threading::{GetActiveProcessorCount, GetActiveProcessorGroupCount, GetSystemTimes},
        },
    };
    use windows_core::{PCWSTR, w};

    fn processor_count() -> Option<u32> {
        // SAFETY: no pointers. Group zero is valid for a single group.
        // A group-local GetSystemTimes result cannot describe a multi-group host.
        let groups = unsafe { GetActiveProcessorGroupCount() };
        if groups != 1 {
            return None;
        }
        // SAFETY: the group was checked above.
        let count = unsafe { GetActiveProcessorCount(0) };
        (1..=64).contains(&count).then_some(count)
    }

    fn times() -> Option<[u64; 3]> {
        let [mut idle, mut kernel, mut user] = [FILETIME::default(); 3];
        // SAFETY: all three pointers refer to writable FILETIME outputs.
        unsafe { GetSystemTimes(Some(&mut idle), Some(&mut kernel), Some(&mut user)) }.ok()?;
        Some(
            [idle, kernel, user]
                .map(|t| (u64::from(t.dwHighDateTime) << 32) | u64::from(t.dwLowDateTime)),
        )
    }

    struct Query(PDH_HQUERY);
    impl Drop for Query {
        fn drop(&mut self) {
            // SAFETY: this owns the opened query and all attached counters.
            unsafe {
                PdhCloseQuery(self.0);
            }
        }
    }

    struct Counters {
        query: Query,
        cores: Vec<Option<PDH_HCOUNTER>>,
        read: Option<PDH_HCOUNTER>,
        write: Option<PDH_HCOUNTER>,
    }

    fn start(count: u32) -> Option<Counters> {
        let mut handle = PDH_HQUERY::default();
        // SAFETY: a null source selects the local computer. The output is writable.
        if unsafe { PdhOpenQueryW(PCWSTR::null(), 0, &mut handle) } != 0 {
            return None;
        }
        let query = Query(handle);
        let add = |name: PCWSTR| {
            let mut counter = PDH_HCOUNTER::default();
            // SAFETY: callers supply a terminated name valid through the call. The query owns the counter.
            let status = unsafe { PdhAddEnglishCounterW(query.0, name, 0, &mut counter) };
            (status == 0).then_some(counter)
        };
        let cores = (0..count)
            .map(|index| {
                let name: Vec<u16> = format!(r"\Processor({index})\% Processor Time")
                    .encode_utf16()
                    .chain([0])
                    .collect();
                add(PCWSTR(name.as_ptr()))
            })
            .collect();
        // PDH disk instance labels are reusable. Keep a host aggregate rather than
        // attach history to a disk number after a hot-plug.
        let read = add(w!("\\PhysicalDisk(_Total)\\Disk Read Bytes/sec"));
        let write = add(w!("\\PhysicalDisk(_Total)\\Disk Write Bytes/sec"));
        // SAFETY: the query stays open through both reads.
        (unsafe { PdhCollectQueryData(query.0) } == 0).then_some(Counters {
            query,
            cores,
            read,
            write,
        })
    }

    fn disk_rate(counter: Option<PDH_HCOUNTER>) -> Option<u64> {
        let mut value = PDH_FMT_COUNTERVALUE::default();
        // SAFETY: the query owns this live counter and the output is writable.
        let status =
            unsafe { PdhGetFormattedCounterValue(counter?, PDH_FMT_LARGE, None, &mut value) };
        if status != 0 || !matches!(value.CStatus, PDH_CSTATUS_VALID_DATA | PDH_CSTATUS_NEW_DATA) {
            return None;
        }
        // SAFETY: the requested LARGE format selects the signed 64-bit member.
        u64::try_from(unsafe { value.Anonymous.largeValue }).ok()
    }

    fn finish(counters: Counters, output: &mut ResourceSample) -> Option<Vec<Option<f64>>> {
        // SAFETY: this is the same live query used for the baseline.
        if unsafe { PdhCollectQueryData(counters.query.0) } != 0 {
            return None;
        }
        let read = disk_rate(counters.read);
        let write = disk_rate(counters.write);
        if read.is_some() || write.is_some() {
            output.disk_devices = Some(vec![DiskDeviceRate {
                id: "windows-all".into(),
                name: "All physical disks".into(),
                aggregate: true,
                capacity_bytes: None,
                read_bytes_per_second: read,
                write_bytes_per_second: write,
            }]);
        }
        let values: Vec<_> = counters
            .cores
            .into_iter()
            .map(|counter| {
                let mut value = PDH_FMT_COUNTERVALUE::default();
                // SAFETY: the query owns the handle, the output buffer is writable.
                let status = unsafe {
                    PdhGetFormattedCounterValue(counter?, PDH_FMT_DOUBLE, None, &mut value)
                };
                if status != 0
                    || !matches!(value.CStatus, PDH_CSTATUS_VALID_DATA | PDH_CSTATUS_NEW_DATA)
                {
                    return None;
                }
                // SAFETY: PDH_FMT_DOUBLE selects this member after a successful read.
                let percent = unsafe { value.Anonymous.doubleValue };
                (0.0..=100.0).contains(&percent).then_some(percent)
            })
            .collect();
        values.iter().any(Option::is_some).then_some(values)
    }

    pub(super) fn sample(output: &mut ResourceSample) {
        let count = processor_count();
        let counters = start(count.unwrap_or(0));
        let before = times();
        std::thread::sleep(std::time::Duration::from_millis(250));
        let load = before.zip(times()).and_then(|(a, b)| windows_delta(a, b));
        let values = counters.and_then(|query| finish(query, output));
        if count.is_none() || processor_count() != count {
            return;
        }
        if let Some(load) = load {
            load.write_to(output);
        }
        output.core_percent = values;
    }
}

#[cfg(windows)]
pub(super) fn windows_sample(output: &mut ResourceSample) {
    win::sample(output);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn windows_kernel_idle_is_excluded_once_and_regressions_are_gaps() {
        assert_eq!(
            windows_delta([10, 40, 50], [70, 110, 80]),
            Some(CpuLoad {
                busy: 40.,
                user: 30.,
                system: 10.
            })
        );
        assert_eq!(windows_delta([0; 3], [40, 40, 0]).unwrap().busy, 0.);
        assert_eq!(windows_delta([0; 3], [0, 0, 10]).unwrap().busy, 100.);
        for end in [[1, 2, 3], [0, 5, 5], [2, 1, 5], [2, 5, 1], [5, 3, 4]] {
            assert!(windows_delta([1, 2, 3], end).is_none());
        }
        assert!(CpuLoad::from_ticks(u64::MAX, 1, 0).is_none());
    }
}
