use explorer_application::{
    AppError,
    system_inventory::{MaintenanceTool, SystemInventoryProvider},
    validate_request,
};
use explorer_contracts::{
    ApiError, ApplicationInventory, ApplicationSize, InstalledApplication, InventoryAction,
    ProcessInventory, ProcessSample, ResourceSample, SystemInventoryRequest, SystemInventoryView,
};
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::WebviewWindow;

fn validate_inventory_action(request: &SystemInventoryRequest) -> Result<(), ApiError> {
    match (&request.action, &request.app_key) {
        #[cfg(target_os = "windows")]
        (InventoryAction::NativeUninstall, None) => {}
        (
            InventoryAction::ApplicationSize
            | InventoryAction::UninstallReview
            | InventoryAction::NativeUninstall,
            Some(key),
        ) if !key.is_empty() && key.len() <= 8192 && key.bytes().all(|c| c.is_ascii_hexdigit()) => {
        }
        (
            InventoryAction::OpenStorageSettings
            | InventoryAction::OpenSnapshotTools
            | InventoryAction::OpenBackupSettings
            | InventoryAction::Applications
            | InventoryAction::Resources
            | InventoryAction::Processes,
            None,
        ) => {}
        _ => return Err(super::api_error(AppError::InvalidRequest)),
    }
    Ok(())
}

#[tauri::command]
pub async fn system_inventory(
    window: WebviewWindow,
    request: SystemInventoryRequest,
) -> Result<SystemInventoryView, ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    validate_inventory_action(&request)?;
    static BUSY: AtomicBool = AtomicBool::new(false);
    if BUSY.swap(true, Ordering::AcqRel) {
        return Err(super::api_error(AppError::Busy));
    }
    crate::providers::bounded(
        std::time::Duration::from_secs(8),
        std::sync::Arc::default(),
        move || {
            struct Guard;
            impl Drop for Guard {
                fn drop(&mut self) {
                    BUSY.store(false, Ordering::Release);
                }
            }
            let _guard = Guard;
            let provider = explorer_platform::NativePlatform::default();
            Ok(match request.action {
                InventoryAction::OpenStorageSettings => SystemInventoryView::OpenStorageSettings(
                    provider.open_maintenance(MaintenanceTool::Storage),
                ),
                InventoryAction::OpenSnapshotTools => SystemInventoryView::OpenSnapshotTools(
                    provider.open_maintenance(MaintenanceTool::Snapshots),
                ),
                InventoryAction::OpenBackupSettings => SystemInventoryView::OpenBackupSettings(
                    provider.open_maintenance(MaintenanceTool::Backup),
                ),
                InventoryAction::Applications => {
                    let inventory = provider.applications();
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
                                scope: app.scope.to_string(),
                            })
                            .collect(),
                    })
                }
                InventoryAction::Resources => {
                    let s = provider.resources();
                    let text = |v: Option<u64>| v.map(|n| n.to_string());
                    SystemInventoryView::Resources(Box::new(ResourceSample {
                        cpu_percent: s.cpu_percent,
                        gpu_percent: s.gpu_percent,
                        core_percent: s.core_percent,
                        memory_total: text(s.memory_total),
                        memory_available: text(s.memory_available),
                        memory_active: text(s.memory_active),
                        memory_wired: text(s.memory_wired),
                        memory_compressed: text(s.memory_compressed),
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
                    }))
                }
                InventoryAction::Processes => {
                    let inventory = provider.processes();
                    let text = |v: Option<u64>| v.map(|n| n.to_string());
                    SystemInventoryView::Processes(ProcessInventory {
                        supported: inventory.supported,
                        complete: inventory.complete,
                        unavailable: inventory.unavailable,
                        processes: inventory
                            .processes
                            .into_iter()
                            .map(|p| ProcessSample {
                                pid: p.pid,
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
                    })
                }
                InventoryAction::UninstallReview => {
                    let review = provider
                        .uninstall_review(request.app_key.as_deref().unwrap_or_default())
                        .ok_or_else(|| super::api_error(AppError::InvalidRequest))?;
                    SystemInventoryView::UninstallReview(explorer_contracts::UninstallReview {
                        support_folders: review.support_folders,
                        complete: review.complete,
                    })
                }
                InventoryAction::NativeUninstall => SystemInventoryView::NativeUninstall(
                    provider.native_uninstall(request.app_key.as_deref()),
                ),
                InventoryAction::ApplicationSize => {
                    let size = provider
                        .application_size(request.app_key.as_deref().unwrap_or_default())
                        .ok_or_else(|| super::api_error(AppError::InvalidRequest))?;
                    SystemInventoryView::ApplicationSize(ApplicationSize {
                        logical_bytes: size.logical_bytes.to_string(),
                        files: size.files,
                        complete: size.complete,
                    })
                }
            })
        },
    )
    .await
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn maintenance_accepts_only_fixed_actions_without_targets() {
        for action in [
            InventoryAction::OpenStorageSettings,
            InventoryAction::OpenSnapshotTools,
            InventoryAction::OpenBackupSettings,
        ] {
            let mut request = SystemInventoryRequest {
                version: 1,
                request_id: "fixture".into(),
                action,
                app_key: None,
            };
            assert!(validate_inventory_action(&request).is_ok());
            for key in ["", "abcd", "/System", "ms-settings:recovery"] {
                request.app_key = Some(key.into());
                assert!(validate_inventory_action(&request).is_err());
            }
        }
        for action in [
            "deleteSnapshot",
            "openRecovery",
            "disableHibernation",
            "runCommand",
        ] {
            assert!(serde_json::from_value::<SystemInventoryRequest>(serde_json::json!({"version":1,"requestId":"test","action":action,"appKey":null})).is_err());
        }
    }
}
