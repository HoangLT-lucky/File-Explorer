//! Wire conversion only. Preserve unknown counters and lossless 64-bit values.
use explorer_application::process_safety::MonitorOnlyReason as Reason;
use explorer_application::system_inventory::{ApplicationScope, Snapshot};
use explorer_contracts::MonitorOnlyReason;
use explorer_contracts::{
    ApplicationInventory, ApplicationSize, InstalledApplication, ProcessInventory, ProcessSample,
    ResourceSample, SystemInventoryView,
};

pub(super) fn from_snapshot(snapshot: Snapshot) -> SystemInventoryView {
    match snapshot {
        Snapshot::Applications(inventory) => {
            SystemInventoryView::Applications(ApplicationInventory {
                supported: inventory.supported,
                complete: inventory.complete,
                applications: inventory
                    .applications
                    .into_iter()
                    .map(|app| InstalledApplication {
                        key: app.key,
                        name: app.name,
                        location: app.location,
                        scope: match app.scope {
                            ApplicationScope::Local => "Local",
                            ApplicationScope::System => "System",
                            ApplicationScope::User => "User",
                        }
                        .into(),
                    })
                    .collect(),
            })
        }
        Snapshot::Diagnostics(host, inventory) => {
            SystemInventoryView::Diagnostics(Box::new(explorer_contracts::DiagnosticSnapshot {
                host: resource_view(*host),
                inventory: process_view(inventory),
            }))
        }
        Snapshot::Resources(s) => SystemInventoryView::Resources(Box::new(resource_view(*s))),
        Snapshot::ProcessFiles(result) => {
            use explorer_application::system_inventory::ProcessFiles as A;
            use explorer_contracts::{ProcessFile, ProcessFiles as C};
            SystemInventoryView::ProcessFiles(match result {
                A::Ready { complete, files } => C::Ready {
                    complete,
                    files: files
                        .into_iter()
                        .map(|file| ProcessFile {
                            descriptor: file.descriptor,
                            name: file.name,
                            logical_bytes: text(file.logical_bytes),
                        })
                        .collect(),
                },
                A::Denied => C::Denied,
                A::Stale => C::Stale,
                A::Unavailable => C::Unavailable,
                A::Unsupported => C::Unsupported,
            })
        }
        Snapshot::Processes(inventory) => SystemInventoryView::Processes(process_view(inventory)),
        Snapshot::ApplicationSize(size) => SystemInventoryView::ApplicationSize(ApplicationSize {
            logical_bytes: size.logical_bytes.to_string(),
            files: size.files,
            complete: size.complete,
        }),
    }
}

fn text(v: Option<u64>) -> Option<String> {
    v.map(|n| n.to_string())
}

