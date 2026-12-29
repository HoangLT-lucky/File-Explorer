//! Read-only macOS interface counters and public power/thermal APIs.
use explorer_application::system_inventory::{DiskDeviceRate, ResourceSample, ThermalState};
use std::{
    collections::BTreeMap,
    ffi::{CStr, c_void},
    time::Instant,
};

type Counters = BTreeMap<u16, (u64, u64)>;
pub(super) struct NetworkSnapshot {
    at: Instant,
    counters: Counters,
}

fn parse_interfaces(data: &[u8]) -> Option<Counters> {
    let mut result = BTreeMap::new();
    let mut offset = 0;
    while offset < data.len() {
        let rest = data.get(offset..)?;
        let len = u16::from_ne_bytes(rest.get(..2)?.try_into().ok()?) as usize;
        if len < 4 || len > rest.len() {
            return None;
        }
        if rest[2] == libc::RTM_VERSION as u8 && rest[3] == libc::RTM_IFINFO2 as u8 {
            if len < std::mem::size_of::<libc::if_msghdr2>() {
                return None;
            }
            // SAFETY: length has been validated; routing records may be unaligned.
            let info = unsafe { rest.as_ptr().cast::<libc::if_msghdr2>().read_unaligned() };
            let flags = info.ifm_flags;
            if flags & (libc::IFF_UP | libc::IFF_RUNNING) == (libc::IFF_UP | libc::IFF_RUNNING)
                && flags & libc::IFF_LOOPBACK == 0
                && result
                    .insert(
                        info.ifm_index,
                        (info.ifm_data.ifi_ibytes, info.ifm_data.ifi_obytes),
                    )
                    .is_some()
            {
                return None;
            }
        }
        offset += len;
    }
    Some(result)
}

pub(super) fn network_snapshot() -> Option<NetworkSnapshot> {
    let mut mib = [libc::CTL_NET, libc::PF_ROUTE, 0, 0, libc::NET_RT_IFLIST2, 0];
    let mut size = 0usize;
    // SAFETY: fixed read-only MIB, initialized length output; no input value.
    let code = unsafe {
        libc::sysctl(
            mib.as_mut_ptr(),
            mib.len() as u32,
            std::ptr::null_mut(),
            &mut size,
            std::ptr::null_mut(),
            0,
        )
    };
    if code != 0 || size == 0 || size > 1024 * 1024 {
        return None;
    }
    let mut buffer = vec![0u8; size];
    // SAFETY: buffer is initialized and sized by previous query; kernel may fail if list changes.
    let code = unsafe {
        libc::sysctl(
            mib.as_mut_ptr(),
            mib.len() as u32,
            buffer.as_mut_ptr().cast(),
            &mut size,
            std::ptr::null_mut(),
            0,
        )
    };
    if code != 0 || size > buffer.len() {
        return None;
    }
    Some(NetworkSnapshot {
        at: Instant::now(),
        counters: parse_interfaces(&buffer[..size])?,
    })
}

pub(super) fn network_rate(a: NetworkSnapshot, b: NetworkSnapshot) -> Option<(u64, u64, u32)> {
    let elapsed = b.at.checked_duration_since(a.at)?.as_secs_f64();
    if !(0.05..=5.0).contains(&elapsed)
        || a.counters.is_empty()
        || a.counters.len() != b.counters.len()
    {
        return None;
    }
    let (mut receive, mut send) = (0u64, 0u64);
    for (index, (rx, tx)) in &a.counters {
        let (new_rx, new_tx) = b.counters.get(index)?;
        receive = receive.checked_add(new_rx.checked_sub(*rx)?)?;
        send = send.checked_add(new_tx.checked_sub(*tx)?)?;
    }
    Some((
        (receive as f64 / elapsed).round() as u64,
        (send as f64 / elapsed).round() as u64,
        u32::try_from(b.counters.len()).ok()?,
    ))
}

