//! Read-only native application inventory and host resource sampling port.
#[derive(Debug, Clone)]
pub struct InstalledApplication {
    pub key: String,
    pub name: String,
    pub location: String,
    pub scope: &'static str,
}
#[derive(Debug)]
pub struct ApplicationInventory {
    pub supported: bool,
    pub complete: bool,
    pub applications: Vec<InstalledApplication>,
}
#[derive(Debug)]
pub struct ApplicationSize {
    pub logical_bytes: u64,
    pub files: u64,
    pub complete: bool,
}
#[derive(Debug, Default)]
pub struct ResourceSample {
    pub cpu_percent: Option<f64>,
    pub memory_total: Option<u64>,
    pub memory_available: Option<u64>,
    pub memory_active: Option<u64>,
    pub memory_wired: Option<u64>,
    pub memory_compressed: Option<u64>,
    pub memory_free: Option<u64>,
}
pub trait SystemInventoryProvider {
    fn applications(&self) -> ApplicationInventory;
    fn application_size(&self, key: &str) -> Option<ApplicationSize>;
    fn resources(&self) -> ResourceSample;
}