fn resource_view(s: explorer_application::system_inventory::ResourceSample) -> ResourceSample {
    ResourceSample {
        cpu_percent: s.cpu_percent,
        cpu_user_percent: s.cpu_user_percent,
        cpu_system_percent: s.cpu_system_percent,
        gpu_percent: s.gpu_percent,
        gpu_issue: s.gpu_issue.map(|issue| {
            use explorer_application::system_inventory::GpuIssue as A;
            use explorer_contracts::GpuIssue as C;
            match issue {
                A::Unsupported => C::Unsupported,
                A::NoAccelerator => C::NoAccelerator,
                A::MultipleAccelerators => C::MultipleAccelerators,
                A::CounterUnavailable => C::CounterUnavailable,
            }
        }),
        core_percent: s.core_percent,
        memory_total: text(s.memory_total),
        memory_available: text(s.memory_available),
        memory_active: text(s.memory_active),
        memory_wired: text(s.memory_wired),
        memory_compressed: text(s.memory_compressed),
        memory_file_backed: text(s.memory_file_backed),
        memory_purgeable: text(s.memory_purgeable),
        memory_system_cache: text(s.memory_system_cache),
        memory_free: text(s.memory_free),
        memory_inactive: text(s.memory_inactive),
        swap_total: text(s.swap_total),
        swap_used: text(s.swap_used),
        memory_pressure: s.memory_pressure.map(|state| {
            use explorer_application::system_inventory::MemoryPressure as A;
            use explorer_contracts::MemoryPressure as C;
            match state {
                A::Normal => C::Normal,
                A::Warning => C::Warning,
                A::Critical => C::Critical,
            }
        }),
        disk_devices: s.disk_devices.map(|devices| {
            devices
                .into_iter()
                .map(|device| explorer_contracts::DiskDeviceRate {
                    id: device.id,
                    name: device.name,
                    capacity_bytes: text(device.capacity_bytes),
                    aggregate: device.aggregate,
                    read_bytes_per_second: text(device.read_bytes_per_second),
                    write_bytes_per_second: text(device.write_bytes_per_second),
                })
                .collect()
        }),
        network_receive_bytes_per_second: text(s.network_receive_bytes_per_second),
        network_send_bytes_per_second: text(s.network_send_bytes_per_second),
        network_interface_count: s.network_interface_count,
        battery_present: s.battery_present,
        battery_percent: s.battery_percent,
        battery_charging: s.battery_charging,
        on_ac_power: s.on_ac_power,
        power_saver: s.power_saver,
        thermal_supported: s.thermal_supported,
        thermal_state: s.thermal_state.map(|state| {
            use explorer_application::system_inventory::ThermalState as A;
            use explorer_contracts::ThermalState as C;
            match state {
                A::Nominal => C::Nominal,
                A::Fair => C::Fair,
                A::Serious => C::Serious,
                A::Critical => C::Critical,
            }
        }),
    }
}