type Cf = *const c_void;
#[link(name = "IOKit", kind = "framework")]
unsafe extern "C" {
    fn IOServiceMatching(name: *const libc::c_char) -> Cf;
    fn IOServiceGetMatchingServices(port: u32, matching: Cf, iterator: *mut u32) -> i32;
    fn IOIteratorNext(iterator: u32) -> u32;
    fn IOObjectRelease(object: u32) -> i32;
    fn IORegistryEntryGetRegistryEntryID(entry: u32, id: *mut u64) -> i32;
    fn IORegistryEntryGetChildIterator(
        entry: u32,
        plane: *const libc::c_char,
        iterator: *mut u32,
    ) -> i32;
    fn IOObjectConformsTo(object: u32, class: *const libc::c_char) -> libc::boolean_t;
    fn IORegistryEntryCreateCFProperty(entry: u32, key: Cf, allocator: Cf, options: u32) -> Cf;
    fn IOPSCopyPowerSourcesInfo() -> Cf;
    fn IOPSCopyPowerSourcesList(info: Cf) -> Cf;
    fn IOPSGetPowerSourceDescription(info: Cf, source: Cf) -> Cf;
    fn IOPSGetProvidingPowerSourceType(info: Cf) -> Cf;
}
#[link(name = "CoreFoundation", kind = "framework")]
unsafe extern "C" {
    fn CFRelease(value: Cf);
    fn CFArrayGetCount(array: Cf) -> isize;
    fn CFArrayGetValueAtIndex(array: Cf, index: isize) -> Cf;
    fn CFStringCreateWithCString(allocator: Cf, value: *const libc::c_char, encoding: u32) -> Cf;
    fn CFDictionaryGetValue(dictionary: Cf, key: Cf) -> Cf;
    fn CFGetTypeID(value: Cf) -> usize;
    fn CFStringGetTypeID() -> usize;
    fn CFStringGetCString(value: Cf, buffer: *mut libc::c_char, length: isize, encoding: u32)
    -> u8;
    fn CFBooleanGetTypeID() -> usize;
    fn CFNumberGetTypeID() -> usize;
    fn CFDictionaryGetTypeID() -> usize;
    fn CFEqual(a: Cf, b: Cf) -> u8;
    fn CFBooleanGetValue(value: Cf) -> u8;
    fn CFNumberGetValue(value: Cf, kind: isize, output: *mut c_void) -> u8;
}
struct OwnedCf(Cf);
impl OwnedCf {
    fn new(value: Cf) -> Option<Self> {
        (!value.is_null()).then(|| Self(value))
    }
    fn string(value: &CStr) -> Option<Self> {
        // SAFETY: terminated C string, default allocator, UTF-8 encoding; Create returns owned CF object.
        Self::new(unsafe {
            CFStringCreateWithCString(std::ptr::null(), value.as_ptr(), 0x08000100)
        })
    }
}
impl Drop for OwnedCf {
    fn drop(&mut self) {
        // SAFETY: owned non-null Create/Copy object, released exactly once.
        unsafe { CFRelease(self.0) };
    }
}
fn lookup(dict: Cf, key: &CStr) -> Option<Cf> {
    let key = OwnedCf::string(key)?;
    // SAFETY: caller supplies a live IOPS dictionary; key is a live CFString.
    let value = unsafe { CFDictionaryGetValue(dict, key.0) };
    (!value.is_null()).then_some(value)
}
fn equals(value: Cf, expected: &CStr) -> Option<bool> {
    let expected = OwnedCf::string(expected)?;
    // SAFETY: the borrowed value is live and non-null; verify its CF type before comparing.
    unsafe {
        (!value.is_null() && CFGetTypeID(value) == CFStringGetTypeID())
            .then(|| CFEqual(value, expected.0) != 0)
    }
}
fn boolean(dict: Cf, key: &CStr) -> Option<bool> {
    let value = lookup(dict, key)?;
    // SAFETY: value belongs to live dictionary; only access if type matches.
    unsafe { (CFGetTypeID(value) == CFBooleanGetTypeID()).then(|| CFBooleanGetValue(value) != 0) }
}
fn integer(dict: Cf, key: &CStr) -> Option<i64> {
    let value = lookup(dict, key)?;
    let mut number = 0i64;
    // SAFETY: type checked; kCFNumberSInt64Type (4) writes to an i64.
    unsafe {
        (CFGetTypeID(value) == CFNumberGetTypeID()
            && CFNumberGetValue(value, 4, (&mut number as *mut i64).cast()) != 0)
            .then_some(number)
    }
}
fn battery_percent(current: i64, max: i64) -> Option<f64> {
    (max > 0 && current >= 0 && current <= max).then(|| current as f64 * 100.0 / max as f64)
}
fn power(sample: &mut ResourceSample) -> Option<()> {
    // SAFETY: Copy APIs return owned CF values or null; no user input.
    let info = OwnedCf::new(unsafe { IOPSCopyPowerSourcesInfo() })?;
    // SAFETY: info is live until end of function; returned type is borrowed.
    let providing = unsafe { IOPSGetProvidingPowerSourceType(info.0) };
    sample.on_ac_power = match (
        equals(providing, c"AC Power"),
        equals(providing, c"Battery Power"),
    ) {
        (Some(true), _) => Some(true),
        (_, Some(true)) => Some(false),
        _ => None,
    };
    // SAFETY: info is a live power source blob.
    let list = OwnedCf::new(unsafe { IOPSCopyPowerSourcesList(info.0) })?;
    // SAFETY: CopyPowerSourcesList returns CFArray.
    let count = unsafe { CFArrayGetCount(list.0) };
    if !(0..=64).contains(&count) {
        return None;
    }
    let mut unknown = false;
    for i in 0..count {
        // SAFETY: index is bounded by CFArrayGetCount; info and list remain alive.
        let dict =
            unsafe { IOPSGetPowerSourceDescription(info.0, CFArrayGetValueAtIndex(list.0, i)) };
        if dict.is_null() {
            unknown = true;
            continue;
        }
        match lookup(dict, c"Type").and_then(|v| equals(v, c"InternalBattery")) {
            Some(false) => continue,
            None => {
                unknown = true;
                continue;
            }
            Some(true) => {}
        }
        match boolean(dict, c"Is Present") {
            Some(false) => continue,
            None => {
                unknown = true;
                continue;
            }
            Some(true) => {}
        }
        sample.battery_present = Some(true);
        sample.battery_percent = integer(dict, c"Current Capacity")
            .zip(integer(dict, c"Max Capacity"))
            .and_then(|(a, b)| battery_percent(a, b));
        sample.battery_charging = boolean(dict, c"Is Charging");
        return Some(());
    }
    if !unknown {
        sample.battery_present = Some(false);
    }
    Some(())
}

