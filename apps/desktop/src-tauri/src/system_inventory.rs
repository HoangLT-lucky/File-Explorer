use explorer_application::{AppError, system_inventory::SystemInventoryProvider, validate_request};
use explorer_contracts::{
    ApiError, ApplicationInventory, ApplicationSize, InstalledApplication, InventoryAction,
    ResourceSample, SystemInventoryRequest, SystemInventoryView,
};
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::WebviewWindow;

#[tauri::command]
pub async fn system_inventory(
    window: WebviewWindow,
    request: SystemInventoryRequest,
) -> Result<SystemInventoryView, ApiError> {
    validate_request(window.label(), request.version, &request.request_id)
        .map_err(super::api_error)?;
    match (&request.action, &request.app_key) {
        (InventoryAction::ApplicationSize, Some(key))
            if !key.is_empty()
                && key.len() <= 8192
                && key.bytes().all(|c| c.is_ascii_hexdigit()) => {}
        (InventoryAction::Applications | InventoryAction::Resources, None) => {}
        _ => return Err(super::api_error(AppError::InvalidRequest)),
    }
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
                    SystemInventoryView::Resources(ResourceSample {
                        cpu_percent: s.cpu_percent,
                        memory_total: text(s.memory_total),
                        memory_available: text(s.memory_available),
                        memory_active: text(s.memory_active),
                        memory_wired: text(s.memory_wired),
                        memory_compressed: text(s.memory_compressed),
                        memory_free: text(s.memory_free),
                    })
                }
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
