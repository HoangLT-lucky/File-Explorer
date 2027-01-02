//! A read-only adapter can exercise every monitor query without implementing any handoff.
use explorer_application::{AppError, system_inventory::*};
use std::{cell::Cell, time::Duration};

#[derive(Default)]
struct Fixture {
    applications: Cell<Option<ApplicationInventory>>,
    resources: Cell<ResourceSample>,
    processes: Cell<ProcessInventory>,
}

impl MonitorProvider for Fixture {
    fn applications(&self) -> ApplicationInventory {
        self.applications.take().unwrap()
    }
    fn resources(&self) -> ResourceSample {
        self.resources.take()
    }
    fn processes(&self) -> ProcessInventory {
        self.processes.take()
    }
    fn application_size(&self, key: &ApplicationKey) -> Option<ApplicationSize> {
        (key.as_str() == "a1").then_some(ApplicationSize {
            logical_bytes: u64::MAX,
            files: 1,
            complete: false,
        })
    }
}

#[test]
fn permits_are_immediate_independent_and_released_on_unwind() {
    let service = ActivityService::default();
    let inventory = service.reserve(ActivityWork::Inventory).unwrap();
    let inspection = service.reserve(ActivityWork::Inspection).unwrap();
    assert_eq!(inspection.timeout(), Duration::from_secs(2));
    assert!(matches!(
        service.reserve(ActivityWork::Inspection),
        Err(AppError::Busy)
    ));
    let icon = service.reserve(ActivityWork::Icon).unwrap();
    let second = service.reserve(ActivityWork::Icon).unwrap();
    assert_eq!(inventory.timeout(), Duration::from_secs(8));
    assert_eq!(icon.timeout(), Duration::from_secs(3));
    assert!(matches!(
        service.reserve(ActivityWork::Inventory),
        Err(AppError::Busy)
    ));
    assert!(matches!(
        service.reserve(ActivityWork::Icon),
        Err(AppError::Busy)
    ));
    drop(second);
    assert!(service.reserve(ActivityWork::Icon).is_ok());
    assert!(
        std::panic::catch_unwind(move || {
            let _worker = inventory;
            panic!("simulated adapter panic");
        })
        .is_err()
    );
    assert!(service.reserve(ActivityWork::Inventory).is_ok());
}

#[test]
fn syntax_never_substitutes_for_native_key_resolution() {
    for key in ["", "../Example.app", "a b", &"f".repeat(MAX_KEY_BYTES + 1)] {
        assert!(matches!(
            ApplicationKey::parse(key.into()),
            Err(AppError::InvalidRequest)
        ));
    }
    let provider = Fixture::default();
    let size = |key: &str| {
        MonitorQuery::ApplicationSize(ApplicationKey::parse(key.into()).unwrap()).sample(&provider)
    };
    assert!(matches!(
        size("a1"),
        Ok(Snapshot::ApplicationSize(ApplicationSize {
            logical_bytes: u64::MAX,
            complete: false,
            ..
        }))
    ));
    assert!(matches!(size("a2"), Err(AppError::InvalidRequest)));
}