struct IoObject(u32);
impl IoObject {
    fn new(object: u32) -> Option<Self> {
        (object != 0).then(|| Self(object))
    }
}
impl Drop for IoObject {
    fn drop(&mut self) {
        // SAFETY: owned, nonzero IOKit handle from iterator or matching API.
        unsafe { IOObjectRelease(self.0) };
    }
}
type DiskCounters = BTreeMap<(u64, u64, String), (u64, u64)>;
pub(super) struct DiskSnapshot {
    at: Instant,
    counters: DiskCounters,
}
fn property(entry: &IoObject, name: &CStr) -> Option<OwnedCf> {
    let key = OwnedCf::string(name)?;
    // SAFETY: live service and key; default allocator and zero options.
    OwnedCf::new(unsafe { IORegistryEntryCreateCFProperty(entry.0, key.0, std::ptr::null(), 0) })
}
fn entry_id(entry: &IoObject) -> Option<u64> {
    let mut id = 0;
    // SAFETY: live object, initialized 64-bit output.
    (unsafe { IORegistryEntryGetRegistryEntryID(entry.0, &mut id) } == 0 && id != 0).then_some(id)
}
fn whole_media(entry: &IoObject) -> Option<(u64, String)> {
    let mut iter = 0;
    // SAFETY: live registry entry, static service plane, writable iterator output.
    if unsafe { IORegistryEntryGetChildIterator(entry.0, c"IOService".as_ptr(), &mut iter) } != 0 {
        return None;
    }
    let iter = IoObject::new(iter)?;
    let mut media = None;
    for _ in 0..64 {
        // SAFETY: iterator is live; each returned handle is owned.
        let Some(child) = IoObject::new(unsafe { IOIteratorNext(iter.0) }) else {
            return media;
        };
        // SAFETY: live child, static terminated class name.
        if unsafe { IOObjectConformsTo(child.0, c"IOMedia".as_ptr()) } == 0 {
            continue;
        }
        let whole = property(&child, c"Whole")?;
        // SAFETY: live property, confirm boolean type before reading.
        if unsafe {
            CFGetTypeID(whole.0) != CFBooleanGetTypeID() || CFBooleanGetValue(whole.0) == 0
        } {
            continue;
        }
        let name = property(&child, c"BSD Name")?;
        let mut buffer = [0i8; 32];
        // SAFETY: live property; check string type then write to bounded initialized buffer.
        if unsafe {
            CFGetTypeID(name.0) != CFStringGetTypeID()
                || CFStringGetCString(
                    name.0,
                    buffer.as_mut_ptr(),
                    buffer.len() as isize,
                    0x08000100,
                ) == 0
        } {
            continue;
        }
        // SAFETY: successful CFStringGetCString returns terminated string in buffer.
        let text = unsafe { CStr::from_ptr(buffer.as_ptr()) }.to_str().ok()?;
        if !text
            .strip_prefix("disk")
            .is_some_and(|suffix| !suffix.is_empty() && suffix.bytes().all(|b| b.is_ascii_digit()))
        {
            continue;
        }
        if media.is_some() {
            return None;
        }
        media = Some((entry_id(&child)?, text.to_owned()));
    }
    None
}
pub(super) fn disk_snapshot() -> Option<DiskSnapshot> {
    collect_disks(false)
}

