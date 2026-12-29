//! Bounded host inventory and native UI dispatch. No user-supplied path or process action.
use crate::NativePlatform;
use explorer_application::system_inventory::{
    ApplicationInventory, ApplicationSize, MaintenanceTool, ProcessInventory, ResourceSample,
    SystemInventoryProvider, UninstallReview,
};

#[cfg(target_os = "macos")]
fn maintenance_app(tool: MaintenanceTool) -> &'static std::path::Path {
    std::path::Path::new(match tool {
        MaintenanceTool::Storage | MaintenanceTool::Backup => {
            "/System/Applications/System Settings.app"
        }
        MaintenanceTool::Snapshots => "/System/Applications/Utilities/Disk Utility.app",
    })
}

impl SystemInventoryProvider for NativePlatform {
    fn open_maintenance(&self, tool: MaintenanceTool) -> bool {
        #[cfg(target_os = "macos")]
        {
            use explorer_application::platform::ShellProvider;
            let app = maintenance_app(tool);
            std::fs::symlink_metadata(app).is_ok_and(|meta| meta.is_dir())
                && self.open_file(&crate::from_path(app)).is_ok()
        }
        #[cfg(target_os = "windows")]
        {
            crate::windows::open_maintenance(tool)
        }
    }
    fn applications(&self) -> ApplicationInventory {
        native::applications()
    }
    fn application_size(&self, key: &str) -> Option<ApplicationSize> {
        native::application_size(key)
    }
    fn uninstall_review(&self, key: &str) -> Option<UninstallReview> {
        #[cfg(target_os = "macos")]
        {
            native::review(key)
        }
        #[cfg(target_os = "windows")]
        {
            let _ = key;
            None
        }
    }
    fn native_uninstall(&self, key: Option<&str>) -> bool {
        #[cfg(target_os = "macos")]
        {
            use explorer_application::platform::ShellProvider;
            key.and_then(|id| native::target(&native::roots(), id))
                .is_some_and(|path| self.reveal_file(&crate::from_path(&path)).is_ok())
        }
        #[cfg(target_os = "windows")]
        {
            key.is_none() && crate::windows::installed_apps()
        }
    }
    fn processes(&self) -> ProcessInventory {
        #[cfg(target_os = "macos")]
        {
            process_inventory::processes()
        }
        #[cfg(not(target_os = "macos"))]
        {
            ProcessInventory::default()
        }
    }
    fn resources(&self) -> ResourceSample {
        native::resources()
    }
}

#[cfg(target_os = "macos")]
#[path = "process_inventory.rs"]
mod process_inventory;

#[cfg(target_os = "macos")]
#[path = "hardware_monitor.rs"]
pub(crate) mod hardware_monitor;

