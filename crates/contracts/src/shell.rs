use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ShellState {
    pub version: u8,
    pub tabs: Vec<String>,
    pub active_tab: usize,
    pub sidebar_width: u16,
    pub preview_width: u16,
    pub sidebar_open: bool,
    pub preview_open: bool,
    pub width: u32,
    pub height: u32,
    pub x: Option<i32>,
    pub y: Option<i32>,
    pub maximized: bool,
    #[serde(default)]
    pub session_data: Option<String>,
}
impl Default for ShellState {
    fn default() -> Self {
        Self {
            version: 1,
            tabs: vec!["Home".into()],
            active_tab: 0,
            sidebar_width: 200,
            preview_width: 260,
            sidebar_open: true,
            preview_open: true,
            width: 1100,
            height: 760,
            x: None,
            y: None,
            maximized: false,
            session_data: None,
        }
    }
}
impl ShellState {
    pub fn valid(&self) -> bool {
        self.session_data.as_ref().is_none_or(|s| {
            s.len() <= 8_000_000 && serde_json::from_str::<serde_json::Value>(s).is_ok()
        }) && self.version == 1
            && !self.tabs.is_empty()
            && self.tabs.len() <= 256
            && self.active_tab < self.tabs.len()
            && self
                .tabs
                .iter()
                .all(|s| !s.is_empty() && s.len() <= 98_304 && !s.contains('\0'))
            && (140..=360).contains(&self.sidebar_width)
            && (180..=400).contains(&self.preview_width)
            && (640..=16384).contains(&self.width)
            && (480..=16384).contains(&self.height)
    }
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SaveShellRequest {
    pub version: u8,
    pub request_id: String,
    pub state: ShellState,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ShellProbeRequest {
    pub version: u8,
    pub request_id: String,
    pub frames: u32,
    pub max_frame_ms: f64,
    pub interactions: u32,
    pub active_jobs: u32,
    pub restored: bool,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ManagedLocation {
    pub label: String,
    pub path: crate::BrowsePath,
}
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ShellVolumes {
    #[serde(default)]
    pub managed: Vec<ManagedLocation>,
    #[serde(default)]
    pub volumes: Vec<VolumeView>,
    pub labels: Vec<String>,
    pub complete: bool,
    pub unavailable_count: usize,
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn bounds_workspace_state() {
        let mut s = ShellState::default();
        assert!(s.valid());
        s.tabs = vec![];
        assert!(!s.valid());
        s = ShellState::default();
        s.width = u32::MAX;
        assert!(!s.valid());
        s = ShellState::default();
        s.active_tab = 1;
        assert!(!s.valid());
    }
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct VolumeView {
    pub label: String,
    pub mount: crate::BrowsePath,
    /// Observed mount-root object identity; not a persistent physical disk UUID.
    pub mount_identity: Option<String>,
    pub kind: String,
    pub filesystem: Option<String>,
    pub total: Option<String>,
    pub used: Option<String>,
    pub available: Option<String>,
    pub capacity_error: bool,
}