// System Monitor can display a subset. Cleanup requires every observed
// whole medium to have a valid identity and both counters.
fn collect_disks(strict: bool) -> Option<DiskSnapshot> {
    // SAFETY: terminated fixed class name, owned matching dictionary.
    let matching = unsafe { IOServiceMatching(c"IOBlockStorageDriver".as_ptr()) };
    if matching.is_null() {
        return None;
    }
    let mut iter = 0;
    // SAFETY: matching dictionary consumed, default port, initialized iterator output.
    if unsafe { IOServiceGetMatchingServices(0, matching, &mut iter) } != 0 {
        return None;
    }
    let iter = IoObject::new(iter)?;
    let mut counters = BTreeMap::new();
    for _ in 0..64 {
        // SAFETY: live iterator, returned service owned.
        let Some(driver) = IoObject::new(unsafe { IOIteratorNext(iter.0) }) else {
            return Some(DiskSnapshot {
                at: Instant::now(),
                counters,
            });
        };
        let Some((media_id, name)) = whole_media(&driver) else {
            continue;
        };
        let values = || {
            let id = entry_id(&driver)?;
            let stats = property(&driver, c"Statistics")?;
            // SAFETY: live property, validate the dictionary before reading it.
            if unsafe { CFGetTypeID(stats.0) != CFDictionaryGetTypeID() } {
                return None;
            }
            let read = u64::try_from(integer(stats.0, c"Bytes (Read)")?).ok()?;
            let write = u64::try_from(integer(stats.0, c"Bytes (Write)")?).ok()?;
            Some((id, read, write))
        };
        let Some((id, read, write)) = values() else {
            if strict {
                return None;
            }
            continue;
        };
        counters.insert((id, media_id, name), (read, write));
    }
    None
}
pub(crate) fn cleanup_disk_rate(interval: std::time::Duration) -> Option<u64> {
    let before = collect_disks(true)?;
    std::thread::sleep(interval);
    let after = collect_disks(true)?;
    if !before.counters.keys().eq(after.counters.keys()) {
        return None;
    }
    let devices = disk_rates(before, after)?;
    if devices.is_empty() {
        return None;
    }
    devices.into_iter().try_fold(0u64, |total, d| {
        total
            .checked_add(d.read_bytes_per_second?)?
            .checked_add(d.write_bytes_per_second?)
    })
}