#[test]
fn oversized_lists_are_partial_and_unsupported_lists_are_empty() {
    let provider = Fixture::default();
    for supported in [true, false] {
        provider.applications.set(Some(ApplicationInventory {
            supported,
            complete: true,
            applications: (0..=MAX_APPLICATIONS)
                .map(|id| InstalledApplication {
                    key: format!("{id:x}"),
                    name: "Editor".into(),
                    location: "Test.app".into(),
                    scope: ApplicationScope::Local,
                })
                .collect(),
        }));
        provider.processes.set(ProcessInventory {
            supported,
            complete: true,
            unavailable: 0,
            processes: (0..=MAX_PROCESSES)
                .map(|id| ProcessSample {
                    quit_key: None,
                    file_key: None,
                    status: None,
                    owner: None,
                    parent_pid: None,
                    thread_count: None,
                    cpu_time_ms: None,
                    started_unix_ms: None,
                    monitor_only_reason:
                        explorer_application::process_safety::MonitorOnlyReason::IdentityUnknown,
                    pid: id as u32 + 1,
                    name: "worker".into(),
                    instance_id: None,
                    app_name: None,
                    app_key: None,
                    cpu_percent: Some(match id {
                        0 => -1.0,
                        1 => f64::INFINITY,
                        _ => 225.0,
                    }),
                    resident_bytes: None,
                    read_bytes_per_second: None,
                    write_bytes_per_second: Some(0),
                })
                .collect(),
        });
        let Snapshot::Applications(apps) = MonitorQuery::Applications.sample(&provider).unwrap()
        else {
            panic!()
        };
        let Snapshot::Processes(processes) = MonitorQuery::Processes.sample(&provider).unwrap()
        else {
            panic!()
        };
        assert_eq!(
            (apps.supported, processes.supported),
            (supported, supported)
        );
        assert!(!apps.complete && !processes.complete);
        assert_eq!(
            apps.applications.len(),
            if supported { MAX_APPLICATIONS } else { 0 }
        );
        assert_eq!(
            processes.processes.len(),
            if supported { MAX_PROCESSES } else { 0 }
        );
        if supported {
            let rows = processes.processes;
            assert_eq!(rows[0].cpu_percent, None);
            assert_eq!(rows[1].cpu_percent, None);
            assert_eq!(rows[2].cpu_percent, Some(225.0));
            assert_eq!(
                (
                    rows[2].read_bytes_per_second,
                    rows[2].write_bytes_per_second
                ),
                (None, Some(0))
            );
        }
    }
}

#[test]
fn resource_limits_omit_incomplete_groups_and_preserve_gaps() {
    let provider = Fixture::default();
    for extra in [0, 1] {
        let mut cores = vec![Some(0.0); MAX_CORES + extra];
        cores[1] = Some(110.0);
        provider.resources.set(ResourceSample {
            cpu_percent: Some(f64::NAN),
            gpu_percent: Some(100.0),
            battery_percent: Some(-1.0),
            memory_total: Some(u64::MAX),
            core_percent: Some(cores),
            disk_devices: Some(
                (0..MAX_DISKS + extra)
                    .map(|id| DiskDeviceRate {
                        id: id.to_string(),
                        name: format!("disk{id}"),
                        capacity_bytes: Some(0),
                        aggregate: false,
                        read_bytes_per_second: None,
                        write_bytes_per_second: Some(0),
                    })
                    .collect(),
            ),
            ..Default::default()
        });
        let Snapshot::Resources(resource) = MonitorQuery::Resources.sample(&provider).unwrap()
        else {
            panic!()
        };
        assert_eq!(resource.memory_total, Some(u64::MAX));
        assert_eq!(resource.cpu_percent, None);
        assert_eq!(resource.gpu_percent, Some(100.0));
        assert_eq!(resource.battery_percent, None);
        if extra == 0 {
            let cores = resource.core_percent.unwrap();
            assert_eq!(&cores[..2], &[Some(0.0), None]);
            let disks = resource.disk_devices.unwrap();
            assert_eq!(disks.len(), MAX_DISKS);
            assert!(disks.iter().all(|disk| disk.capacity_bytes.is_none()));
        } else {
            assert!(resource.core_percent.is_none());
            assert!(resource.disk_devices.is_none());
        }
    }
}

