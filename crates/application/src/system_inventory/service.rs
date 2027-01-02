//! Process-wide admission policy and platform-independent monitor snapshots.
use super::{
    ApplicationInventory, ApplicationKey, ApplicationSize, GpuIssue, MAX_APPLICATIONS, MAX_CORES,
    MAX_DISKS, MAX_INTERFACES, MAX_PROCESSES, MonitorProvider, ProcessInventory, ProcessOwner,
    ProcessSample, ResourceSample,
};
use crate::AppError;
use std::{
    sync::atomic::{AtomicUsize, Ordering},
    time::Duration,
};

#[derive(Clone, Copy)]
pub enum ActivityWork {
    Inventory,
    Inspection,
    QuitReview,
    Icon,
}

/// No backlog. A blocked native call owns its permit even after its caller leaves.
#[derive(Default)]
pub struct ActivityService {
    inventory: AtomicUsize,
    icons: AtomicUsize,
    inspection: AtomicUsize,
    quit_review: AtomicUsize,
}

#[must_use]
pub struct ActivityPermit<'a> {
    active: &'a AtomicUsize,
    timeout: Duration,
}

impl ActivityService {
    pub fn reserve(&self, work: ActivityWork) -> Result<ActivityPermit<'_>, AppError> {
        let (active, capacity, seconds) = match work {
            ActivityWork::Inventory => (&self.inventory, 1, 8),
            ActivityWork::QuitReview => (&self.quit_review, 1, 25),
            ActivityWork::Inspection => (&self.inspection, 1, 2),
            ActivityWork::Icon => (&self.icons, 2, 3),
        };
        active
            .try_update(Ordering::AcqRel, Ordering::Acquire, |n| {
                (n < capacity).then_some(n + 1)
            })
            .map_err(|_| AppError::Busy)?;
        Ok(ActivityPermit {
            active,
            timeout: Duration::from_secs(seconds),
        })
    }
}

impl ActivityPermit<'_> {
    pub fn timeout(&self) -> Duration {
        self.timeout
    }
}

impl Drop for ActivityPermit<'_> {
    fn drop(&mut self) {
        self.active.fetch_sub(1, Ordering::Release);
    }
}

pub enum MonitorQuery {
    Diagnostics,
    Applications,
    Resources,
    Processes,
    ProcessFiles(super::ProcessFileKey),
    ApplicationSize(ApplicationKey),
}

#[derive(Debug)]
pub enum Snapshot {
    Diagnostics(Box<ResourceSample>, ProcessInventory),
    Applications(ApplicationInventory),
    Resources(Box<ResourceSample>),
    Processes(ProcessInventory),
    ProcessFiles(super::ProcessFiles),
    ApplicationSize(ApplicationSize),
}

// Never expose a stale lookup key if a provider reports contradictory protection evidence.
fn restrict_keys(row: &mut ProcessSample) {
    use crate::process_safety::MonitorOnlyReason;
    let owned = row.pid > 1
        && row.owner == Some(ProcessOwner::CurrentUser)
        && row.instance_id.as_ref().is_some_and(|s| !s.is_empty());
    if !owned || !row.monitor_only_reason.allows_file_lookup() {
        row.file_key = None;
    }
    if !owned
        // A quiet interval cannot establish that catalog or export writes have finished.
        || row.creative_profile().is_some()
        || row.monitor_only_reason != MonitorOnlyReason::ProtectionUnknown
        || row.app_key.as_ref().is_none_or(String::is_empty)
    {
        row.quit_key = None;
    }
}

fn percentage(value: Option<f64>) -> Option<f64> {
    value.filter(|v| (0.0..=100.0).contains(v))
}