pub(super) fn disk_rates(a: DiskSnapshot, b: DiskSnapshot) -> Option<Vec<DiskDeviceRate>> {
    let elapsed = b.at.checked_duration_since(a.at)?.as_secs_f64();
    if !(0.05..=5.0).contains(&elapsed) {
        return None;
    }
    let rate = |old: u64, new: u64| {
        new.checked_sub(old)
            .map(|v| (v as f64 / elapsed).round() as u64)
    };
    let mut output: Vec<_> = b
        .counters
        .iter()
        .map(|(key, (r, w))| {
            let old = a.counters.get(key);
            DiskDeviceRate {
                id: format!("{}-{}", key.0, key.1),
                name: key.2.clone(),
                read_bytes_per_second: old.and_then(|(old, _)| rate(*old, *r)),
                write_bytes_per_second: old.and_then(|(_, old)| rate(*old, *w)),
            }
        })
        .collect();
    output.sort_by(|a, b| a.name.cmp(&b.name));
    Some(output)
}
fn gpu_percent_value(value: i64) -> Option<f64> {
    (0..=100).contains(&value).then_some(value as f64)
}
// Best-effort driver property; not a guaranteed macOS system-wide GPU API.
// Only report a single accelerator; never sum or choose between multiple GPUs.
fn gpu_percent() -> Option<f64> {
    // SAFETY: static, terminated class name; matching dictionary is owned.
    let matching = unsafe { IOServiceMatching(c"IOAccelerator".as_ptr()) };
    if matching.is_null() {
        return None;
    }
    let mut iter = 0;
    // SAFETY: default main port, matching dictionary ownership consumed by API,
    // valid initialized iterator output.
    if unsafe { IOServiceGetMatchingServices(0, matching, &mut iter) } != 0 {
        return None;
    }
    let iter = IoObject::new(iter)?;
    // SAFETY: iterator is a live IOKit handle; next returns owned service or zero.
    let service = IoObject::new(unsafe { IOIteratorNext(iter.0) })?;
    // SAFETY: same live iterator; release any second service before returning unknown.
    if IoObject::new(unsafe { IOIteratorNext(iter.0) }).is_some() {
        return None;
    }
    let key = OwnedCf::string(c"PerformanceStatistics")?;
    // SAFETY: live registry service and CFString; default allocator, options zero;
    // Create returns owned CF property or null.
    let property = OwnedCf::new(unsafe {
        IORegistryEntryCreateCFProperty(service.0, key.0, std::ptr::null(), 0)
    })?;
    // SAFETY: property is live and non-null. Verify dictionary type prior to lookup.
    if unsafe { CFGetTypeID(property.0) != CFDictionaryGetTypeID() } {
        return None;
    }
    gpu_percent_value(integer(property.0, c"Device Utilization %")?)
}