#[test]
fn overview_rejects_impossible_counters_without_guessing_pressure_or_charge() {
    let provider = Fixture::default();
    let read = |sample| {
        provider.resources.set(sample);
        let Snapshot::Resources(result) = MonitorQuery::Resources.sample(&provider).unwrap() else {
            panic!()
        };
        result
    };
    let result = read(ResourceSample {
        memory_total: Some(100),
        memory_available: Some(101),
        memory_wired: Some(80),
        memory_file_backed: Some(95),
        memory_purgeable: Some(101),
        memory_system_cache: Some(0),
        memory_active: Some(90),
        memory_free: Some(0),
        swap_total: Some(10),
        swap_used: Some(11),
        battery_present: Some(false),
        battery_percent: Some(88.0),
        battery_charging: Some(true),
        on_ac_power: Some(true),
        ..Default::default()
    });
    assert_eq!(result.memory_available, None);
    assert_eq!(
        (result.memory_wired, result.memory_active),
        (Some(80), Some(90))
    );
    assert_eq!(result.memory_file_backed, Some(95));
    assert_eq!(result.memory_purgeable, None);
    assert_eq!(result.memory_system_cache, Some(0));
    assert_eq!(result.memory_free, Some(0));
    assert_eq!(result.swap_used, None);
    assert_eq!(result.memory_pressure, None);
    assert_eq!(result.battery_percent, None);
    assert_eq!(result.battery_charging, None);
    assert_eq!(result.on_ac_power, Some(true));
    let result = read(ResourceSample {
        memory_total: Some(0),
        memory_free: Some(123),
        memory_pressure: Some(MemoryPressure::Warning),
        swap_used: Some(0),
        battery_present: Some(true),
        battery_percent: Some(0.0),
        ..Default::default()
    });
    assert_eq!(result.memory_total, None);
    assert_eq!(result.memory_free, Some(123));
    assert_eq!(result.memory_pressure, Some(MemoryPressure::Warning));
    assert_eq!(result.swap_used, Some(0));
    assert_eq!(result.battery_percent, Some(0.0));
}

#[test]
fn cpu_split_requires_two_valid_shares_matching_the_host_total() {
    let provider = Fixture::default();
    for (busy, user, system, valid) in [
        (Some(100.), Some(75.), Some(25.), true),
        (Some(0.), Some(0.), Some(0.), true),
        (Some(100.), Some(100.01), Some(-0.01), false),
        (Some(34.), Some(21.), Some(10.), false),
        (Some(34.), None, Some(34.), false),
        (Some(34.), Some(f64::NAN), Some(34.), false),
        (None, Some(20.), Some(14.), false),
    ] {
        provider.resources.set(ResourceSample {
            cpu_percent: busy,
            cpu_user_percent: user,
            cpu_system_percent: system,
            core_percent: Some(vec![]),
            ..Default::default()
        });
        let Snapshot::Resources(sample) = MonitorQuery::Resources.sample(&provider).unwrap() else {
            panic!()
        };
        assert_eq!(sample.cpu_percent, busy);
        assert_eq!(sample.cpu_user_percent, if valid { user } else { None });
        assert_eq!(sample.cpu_system_percent, if valid { system } else { None });
        assert!(sample.core_percent.is_none());
    }
}

#[test]
fn device_history_requires_unique_keys_and_aggregate_has_no_capacity() {
    let sample = |ids: &[&str]| {
        let provider = Fixture::default();
        provider.resources.set(ResourceSample {
            disk_devices: Some(
                ids.iter()
                    .map(|id| DiskDeviceRate {
                        id: id.to_string(),
                        name: "Disk".into(),
                        aggregate: *id == "all",
                        capacity_bytes: Some(u64::MAX),
                        read_bytes_per_second: Some(0),
                        write_bytes_per_second: None,
                    })
                    .collect(),
            ),
            ..Default::default()
        });
        let Snapshot::Resources(result) = MonitorQuery::Resources.sample(&provider).unwrap() else {
            panic!()
        };
        result.disk_devices
    };
    assert!(sample(&["a", "a"]).is_none());
    assert!(sample(&[""]).is_none());
    assert!(sample(&["/dev/disk0"]).is_none());
    let rows = sample(&["a", "all"]).unwrap();
    assert_eq!(rows[0].capacity_bytes, Some(u64::MAX));
    assert_eq!(rows[1].capacity_bytes, None);
    assert_eq!(rows[1].read_bytes_per_second, Some(0));
    assert_eq!(rows[1].write_bytes_per_second, None);
}