#[cfg(target_os = "macos")]
mod native {
    use super::*;
    use explorer_application::system_inventory::InstalledApplication;
    use std::{
        fs,
        os::unix::{ffi::OsStrExt, fs::MetadataExt},
        path::{Path, PathBuf},
        time::{Duration, Instant},
    };
    const CAP: usize = 512;
    const ENTRY_CAP: usize = 8192;
    fn key(path: &Path) -> Option<String> {
        let m = fs::symlink_metadata(path).ok()?;
        if !m.is_dir() {
            return None;
        }
        Some(identity(path, &m))
    }
    fn identity(path: &Path, m: &fs::Metadata) -> String {
        use std::fmt::Write;
        path.as_os_str().as_bytes().iter().fold(
            format!(
                "{:016x}{:016x}{:016x}{:016x}",
                m.dev(),
                m.ino(),
                m.ctime(),
                m.ctime_nsec()
            ),
            |mut out, b| {
                let _ = write!(out, "{b:02x}");
                out
            },
        )
    }
    pub(super) fn roots() -> Vec<(PathBuf, &'static str)> {
        use explorer_application::platform::{DirectoryProvider, UserDirectory};
        let mut roots = vec![
            (PathBuf::from("/Applications"), "Local"),
            (PathBuf::from("/System/Applications"), "System"),
        ];
        if let Ok(home) = NativePlatform::default().directory(UserDirectory::Home)
            && let Ok(path) = crate::to_path(&home)
        {
            roots.push((path.join("Applications"), "User"));
        }
        roots
    }
    pub(super) fn discover(
        roots: &[(PathBuf, &'static str)],
    ) -> (Vec<(InstalledApplication, PathBuf)>, bool) {
        let mut result = Vec::new();
        let mut complete = true;
        let mut visited = 0usize;
        let start = Instant::now();
        let mut pending: Vec<_> = roots
            .iter()
            .map(|(path, scope)| (path.clone(), *scope, 0))
            .collect();
        while let Some((root, scope, depth)) = pending.pop() {
            if start.elapsed() >= Duration::from_secs(2)
                || visited >= ENTRY_CAP
                || result.len() >= CAP
            {
                complete = false;
                break;
            }
            let meta = match fs::symlink_metadata(&root) {
                Ok(m) => m,
                Err(e) if e.kind() == std::io::ErrorKind::NotFound && depth == 0 => continue,
                Err(_) => {
                    complete = false;
                    continue;
                }
            };
            if !meta.is_dir() || meta.file_type().is_symlink() {
                complete = false;
                continue;
            }
            let Ok(entries) = fs::read_dir(&root) else {
                complete = false;
                continue;
            };
            for entry in entries {
                if start.elapsed() >= Duration::from_secs(2)
                    || visited >= ENTRY_CAP
                    || result.len() >= CAP
                {
                    complete = false;
                    break;
                }
                visited += 1;
                let Ok(entry) = entry else {
                    complete = false;
                    continue;
                };
                let Ok(kind) = entry.file_type() else {
                    complete = false;
                    continue;
                };
                if !kind.is_dir() || kind.is_symlink() {
                    continue;
                }
                let path = entry.path();
                if path
                    .extension()
                    .is_some_and(|ext| ext.eq_ignore_ascii_case("app"))
                {
                    let Some(id) = key(&path) else {
                        complete = false;
                        continue;
                    };
                    if id.len() > 8192 {
                        complete = false;
                        continue;
                    }
                    let name = path
                        .file_stem()
                        .unwrap_or_default()
                        .to_string_lossy()
                        .into_owned();
                    result.push((
                        InstalledApplication {
                            key: id,
                            name,
                            location: path.to_string_lossy().into_owned(),
                            scope,
                        },
                        path,
                    ));
                } else if depth < 1 && path.extension().is_none() {
                    pending.push((path, scope, depth + 1));
                }
            }
        }
        result.sort_by(|a, b| {
            a.0.name
                .to_lowercase()
                .cmp(&b.0.name.to_lowercase())
                .then(a.0.key.cmp(&b.0.key))
        });
        (result, complete)
    }
    pub(super) fn applications() -> ApplicationInventory {
        let (found, complete) = discover(&roots());
        ApplicationInventory {
            supported: true,
            complete,
            applications: found.into_iter().map(|(a, _)| a).collect(),
        }
    }
    fn directory(path: &Path) -> std::io::Result<fs::Metadata> {
        use std::os::unix::fs::OpenOptionsExt;
        fs::OpenOptions::new()
            .read(true)
            .custom_flags(libc::O_DIRECTORY | libc::O_NOFOLLOW_ANY)
            .open(path)?
            .metadata()
    }
    // Resolve only a current inventory member. Never turn a caller string into a path.
    pub(super) fn target(roots: &[(PathBuf, &'static str)], id: &str) -> Option<PathBuf> {
        let (_, path) = discover(roots)
            .0
            .into_iter()
            .find(|(app, _)| app.key == id && matches!(app.scope, "Local" | "User"))?;
        let metadata = directory(&path).ok()?;
        if identity(&path, &metadata) != id || std::env::current_exe().ok()?.starts_with(&path) {
            return None;
        }
        Some(path)
    }
    fn support(home: &Path, name: &str) -> UninstallReview {
        let mut review = UninstallReview {
            support_folders: vec![],
            complete: true,
        };
        if name.is_empty() || matches!(name, "." | "..") || name.contains('/') {
            review.complete = false;
            return review;
        }
        for parent in [
            "Library/Application Support",
            "Library/Caches",
            "Library/Logs",
        ] {
            let relative = format!("{parent}/{name}");
            match directory(&home.join(&relative)) {
                Ok(_) => review.support_folders.push(format!("~/{relative}")),
                Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
                Err(_) => review.complete = false,
            }
        }
        review
    }
    pub(super) fn review(id: &str) -> Option<UninstallReview> {
        use explorer_application::platform::{DirectoryProvider, UserDirectory};
        let path = target(&roots(), id)?;
        let home = NativePlatform::default()
            .directory(UserDirectory::Home)
            .ok()?;
        Some(support(
            &crate::to_path(&home).ok()?,
            path.file_stem()?.to_str()?,
        ))
    }
    fn measure(root: &Path, cap: usize, duration: Duration) -> Option<ApplicationSize> {
        let root_meta = fs::symlink_metadata(root).ok()?;
        if !root_meta.is_dir() || root_meta.file_type().is_symlink() {
            return None;
        }
        let device = root_meta.dev();
        let start = Instant::now();
        let mut size = ApplicationSize {
            logical_bytes: 0,
            files: 0,
            complete: true,
        };
        let mut stack = vec![fs::read_dir(root).ok()?];
        let mut visited = 0;
        // One iterator per depth; do not enqueue an entire directory tree.
        while let Some(entries) = stack.last_mut() {
            if visited >= cap || start.elapsed() >= duration {
                size.complete = false;
                break;
            }
            let Some(entry) = entries.next() else {
                stack.pop();
                continue;
            };
            visited += 1;
            let Ok(entry) = entry else {
                size.complete = false;
                continue;
            };
            let Ok(meta) = fs::symlink_metadata(entry.path()) else {
                size.complete = false;
                continue;
            };
            if meta.file_type().is_symlink() {
                continue;
            }
            if meta.dev() != device {
                size.complete = false;
                continue;
            }
            if meta.is_file() {
                size.files += 1;
                size.logical_bytes = size.logical_bytes.saturating_add(meta.len());
            } else if meta.is_dir() {
                if stack.len() >= 64 {
                    size.complete = false;
                    continue;
                }
                match fs::read_dir(entry.path()) {
                    Ok(dir) => stack.push(dir),
                    Err(_) => size.complete = false,
                }
            }
        }
        Some(size)
    }
    pub(super) fn application_size(id: &str) -> Option<ApplicationSize> {
        // Re-discover allowed roots; never decode an IPC key into a path.
        let (found, _) = discover(&roots());
        let (_, path) = found.into_iter().find(|(a, _)| a.key == id)?;
        measure(&path, 50_000, Duration::from_secs(3))
    }
    // Keep one Mach host send right for the lifetime of the process.
    #[allow(deprecated)] // Stable Darwin ABI via the existing libc dependency.
    fn host() -> libc::mach_port_t {
        static HOST: std::sync::OnceLock<libc::mach_port_t> = std::sync::OnceLock::new();
        // SAFETY: mach_host_self returns a host send right; cached once.
        *HOST.get_or_init(|| unsafe { libc::mach_host_self() })
    }
    fn cpu() -> Option<[u32; 4]> {
        let mut info = std::mem::MaybeUninit::<libc::host_cpu_load_info>::zeroed();
        let mut count = libc::HOST_CPU_LOAD_INFO_COUNT;
        // SAFETY: buffer is sized for the specified Mach flavor; count is in integer units.
        let result = unsafe {
            libc::host_statistics(
                host(),
                libc::HOST_CPU_LOAD_INFO,
                info.as_mut_ptr().cast(),
                &mut count,
            )
        };
        if result != 0 || count < libc::HOST_CPU_LOAD_INFO_COUNT {
            return None;
        }
        // SAFETY: successful call initialized the requested structure.
        Some(unsafe { info.assume_init() }.cpu_ticks)
    }
    #[allow(deprecated)] // Stable Mach API, deallocates kernel-returned VM storage.
    fn core_ticks() -> Option<Vec<[u32; 4]>> {
        let (mut processors, mut count) = (0, 0);
        let mut info: libc::processor_info_array_t = std::ptr::null_mut();
        // SAFETY: all output pointers are valid and initialized.
        let result = unsafe {
            libc::host_processor_info(
                host(),
                libc::PROCESSOR_CPU_LOAD_INFO,
                &mut processors,
                &mut info,
                &mut count,
            )
        };
        if result != 0 || info.is_null() {
            return None;
        }
        struct VmBuffer(libc::processor_info_array_t, u32);
        impl Drop for VmBuffer {
            fn drop(&mut self) {
                // SAFETY: kernel allocated the array with count integer units in this task.
                unsafe {
                    libc::vm_deallocate(
                        libc::mach_task_self(),
                        self.0 as libc::vm_address_t,
                        self.1 as usize * std::mem::size_of::<libc::integer_t>(),
                    );
                }
            }
        }
        let buffer = VmBuffer(info, count);
        if !(1..=256).contains(&processors) || count != processors * 4 {
            return None;
        }
        // SAFETY: Mach returned a valid count of initialized integer ticks.
        let ticks = unsafe { std::slice::from_raw_parts(buffer.0, count as usize) };
        Some(
            ticks
                .as_chunks::<4>()
                .0
                .iter()
                .map(|row| std::array::from_fn(|i| row[i] as u32))
                .collect(),
        )
    }

    fn core_rates(a: Vec<[u32; 4]>, b: Vec<[u32; 4]>) -> Option<Vec<Option<f64>>> {
        if a.len() != b.len() || a.is_empty() {
            return None;
        }
        Some(a.into_iter().zip(b).map(|(a, b)| cpu_delta(a, b)).collect())
    }
    fn swap_and_pressure(sample: &mut ResourceSample) {
        use explorer_application::system_inventory::MemoryPressure;
        let mut swap = std::mem::MaybeUninit::<libc::xsw_usage>::zeroed();
        let mut len = std::mem::size_of::<libc::xsw_usage>();
        // SAFETY: fixed read-only sysctl with correctly sized output buffer.
        let result = unsafe {
            libc::sysctlbyname(
                c"vm.swapusage".as_ptr(),
                swap.as_mut_ptr().cast(),
                &mut len,
                std::ptr::null_mut(),
                0,
            )
        };
        if result == 0 && len == std::mem::size_of::<libc::xsw_usage>() {
            // SAFETY: successful full native structure write.
            let swap = unsafe { swap.assume_init() };
            if swap.xsu_used <= swap.xsu_total {
                sample.swap_used = Some(swap.xsu_used);
                sample.swap_total = Some(swap.xsu_total);
            }
        }
        // Best-effort Darwin dispatch pressure level (not a public stable sysctl).
        let mut pressure = 0i32;
        let mut len = std::mem::size_of::<i32>();
        // SAFETY: fixed read-only sysctl, initialized output; no writes or privileged action.
        let result = unsafe {
            libc::sysctlbyname(
                c"kern.memorystatus_vm_pressure_level".as_ptr(),
                (&mut pressure as *mut i32).cast(),
                &mut len,
                std::ptr::null_mut(),
                0,
            )
        };
        if result == 0 && len == std::mem::size_of::<i32>() {
            sample.memory_pressure = match pressure {
                1 => Some(MemoryPressure::Normal),
                2 => Some(MemoryPressure::Warning),
                4 => Some(MemoryPressure::Critical),
                _ => None,
            };
        }
    }
    fn cpu_delta(a: [u32; 4], b: [u32; 4]) -> Option<f64> {
        let delta = std::array::from_fn::<_, 4, _>(|i| u64::from(b[i].wrapping_sub(a[i])));
        let total: u64 = delta.iter().sum();
        (total > 0)
            .then(|| 100.0 * (total - delta[libc::CPU_STATE_IDLE as usize]) as f64 / total as f64)
    }
    pub(super) fn resources() -> ResourceSample {
        let before = cpu();
        let core_before = core_ticks();
        let disk_before = hardware_monitor::disk_snapshot();
        let network_before = hardware_monitor::network_snapshot();
        std::thread::sleep(Duration::from_millis(250));
        let cpu_percent = before.zip(cpu()).and_then(|(a, b)| cpu_delta(a, b));
        let core_percent = core_before
            .zip(core_ticks())
            .and_then(|(a, b)| core_rates(a, b));
        let disk_devices = disk_before
            .zip(hardware_monitor::disk_snapshot())
            .and_then(|(a, b)| hardware_monitor::disk_rates(a, b));
        let network = network_before
            .zip(hardware_monitor::network_snapshot())
            .and_then(|(a, b)| hardware_monitor::network_rate(a, b));
        let mut total = 0u64;
        let mut len = std::mem::size_of::<u64>();
        // SAFETY: sysctl writes at most len bytes to the initialized u64; no input value.
        let code = unsafe {
            libc::sysctlbyname(
                c"hw.memsize".as_ptr(),
                (&mut total as *mut u64).cast(),
                &mut len,
                std::ptr::null_mut(),
                0,
            )
        };
        let memory_total = (code == 0 && len == 8 && total > 0).then_some(total);
        let mut sample = ResourceSample {
            cpu_percent,
            core_percent,
            disk_devices,
            memory_total,
            ..Default::default()
        };
        let mut info = std::mem::MaybeUninit::<libc::vm_statistics64>::zeroed();
        let mut count = libc::HOST_VM_INFO64_COUNT;
        // SAFETY: buffer matches HOST_VM_INFO64 and count is its Mach integer count.
        let result = unsafe {
            libc::host_statistics64(
                host(),
                libc::HOST_VM_INFO64,
                info.as_mut_ptr().cast(),
                &mut count,
            )
        };
        // SAFETY: sysconf has no pointer arguments.
        let pagesize = unsafe { libc::sysconf(libc::_SC_PAGESIZE) };
        if result == 0 && count >= libc::HOST_VM_INFO64_COUNT && pagesize > 0 {
            // SAFETY: success and full count initialize the requested VM stats.
            let info = unsafe { info.assume_init() };
            let bytes = |pages: u32| u64::from(pages) * pagesize as u64;
            sample.memory_active = Some(bytes(info.active_count));
            sample.memory_inactive = Some(bytes(info.inactive_count));
            sample.memory_wired = Some(bytes(info.wire_count));
            sample.memory_compressed = Some(bytes(info.compressor_page_count));
            sample.memory_free = Some(bytes(info.free_count));
        }
        if let Some((receive, send, count)) = network {
            sample.network_receive_bytes_per_second = Some(receive);
            sample.network_send_bytes_per_second = Some(send);
            sample.network_interface_count = Some(count);
        }
        swap_and_pressure(&mut sample);
        hardware_monitor::power_and_thermal(&mut sample);
        sample
    }
    #[cfg(test)]
    mod tests {
        use super::*;
        #[test]
        fn uninstall_refuses_stale_system_and_linked_targets() {
            let tmp = tempfile::tempdir().unwrap();
            let root = tmp.path().canonicalize().unwrap();
            let app = root.join("Test.app");
            fs::create_dir(&app).unwrap();
            let roots = [(root.clone(), "User")];
            let id = key(&app).unwrap();
            assert_eq!(target(&roots, &id), Some(app.clone()));
            assert!(target(&[(root.clone(), "System")], &id).is_none());
            fs::rename(&app, root.join("old")).unwrap();
            fs::create_dir(&app).unwrap();
            assert!(target(&roots, &id).is_none());
            std::os::unix::fs::symlink(&app, root.join("Other.app")).unwrap();
            assert!(key(&root.join("Other.app")).is_none());
        }
        #[test]
        fn support_matches_only_exact_directories_without_following_links() {
            let tmp = tempfile::tempdir().unwrap();
            let home = tmp.path().canonicalize().unwrap();
            fs::create_dir_all(home.join("Library/Caches/Test")).unwrap();
            fs::create_dir_all(home.join("Library/Application Support/Test Pro")).unwrap();
            fs::create_dir_all(home.join("Documents/Test")).unwrap();
            std::os::unix::fs::symlink(home.join("Documents"), home.join("Library/Logs")).unwrap();
            let review = support(&home, "Test");
            assert_eq!(review.support_folders, ["~/Library/Caches/Test"]);
            assert!(!review.complete);
            assert!(support(&home, "..").support_folders.is_empty());
        }
        #[test]
        fn fixed_roots_never_follow_links_or_descend_into_bundle_inventory() {
            let tmp = tempfile::tempdir().unwrap();
            let root = tmp.path().join("Applications");
            fs::create_dir_all(root.join("Utilities/A.app/Contents/B.app")).unwrap();
            fs::write(root.join("Utilities/A.app/data"), b"hello").unwrap();
            std::os::unix::fs::symlink(tmp.path(), root.join("Utilities/A.app/loop")).unwrap();
            std::os::unix::fs::symlink(tmp.path(), root.join("Other.app")).unwrap();
            let (apps, complete) = discover(&[(root, "Local")]);
            assert!(complete);
            assert_eq!(apps.len(), 1);
            assert_eq!(apps[0].0.name, "A");
            let size = measure(&apps[0].1, 100, Duration::from_secs(1)).unwrap();
            assert_eq!(size.logical_bytes, 5);
            assert!(size.complete);
            assert!(
                !measure(&apps[0].1, 1, Duration::from_secs(1))
                    .unwrap()
                    .complete
            );
        }
        #[test]
        fn native_resource_sample_reports_supported_values_or_absence() {
            let start = Instant::now();
            let sample = resources();
            assert!(
                sample
                    .cpu_percent
                    .is_none_or(|v| v.is_finite() && (0.0..=100.0).contains(&v))
            );
            assert!(sample.memory_total.is_none_or(|v| v > 0));
            println!(
                "CPU cores: {:?}; swap: {:?}/{:?}; memory pressure: {:?}; devices: {:?}",
                sample.core_percent,
                sample.swap_used,
                sample.swap_total,
                sample.memory_pressure,
                sample.disk_devices
            );
            assert!(sample.core_percent.as_ref().is_none_or(|cores| {
                !cores.is_empty()
                    && cores
                        .iter()
                        .all(|core| core.is_none_or(|v| (0.0..=100.0).contains(&v)))
            }));
            println!(
                "Resource sample: CPU available={}, RAM total available={}, VM counters available={}, elapsed={:?}",
                sample.cpu_percent.is_some(),
                sample.memory_total.is_some(),
                sample.memory_active.is_some(),
                start.elapsed()
            );
            let start = Instant::now();
            let inventory = applications();
            assert!(inventory.supported);
            assert!(inventory.applications.len() <= CAP);
            println!(
                "Inventory: {} applications, complete={}, elapsed={:?}",
                inventory.applications.len(),
                inventory.complete,
                start.elapsed()
            );
        }
        #[test]
        fn logical_core_rates_require_matching_counts() {
            assert!(core_rates(vec![[0; 4]], vec![]).is_none());
            let rates = core_rates(vec![[0; 4], [0; 4]], vec![[20, 20, 60, 0], [0; 4]]).unwrap();
            assert_eq!(rates, vec![Some(40.0), None]);
        }
        #[test]
        fn cpu_deltas_are_bounded_and_zero_is_unknown() {
            assert_eq!(cpu_delta([0; 4], [0; 4]), None);
            assert_eq!(cpu_delta([0; 4], [20, 20, 60, 0]), Some(40.0));
        }
    }
}

#[cfg(target_os = "windows")]
mod native {
    use super::*;
    pub(super) fn applications() -> ApplicationInventory {
        ApplicationInventory {
            supported: false,
            complete: false,
            applications: vec![],
        }
    }
    pub(super) fn application_size(_: &str) -> Option<ApplicationSize> {
        None
    }
    fn cpu() -> Option<(u64, u64)> {
        use windows::Win32::{Foundation::FILETIME, System::Threading::GetSystemTimes};
        let (mut idle, mut kernel, mut user) = (
            FILETIME::default(),
            FILETIME::default(),
            FILETIME::default(),
        );
        // SAFETY: all three pointers refer to initialized FILETIME output buffers.
        unsafe { GetSystemTimes(Some(&mut idle), Some(&mut kernel), Some(&mut user)) }.ok()?;
        let ticks = |t: FILETIME| (u64::from(t.dwHighDateTime) << 32) | u64::from(t.dwLowDateTime);
        Some((ticks(idle), ticks(kernel).checked_add(ticks(user))?))
    }
    pub(super) fn resources() -> ResourceSample {
        use windows::Win32::System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX};
        let first = cpu();
        std::thread::sleep(std::time::Duration::from_millis(250));
        let cpu_percent = first
            .zip(cpu())
            .and_then(|((idle_a, total_a), (idle_b, total_b))| {
                let idle = idle_b.checked_sub(idle_a)?;
                let total = total_b.checked_sub(total_a)?;
                (total > 0 && idle <= total).then(|| (total - idle) as f64 * 100.0 / total as f64)
            });
        let mut memory = MEMORYSTATUSEX {
            dwLength: std::mem::size_of::<MEMORYSTATUSEX>() as u32,
            ..Default::default()
        };
        // SAFETY: the native struct is initialized and its length is set.
        let valid = unsafe { GlobalMemoryStatusEx(&mut memory) }.is_ok();
        let mut sample = ResourceSample {
            cpu_percent,
            memory_total: valid.then_some(memory.ullTotalPhys),
            memory_available: valid.then_some(memory.ullAvailPhys),
            ..Default::default()
        };
        use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};
        let mut power = SYSTEM_POWER_STATUS::default();
        // SAFETY: initialized writable native power status structure.
        if unsafe { GetSystemPowerStatus(&mut power) }.is_ok() {
            sample.on_ac_power = match power.ACLineStatus {
                0 => Some(false),
                1 => Some(true),
                _ => None,
            };
            if power.BatteryFlag != 255 {
                sample.battery_present = Some(power.BatteryFlag & 128 == 0);
                if sample.battery_present == Some(true) {
                    sample.battery_percent = (power.BatteryLifePercent <= 100)
                        .then_some(f64::from(power.BatteryLifePercent));
                    sample.battery_charging = Some(power.BatteryFlag & 8 != 0);
                }
            }
        }
        sample
    }
}

#[cfg(all(test, target_os = "macos"))]
#[test]
fn maintenance_apps_are_fixed_system_bundles() {
    for tool in [
        MaintenanceTool::Storage,
        MaintenanceTool::Backup,
        MaintenanceTool::Snapshots,
    ] {
        let app = maintenance_app(tool);
        assert!(app.starts_with("/System/Applications"));
        assert!(std::fs::symlink_metadata(app).unwrap().is_dir());
        assert_eq!(
            app.file_name().unwrap(),
            if tool == MaintenanceTool::Snapshots {
                "Disk Utility.app"
            } else {
                "System Settings.app"
            }
        );
    }
}
