//! Keep interface identities local to one host sample. Only aggregate rates leave the adapter.
use explorer_application::system_inventory::{MAX_INTERFACES, ResourceSample};
use std::{collections::BTreeMap, time::Instant};
type Counters = BTreeMap<u128, (u64, u64)>;
pub(super) struct NetworkSnapshot {
    at: Instant,
    counters: Counters,
}

#[cfg(target_os = "macos")]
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
                        u128::from(info.ifm_index),
                        (info.ifm_data.ifi_ibytes, info.ifm_data.ifi_obytes),
                    )
                    .is_some()
            {
                return None;
            }
        }
        offset += len;
    }
    (result.len() <= MAX_INTERFACES as usize).then_some(result)
}

#[cfg(target_os = "macos")]
pub(super) fn snapshot() -> Option<NetworkSnapshot> {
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

#[cfg(windows)]
pub(super) fn snapshot() -> Option<NetworkSnapshot> {
    use windows::Win32::NetworkManagement::{
        IpHelper::{
            FreeMibTable, GetIfTable2, IF_TYPE_SOFTWARE_LOOPBACK, MIB_IF_ROW2, MIB_IF_TABLE2,
        },
        Ndis::IfOperStatusUp,
    };
    struct Table(*mut MIB_IF_TABLE2);
    impl Drop for Table {
        fn drop(&mut self) {
            // SAFETY: this guard owns the table returned by GetIfTable2.
            unsafe { FreeMibTable(self.0.cast()) };
        }
    }
    let mut ptr = std::ptr::null_mut();
    // SAFETY: writable output pointer. Only a successful, non-null result is used.
    if unsafe { GetIfTable2(&mut ptr) }.is_err() || ptr.is_null() {
        return None;
    }
    let table = Table(ptr);
    // SAFETY: successful table acquisition initializes the entry count.
    let count = unsafe { (*table.0).NumEntries };
    if count > MAX_INTERFACES {
        return None;
    }
    // SAFETY: Table is the first element of an OS-allocated variable-length array
    // of NumEntries rows. Use its field offset to preserve the ABI padding.
    let rows = unsafe {
        std::slice::from_raw_parts(
            std::ptr::addr_of!((*table.0).Table).cast::<MIB_IF_ROW2>(),
            count as usize,
        )
    };
    let mut counters = Counters::new();
    for row in rows {
        if row.OperStatus != IfOperStatusUp || row.Type == IF_TYPE_SOFTWARE_LOOPBACK {
            continue;
        }
        let key = row.InterfaceGuid.to_u128();
        if key == 0
            || counters
                .insert(key, (row.InOctets, row.OutOctets))
                .is_some()
        {
            return None;
        }
    }
    Some(NetworkSnapshot {
        at: Instant::now(),
        counters,
    })
}

pub(super) fn write_rates(
    sample: &mut ResourceSample,
    before: Option<NetworkSnapshot>,
    after: Option<NetworkSnapshot>,
) {
    let Some(after) = after else { return };
    sample.network_interface_count = Some(after.counters.len() as u32);
    if let Some((rx, tx)) = before.and_then(|before| network_rate(before, after)) {
        sample.network_receive_bytes_per_second = Some(rx);
        sample.network_send_bytes_per_second = Some(tx);
    }
}

fn network_rate(a: NetworkSnapshot, b: NetworkSnapshot) -> Option<(u64, u64)> {
    let nanos = b.at.checked_duration_since(a.at)?.as_nanos();
    if !(50_000_000..=5_000_000_000).contains(&nanos)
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
    let rate =
        |bytes: u64| u64::try_from((u128::from(bytes) * 1_000_000_000 + nanos / 2) / nanos).ok();
    Some((rate(receive)?, rate(send)?))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Duration;
    #[test]
    #[cfg(target_os = "macos")]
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
            Some((400, 200))
        );
        assert_eq!(
            network_rate(snapshot(0, 1, 10, 10), snapshot(250, 1, 10, 10)),
            Some((0, 0))
        );
        assert!(network_rate(snapshot(0, 1, 10, 10), snapshot(250, 1, 9, 10)).is_none());
        assert!(network_rate(snapshot(0, 1, 10, 10), snapshot(250, 2, 11, 11)).is_none());
    }

    #[test]
    fn idle_empty_and_unstable_networks_are_distinct() {
        let at = Instant::now();
        let snapshot = |ms, counters| NetworkSnapshot {
            at: at + Duration::from_millis(ms),
            counters,
        };
        let mut sample = ResourceSample::default();
        write_rates(&mut sample, None, Some(snapshot(1, Counters::new())));
        assert_eq!(sample.network_interface_count, Some(0));
        assert_eq!(sample.network_receive_bytes_per_second, None);
        let before = || snapshot(0, [(1, (0, 0)), (2, (0, 0))].into());
        let after = |ms| snapshot(ms, [(2, (100, 0)), (1, (50, 0))].into());
        assert_eq!(network_rate(before(), after(250)), Some((600, 0)));
        assert!(network_rate(before(), after(49)).is_none());
        assert!(network_rate(before(), after(5001)).is_none());
        assert!(
            network_rate(
                before(),
                snapshot(100, [(1, (u64::MAX, 0)), (2, (0, 0))].into())
            )
            .is_none()
        );
        assert!(
            network_rate(
                before(),
                snapshot(100, [(1, (u64::MAX, 0)), (2, (1, 0))].into())
            )
            .is_none()
        );
    }
}