#[test]
fn hardware_limits_preserve_zero_and_suppress_conflicting_sensor_values() {
    let provider = Fixture::default();
    for count in [
        None,
        Some(0),
        Some(1),
        Some(MAX_INTERFACES),
        Some(MAX_INTERFACES + 1),
    ] {
        provider.resources.set(ResourceSample {
            network_interface_count: count,
            network_receive_bytes_per_second: Some(0),
            network_send_bytes_per_second: Some(42),
            gpu_issue: Some(GpuIssue::MultipleAccelerators),
            gpu_percent: Some(45.),
            thermal_supported: Some(false),
            thermal_state: Some(ThermalState::Fair),
            power_saver: Some(false),
            ..Default::default()
        });
        let Snapshot::Resources(s) = MonitorQuery::Resources.sample(&provider).unwrap() else {
            panic!()
        };
        assert_eq!(
            s.network_interface_count,
            count.filter(|n| *n <= MAX_INTERFACES)
        );
        let active = matches!(count, Some(1..=MAX_INTERFACES));
        assert_eq!(s.network_receive_bytes_per_second, active.then_some(0));
        assert_eq!(s.network_send_bytes_per_second, active.then_some(42));
        assert_eq!(s.gpu_percent, None);
        assert_eq!(s.gpu_issue, Some(GpuIssue::MultipleAccelerators));
        assert_eq!(s.thermal_state, None);
        assert_eq!(s.power_saver, Some(false));
    }
    for (raw, valid) in [(0., true), (101., false), (f64::NAN, false)] {
        provider.resources.set(ResourceSample {
            gpu_percent: Some(raw),
            ..Default::default()
        });
        let Snapshot::Resources(s) = MonitorQuery::Resources.sample(&provider).unwrap() else {
            panic!()
        };
        assert_eq!(s.gpu_percent, valid.then_some(raw));
        assert_eq!(
            s.gpu_issue,
            (!valid).then_some(GpuIssue::CounterUnavailable)
        );
    }
}

#[test]
fn monitor_strips_conflicting_process_keys() {
    use explorer_application::process_safety::{MonitorOnlyReason as Reason, graceful::QuitKey};
    let provider = Fixture::default();
    let user = Some(ProcessOwner::CurrentUser);
    let other = Some(ProcessOwner::OtherUser);
    let unknown = Reason::ProtectionUnknown;
    for (pid, owner, instance, reason, files, quit) in [
        (80, user, true, unknown, true, true),
        (80, user, true, Reason::FileExplorer, true, false),
        (80, user, true, Reason::SecurityService, false, false),
        (80, user, true, Reason::Critical, false, false),
        (80, user, true, Reason::System, false, false),
        (80, other, true, unknown, false, false),
        (80, None, true, unknown, false, false),
        (80, user, false, unknown, false, false),
        (1, user, true, unknown, false, false),
    ] {
        provider.processes.set(ProcessInventory {
            supported: true,
            complete: true,
            unavailable: 0,
            processes: vec![ProcessSample {
                pid,
                owner,
                monitor_only_reason: reason,
                name: "Editor".into(),
                instance_id: instance.then(|| "instance".into()),
                quit_key: Some(QuitKey::parse("a".repeat(48)).unwrap()),
                file_key: Some(ProcessFileKey::parse("a".repeat(32)).unwrap()),
                app_key: Some("abcd".into()),
                app_name: None,
                status: None,
                parent_pid: None,
                thread_count: None,
                cpu_time_ms: None,
                started_unix_ms: Some(1),
                cpu_percent: None,
                resident_bytes: None,
                read_bytes_per_second: None,
                write_bytes_per_second: None,
            }],
        });
        let Snapshot::Processes(data) = MonitorQuery::Processes.sample(&provider).unwrap() else {
            panic!()
        };
        let row = &data.processes[0];
        assert_eq!(
            (row.file_key.is_some(), row.quit_key.is_some()),
            (files, quit)
        );
    }
}

