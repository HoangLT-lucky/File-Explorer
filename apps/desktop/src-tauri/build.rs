fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            "file_operation",
            "browse_directory",
            "preview_request",
            "cancel_preview",
            "thumbnail_request",
            "cancel_thumbnail",
            "cancel_browse",
            "release_browse",
            "shell_volumes",
            "shell_probe",
            "shell_restore",
            "shell_save",
            "shell_open_window",
            "shell_close_window",
            "shell_quit",
            "shell_quit_ready",
            "simulate_job",
            "foundation_status",
            "frontend_ready",
            "task_manager_status",
            "task_manager_control",
        ]),
    ))
    .expect("Tauri configuration and permission generation must succeed");
}