impl MonitorQuery {
    /// Enforce the same output limits for every adapter, including partial samples.
    pub fn sample(self, provider: &impl MonitorProvider) -> Result<Snapshot, AppError> {
        Ok(match self {
            Self::Diagnostics => {
                // Reuse all counter validation and mandatory process protections.
                let Snapshot::Resources(mut host) = Self::Resources.sample(provider)? else {
                    return Err(AppError::Internal);
                };
                let Snapshot::Processes(mut inventory) = Self::Processes.sample(provider)? else {
                    return Err(AppError::Internal);
                };
                host.disk_devices = None;
                host.core_percent = None;
                for row in &mut inventory.processes {
                    row.quit_key = None;
                    row.app_key = None;
                }
                Snapshot::Diagnostics(host, inventory)
            }
            Self::Applications => {
                let mut inventory = provider.applications();
                if !inventory.supported {
                    inventory.complete = false;
                    inventory.applications.clear();
                } else if inventory.applications.len() > MAX_APPLICATIONS {
                    inventory.applications.truncate(MAX_APPLICATIONS);
                    inventory.complete = false;
                }
                Snapshot::Applications(inventory)
            }
            Self::ApplicationSize(key) => Snapshot::ApplicationSize(
                provider
                    .application_size(&key)
                    .ok_or(AppError::InvalidRequest)?,
            ),
            Self::ProcessFiles(key) => {
                Snapshot::ProcessFiles(provider.process_files(&key).bounded())
            }
            Self::Processes => {
                let mut inventory = provider.processes();
                if !inventory.supported {
                    inventory = ProcessInventory::default();
                } else {
                    if inventory.processes.len() > MAX_PROCESSES {
                        inventory.processes.truncate(MAX_PROCESSES);
                        inventory.complete = false;
                    }
                    inventory.complete &= inventory.unavailable == 0;
                    for process in &mut inventory.processes {
                        restrict_keys(process);
                        // Per-process CPU may exceed one logical core.
                        process.cpu_percent =
                            process.cpu_percent.filter(|p| p.is_finite() && *p >= 0.0);
                    }
                }
                Snapshot::Processes(inventory)
            }
            Self::Resources => {
                let mut sample = provider.resources();
                sample.cpu_percent = percentage(sample.cpu_percent);
                // User and system are shares of the same host interval. An invalid
                // split must never erase a separately valid total or imply zero.
                let breakdown = percentage(sample.cpu_user_percent)
                    .zip(percentage(sample.cpu_system_percent))
                    .filter(|(user, system)| {
                        sample
                            .cpu_percent
                            .is_some_and(|busy| (user + system - busy).abs() < 1e-6)
                    });
                (sample.cpu_user_percent, sample.cpu_system_percent) = breakdown.unzip();
                if sample.gpu_issue.is_some() {
                    sample.gpu_percent = None;
                } else {
                    sample.gpu_percent = percentage(sample.gpu_percent);
                    if sample.gpu_percent.is_none() {
                        sample.gpu_issue = Some(GpuIssue::CounterUnavailable);
                    }
                }
                if sample.thermal_supported == Some(false) {
                    sample.thermal_state = None;
                }
                sample.network_interface_count = sample
                    .network_interface_count
                    .filter(|&count| count <= MAX_INTERFACES);
                // A successful empty inventory differs from live interfaces carrying no traffic.
                if !matches!(sample.network_interface_count, Some(1..)) {
                    sample.network_receive_bytes_per_second = None;
                    sample.network_send_bytes_per_second = None;
                }
                if sample.battery_present == Some(true) {
                    sample.battery_percent = percentage(sample.battery_percent);
                } else {
                    sample.battery_percent = None;
                    sample.battery_charging = None;
                }
                // Individual physical counters may overlap. Never derive pressure
                // from their sum, or discard a valid counter when capacity is unknown.
                sample.memory_total = sample.memory_total.filter(|&n| n > 0);
                if let Some(total) = sample.memory_total {
                    for counter in [
                        &mut sample.memory_available,
                        &mut sample.memory_active,
                        &mut sample.memory_inactive,
                        &mut sample.memory_wired,
                        &mut sample.memory_compressed,
                        &mut sample.memory_file_backed,
                        &mut sample.memory_purgeable,
                        &mut sample.memory_system_cache,
                        &mut sample.memory_free,
                    ] {
                        *counter = counter.filter(|&n| n <= total);
                    }
                }
                if let Some(total) = sample.swap_total {
                    sample.swap_used = sample.swap_used.filter(|&n| n <= total);
                }
                // No completeness flag for these groups. Omit over-limit groups
                // instead of presenting a partial set as the whole device.
                sample.core_percent = sample
                    .core_percent
                    .filter(|v| !v.is_empty() && v.len() <= MAX_CORES);
                if let Some(cores) = &mut sample.core_percent {
                    for core in cores {
                        *core = percentage(*core);
                    }
                }
                // Identity is the chart key. Ambiguous groups cannot be joined across samples.
                sample.disk_devices = sample.disk_devices.filter(|devices| {
                    let mut ids = std::collections::HashSet::new();
                    devices.len() <= MAX_DISKS
                        && devices.iter().all(|d| {
                            !d.id.is_empty()
                                && d.id.len() <= 64
                                && d.id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-')
                                && ids.insert(&d.id)
                        })
                });
                for device in sample.disk_devices.iter_mut().flatten() {
                    device.capacity_bytes = device
                        .capacity_bytes
                        .filter(|&n| !device.aggregate && n > 0);
                }
                Snapshot::Resources(Box::new(sample))
            }
        })
    }
}
