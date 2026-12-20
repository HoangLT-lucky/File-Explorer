use schemars::{JsonSchema, generate::SchemaSettings};
use std::{fs, path::PathBuf};
fn write<T: JsonSchema>(
    dir: &std::path::Path,
    name: &str,
) -> Result<(), Box<dyn std::error::Error>> {
    let schema = SchemaSettings::draft07()
        .into_generator()
        .into_root_schema_for::<T>();
    fs::write(
        dir.join(format!("{name}.schema.json")),
        format!("{}\n", serde_json::to_string_pretty(&schema)?),
    )?;
    Ok(())
}
fn main() -> Result<(), Box<dyn std::error::Error>> {
    let dir = PathBuf::from(
        std::env::args_os()
            .nth(1)
            .ok_or("output directory required")?,
    );
    fs::create_dir_all(&dir)?;
    write::<explorer_contracts::ArchiveRequest>(&dir, "ArchiveRequest")?;
    write::<explorer_contracts::ArchivePage>(&dir, "ArchivePage")?;
    write::<explorer_contracts::SearchRequest>(&dir, "SearchRequest")?;
    write::<explorer_contracts::SearchPage>(&dir, "SearchPage")?;
    write::<explorer_contracts::PreviewRequest>(&dir, "PreviewRequest")?;
    write::<explorer_contracts::PreviewView>(&dir, "PreviewView")?;
    write::<explorer_contracts::UsageFilesRequest>(&dir, "UsageFilesRequest")?;
    write::<explorer_contracts::UsageFilesPage>(&dir, "UsageFilesPage")?;
    write::<explorer_contracts::UsageHistory>(&dir, "UsageHistory")?;
    write::<explorer_contracts::UsageRevealRequest>(&dir, "UsageRevealRequest")?;
    write::<explorer_contracts::UsageRequest>(&dir, "UsageRequest")?;
    write::<explorer_contracts::UsageView>(&dir, "UsageView")?;
    write::<explorer_contracts::BrowseRequest>(&dir, "BrowseRequest")?;
    write::<explorer_contracts::BrowsePage>(&dir, "BrowsePage")?;
    write::<explorer_contracts::FoundationStatus>(&dir, "FoundationStatus")?;
    write::<explorer_contracts::FoundationRequest>(&dir, "FoundationRequest")?;
    write::<explorer_contracts::TaskManagerRequest>(&dir, "TaskManagerRequest")?;
    write::<explorer_contracts::TaskManagerStatus>(&dir, "TaskManagerStatus")?;
    write::<explorer_contracts::TaskControlRequest>(&dir, "TaskControlRequest")?;
    write::<explorer_contracts::ShellState>(&dir, "ShellState")?;
    write::<explorer_contracts::SaveShellRequest>(&dir, "SaveShellRequest")?;
    write::<explorer_contracts::ShellProbeRequest>(&dir, "ShellProbeRequest")?;
    write::<explorer_contracts::DownloadRequest>(&dir, "DownloadRequest")?;
    write::<explorer_contracts::ShellVolumes>(&dir, "ShellVolumes")?;
    write::<explorer_contracts::CleanupRequest>(&dir, "CleanupRequest")?;
    write::<explorer_contracts::CleanupPage>(&dir, "CleanupPage")?;
    write::<explorer_contracts::DuplicateRequest>(&dir, "DuplicateRequest")?;
    write::<explorer_contracts::DuplicatePage>(&dir, "DuplicatePage")?;
    write::<explorer_contracts::SystemInventoryRequest>(&dir, "SystemInventoryRequest")?;
    write::<explorer_contracts::SystemInventoryView>(&dir, "SystemInventoryView")?;
    write::<explorer_contracts::ApiError>(&dir, "ApiError")
}