fn process_view(
    inventory: explorer_application::system_inventory::ProcessInventory,
) -> ProcessInventory {
    use explorer_application::system_inventory::{ProcessOwner as Owner, ProcessStatus as Status};
    use explorer_contracts::{ProcessOwner, ProcessStatus};
    ProcessInventory {
        supported: inventory.supported,
        complete: inventory.complete,
        unavailable: inventory.unavailable,
        processes: inventory
            .processes
            .into_iter()
            .map(|p| ProcessSample {
                creative_profile: p.creative_profile().map(|profile| {
                    use explorer_application::system_inventory::CreativeProfile as A;
                    use explorer_contracts::CreativeProfile as C;
                    match profile {
                        A::Lightroom => C::Lightroom,
                        A::Photoshop => C::Photoshop,
                        A::Luminar => C::Luminar,
                        A::CaptureOne => C::CaptureOne,
                        A::Premiere => C::Premiere,
                        A::Resolve => C::Resolve,
                    }
                }),
                pid: p.pid,
                quit_key: p.quit_key.map(|k| k.as_str().to_owned()),
                file_key: p.file_key.map(|k| k.as_str().to_owned()),
                status: p.status.map(|status| match status {
                    Status::Starting => ProcessStatus::Starting,
                    Status::Runnable => ProcessStatus::Runnable,
                    Status::Sleeping => ProcessStatus::Sleeping,
                    Status::Stopped => ProcessStatus::Stopped,
                    Status::Zombie => ProcessStatus::Zombie,
                }),
                owner: p.owner.map(|owner| match owner {
                    Owner::CurrentUser => ProcessOwner::CurrentUser,
                    Owner::OtherUser => ProcessOwner::OtherUser,
                    Owner::Privileged => ProcessOwner::Privileged,
                }),
                parent_pid: p.parent_pid,
                thread_count: p.thread_count,
                cpu_time_ms: text(p.cpu_time_ms),
                started_unix_ms: text(p.started_unix_ms),
                monitor_only_reason: match p.monitor_only_reason {
                    Reason::System => MonitorOnlyReason::System,
                    Reason::Critical => MonitorOnlyReason::Critical,
                    Reason::SecurityService => MonitorOnlyReason::SecurityService,
                    Reason::FileExplorer => MonitorOnlyReason::FileExplorer,
                    Reason::OtherUser => MonitorOnlyReason::OtherUser,
                    Reason::OwnerUnknown => MonitorOnlyReason::OwnerUnknown,
                    Reason::IdentityUnknown => MonitorOnlyReason::IdentityUnknown,
                    Reason::ProtectionUnknown => MonitorOnlyReason::ProtectionUnknown,
                    Reason::ControlsDisabled => MonitorOnlyReason::ControlsDisabled,
                },
                instance_id: p.instance_id,
                name: p.name,
                app_key: p.app_key,
                app_name: p.app_name,
                cpu_percent: p.cpu_percent,
                resident_bytes: text(p.resident_bytes),
                read_bytes_per_second: text(p.read_bytes_per_second),
                write_bytes_per_second: text(p.write_bytes_per_second),
            })
            .collect(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use explorer_application::system_inventory as model;

    #[test]
    fn process_columns_preserve_zero_missing_and_categorical_ownership() {
        let snapshot = Snapshot::Processes(model::ProcessInventory {
            supported: true,
            complete: true,
            unavailable: 0,
            processes: vec![model::ProcessSample {
                pid: 42,
                quit_key: None,
                file_key: None,
                name: "Worker".into(),
                instance_id: None,
                app_key: None,
                app_name: None,
                monitor_only_reason: Reason::IdentityUnknown,
                status: Some(model::ProcessStatus::Sleeping),
                owner: Some(model::ProcessOwner::OtherUser),
                parent_pid: Some(0),
                thread_count: None,
                started_unix_ms: Some(1234567890000),
                cpu_time_ms: Some(0),
                cpu_percent: None,
                resident_bytes: None,
                read_bytes_per_second: None,
                write_bytes_per_second: None,
            }],
        });
        let value = serde_json::to_value(from_snapshot(snapshot)).unwrap();
        let row = &value["data"]["processes"][0];
        assert_eq!(row["owner"], "otherUser");
        assert_eq!(row["status"], "sleeping");
        assert_eq!(row["parentPid"], 0);
        assert!(row["threadCount"].is_null());
        assert_eq!(row["cpuTimeMs"], "0");
        assert_eq!(row["startedUnixMs"], "1234567890000");
        assert_eq!(row["monitorOnlyReason"], "identityUnknown");
    }

    #[test]
    fn wire_view_distinguishes_zero_unavailable_and_large_counters() {
        let snapshot = Snapshot::Resources(Box::new(model::ResourceSample {
            memory_total: Some(u64::MAX),
            memory_available: Some(0),
            memory_file_backed: Some(u64::MAX - 1),
            memory_purgeable: Some(0),
            disk_devices: Some(vec![model::DiskDeviceRate {
                id: "1-2".into(),
                name: "disk0".into(),
                capacity_bytes: Some(u64::MAX),
                aggregate: false,
                read_bytes_per_second: Some(0),
                write_bytes_per_second: None,
            }]),
            gpu_issue: Some(model::GpuIssue::MultipleAccelerators),
            network_receive_bytes_per_second: Some(0),
            network_interface_count: Some(1),
            power_saver: Some(false),
            thermal_supported: Some(true),
            thermal_state: Some(model::ThermalState::Fair),
            ..Default::default()
        }));
        let value = serde_json::to_value(from_snapshot(snapshot)).unwrap();
        assert_eq!(value["kind"], "resources");
        assert_eq!(value["data"]["memoryTotal"], u64::MAX.to_string());
        assert_eq!(value["data"]["memoryAvailable"], "0");
        assert_eq!(
            value["data"]["memoryFileBacked"],
            (u64::MAX - 1).to_string()
        );
        assert_eq!(value["data"]["memoryPurgeable"], "0");
        assert!(value["data"]["memoryFree"].is_null());
        let disk = &value["data"]["diskDevices"][0];
        assert_eq!(disk["capacityBytes"], u64::MAX.to_string());
        assert_eq!(disk["aggregate"], false);
        assert_eq!(disk["readBytesPerSecond"], "0");
        assert!(disk["writeBytesPerSecond"].is_null());
        assert_eq!(value["data"]["gpuIssue"], "multipleAccelerators");
        assert_eq!(value["data"]["powerSaver"], false);
        assert_eq!(value["data"]["networkReceiveBytesPerSecond"], "0");
        assert!(value["data"]["networkSendBytesPerSecond"].is_null());
        assert_eq!(value["data"]["thermalSupported"], true);
        assert_eq!(value["data"]["thermalState"], "fair");
    }
}