pub(super) fn power_and_thermal(sample: &mut ResourceSample) {
    use objc2_foundation::{NSProcessInfo, NSProcessInfoThermalState as State};
    sample.thermal_state =
        objc2::rc::autoreleasepool(|_| match NSProcessInfo::processInfo().thermalState() {
            State::Nominal => Some(ThermalState::Nominal),
            State::Fair => Some(ThermalState::Fair),
            State::Serious => Some(ThermalState::Serious),
            State::Critical => Some(ThermalState::Critical),
            _ => None,
        });
    let _ = power(sample);
    sample.gpu_percent = gpu_percent();
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Duration;
    #[test]
    fn invalid_route_records_rejected() {
        assert!(parse_interfaces(&[0, 0, 0, 0]).is_none());
        assert!(parse_interfaces(&[10, 0, 0, 0]).is_none());
        assert!(
            parse_interfaces(&[4, 0, libc::RTM_VERSION as u8, libc::RTM_IFINFO2 as u8]).is_none()
        );
    }
    #[test]
    fn network_deltas_reject_reset_or_changed_interfaces() {
        let at = Instant::now();
        let snapshot = |dt, index, rx, tx| NetworkSnapshot {
            at: at + Duration::from_millis(dt),
            counters: [(index, (rx, tx))].into(),
        };
        assert_eq!(
            network_rate(snapshot(0, 1, 10, 10), snapshot(250, 1, 110, 60)),
            Some((400, 200, 1))
        );
        assert_eq!(
            network_rate(snapshot(0, 1, 10, 10), snapshot(250, 1, 10, 10)),
            Some((0, 0, 1))
        );
        assert!(network_rate(snapshot(0, 1, 10, 10), snapshot(250, 1, 9, 10)).is_none());
        assert!(network_rate(snapshot(0, 1, 10, 10), snapshot(250, 2, 11, 11)).is_none());
    }
    #[test]
    fn disk_rates_require_matching_media_identity_and_valid_counters() {
        let at = Instant::now();
        let snapshot = |dt, id, r, w| DiskSnapshot {
            at: at + Duration::from_millis(dt),
            counters: [((1, id, "disk0".to_owned()), (r, w))].into(),
        };
        let values = disk_rates(snapshot(0, 1, 100, 20), snapshot(250, 1, 200, 19)).unwrap();
        assert_eq!(values[0].read_bytes_per_second, Some(400));
        assert_eq!(values[0].write_bytes_per_second, None);
        let values = disk_rates(snapshot(0, 1, 100, 20), snapshot(250, 2, 200, 30)).unwrap();
        assert_eq!(values[0].read_bytes_per_second, None);
    }
    #[test]
    fn power_values_are_bounded() {
        assert_eq!(battery_percent(50, 100), Some(50.0));
        assert_eq!(battery_percent(0, 100), Some(0.0));
        assert!(battery_percent(101, 100).is_none());
        assert!(battery_percent(0, 0).is_none());
        assert_eq!(gpu_percent_value(0), Some(0.0));
        assert_eq!(gpu_percent_value(100), Some(100.0));
        assert!(gpu_percent_value(101).is_none());
        assert!(gpu_percent_value(-1).is_none());
    }
    #[test]
    fn live_hardware_read_is_bounded() {
        let start = Instant::now();
        let a = network_snapshot();
        std::thread::sleep(Duration::from_millis(250));
        let net = a
            .zip(network_snapshot())
            .and_then(|(a, b)| network_rate(a, b));
        let mut sample = ResourceSample::default();
        power_and_thermal(&mut sample);
        assert!(
            sample
                .battery_percent
                .is_none_or(|v| (0.0..=100.0).contains(&v))
        );
        assert!(
            sample
                .gpu_percent
                .is_none_or(|v| (0.0..=100.0).contains(&v))
        );
        println!("GPU driver utilization={:?}", sample.gpu_percent);
        assert!(start.elapsed() < Duration::from_secs(5));
        println!(
            "Network={net:?}; battery present={:?}; battery percent={:?}; charging={:?}; AC={:?}; thermal={:?}; elapsed={:?}",
            sample.battery_present,
            sample.battery_percent,
            sample.battery_charging,
            sample.on_ac_power,
            sample.thermal_state,
            start.elapsed()
        );
    }
}