#[test]
fn diagnostics_bound_samples_and_only_keep_eligible_file_lookups() {
    use explorer_application::process_safety::{MonitorOnlyReason as Reason, graceful::QuitKey};
    let provider = Fixture::default();
    provider.resources.set(ResourceSample {
        cpu_percent: Some(f64::NAN),
        memory_total: Some(200),
        memory_available: Some(300),
        core_percent: Some(vec![Some(20.)]),
        disk_devices: Some(vec![]),
        ..Default::default()
    });
    provider.processes.set(ProcessInventory {
        supported: true,
        complete: true,
        unavailable: 0,
        processes: (0..=MAX_PROCESSES)
            .map(|index| ProcessSample {
                pid: index as u32 + 10,
                owner: Some(ProcessOwner::CurrentUser),
                monitor_only_reason: if index == 0 {
                    Reason::SecurityService
                } else {
                    Reason::ProtectionUnknown
                },
                name: "Local process".into(),
                instance_id: Some(format!("instance-{index}")),
                quit_key: Some(QuitKey::parse("a".repeat(48)).unwrap()),
                file_key: Some(ProcessFileKey::parse("a".repeat(32)).unwrap()),
                app_key: Some("abcd".into()),
                app_name: None,
                status: None,
                parent_pid: None,
                thread_count: None,
                cpu_time_ms: None,
                started_unix_ms: Some(1),
                cpu_percent: Some(125.0),
                resident_bytes: Some(0),
                read_bytes_per_second: None,
                write_bytes_per_second: None,
            })
            .collect(),
    });
    let Snapshot::Diagnostics(host, inventory) =
        MonitorQuery::Diagnostics.sample(&provider).unwrap()
    else {
        panic!()
    };
    assert!(host.cpu_percent.is_none() && host.memory_available.is_none());
    assert!(host.disk_devices.is_none() && host.core_percent.is_none());
    assert!(!inventory.complete);
    assert_eq!(inventory.processes.len(), MAX_PROCESSES);
    assert!(
        inventory
            .processes
            .iter()
            .all(|p| p.app_key.is_none() && p.quit_key.is_none())
    );
    assert!(inventory.processes[0].file_key.is_none());
    assert!(inventory.processes[1].file_key.is_some());
    assert_eq!(inventory.processes[1].cpu_percent, Some(125.0));
}

#[test]
fn creative_helpers_never_receive_control_keys_even_when_writes_are_unknown_or_zero() {
    use explorer_application::process_safety::{MonitorOnlyReason as Reason, graceful::QuitKey};
    let provider = Fixture::default();
    for (bundle, profile) in [
        ("Adobe Lightroom Classic", CreativeProfile::Lightroom),
        ("Adobe Photoshop 2026", CreativeProfile::Photoshop),
        ("Luminar Neo", CreativeProfile::Luminar),
        ("Capture One 23", CreativeProfile::CaptureOne),
        ("Adobe Premiere Pro", CreativeProfile::Premiere),
        ("DaVinci Resolve", CreativeProfile::Resolve),
    ] {
        for writes in [None, Some(0), Some(1), Some(u64::MAX)] {
            provider.processes.set(ProcessInventory {
                supported: true,
                complete: false,
                unavailable: 1,
                processes: vec![ProcessSample {
                    pid: 80,
                    owner: Some(ProcessOwner::CurrentUser),
                    monitor_only_reason: Reason::ProtectionUnknown,
                    name: "Export helper".into(),
                    instance_id: Some("80:10:0".into()),
                    quit_key: Some(QuitKey::parse("a".repeat(48)).unwrap()),
                    file_key: None,
                    app_key: Some("abcd".into()),
                    app_name: Some(bundle.into()),
                    status: None,
                    parent_pid: None,
                    thread_count: None,
                    cpu_time_ms: None,
                    started_unix_ms: Some(10000),
                    cpu_percent: None,
                    resident_bytes: None,
                    read_bytes_per_second: None,
                    write_bytes_per_second: writes,
                }],
            });
            let Snapshot::Processes(mut data) = MonitorQuery::Processes.sample(&provider).unwrap()
            else {
                panic!()
            };
            let mut row = data.processes.pop().unwrap();
            assert_eq!(row.creative_profile(), Some(profile));
            assert!(row.quit_key.is_none());
            assert_eq!(row.write_bytes_per_second, writes);
            row.owner = Some(ProcessOwner::OtherUser);
            assert_eq!(row.creative_profile(), None);
            row.owner = Some(ProcessOwner::CurrentUser);
            row.monitor_only_reason = Reason::SecurityService;
            assert_eq!(row.creative_profile(), None);
            row.monitor_only_reason = Reason::ProtectionUnknown;
            row.name = bundle.into();
            row.app_key = None;
            assert_eq!(row.creative_profile(), None);
        }
    }
}
