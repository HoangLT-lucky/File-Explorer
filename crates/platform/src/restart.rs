//! One fixed installed application. No process arguments, environment or documents are replayed.
use super::super::{protection, read};
use super::{
    Application, DispatchGuard, FORCE_REVIEW, Handle, Product, QuitKey, explorer_quit_observe,
    resolve, still_authorized,
};
use explorer_application::process_safety::{
    Identity, MonitorOnlyReason,
    restart::{self, Launch, Outcome, ReopenPlan, RestartTarget},
};
use std::{
    ffi::{CString, c_char},
    os::unix::fs::MetadataExt,
    path::Path,
    ptr::NonNull,
    sync::{
        Arc,
        atomic::{AtomicBool, Ordering},
    },
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

unsafe extern "C" {
    fn explorer_confirm_restart(description: *const c_char) -> bool;
    fn explorer_restart_check(
        bundle: *const c_char,
        product: *const c_char,
        publisher: *const c_char,
        pid: i32,
        output: *mut u8,
        capacity: usize,
    ) -> usize;
    fn explorer_restart_open(
        bundle: *const c_char,
        product: *const c_char,
        check: extern "C" fn(*const std::ffi::c_void) -> bool,
        context: *const std::ffi::c_void,
    ) -> i32;
}

#[derive(PartialEq, Eq)]
struct Installation {
    bundle: (u64, u64),
    image: (u64, u64),
    signature: Vec<u8>,
}

struct Location {
    product: &'static Product,
    bundle: CString,
    identifier: CString,
    team: CString,
    image: CString,
}

fn file_id(path: &Path, directory: bool) -> Option<(u64, u64)> {
    if path.canonicalize().ok()? != path {
        return None;
    }
    let info = path.symlink_metadata().ok()?;
    if (directory && !info.is_dir()) || (!directory && !info.is_file()) {
        return None;
    }
    Some((info.dev(), info.ino()))
}

impl Location {
    fn new(product: &'static Product) -> Option<Self> {
        let root = Path::new(product.image).ancestors().nth(3)?;
        if root.parent()? != Path::new("/Applications") || root.extension()? != "app" {
            return None;
        }
        Some(Self {
            product,
            bundle: CString::new(root.to_str()?).ok()?,
            identifier: CString::new(product.identifier).ok()?,
            team: CString::new(product.team).ok()?,
            image: CString::new(product.image).ok()?,
        })
    }

    fn snapshot(&self, pid: i32) -> Option<Installation> {
        let root = Path::new(self.bundle.to_str().ok()?);
        let path = Path::new(self.product.image);
        let bundle = file_id(root, true)?;
        let image = file_id(path, false)?;
        let mut bytes = [0u8; 64];
        // SAFETY: all strings come from the fixed product table. The native
        // reader writes at most the given capacity, returning zero on failure.
        let len = unsafe {
            explorer_restart_check(
                self.bundle.as_ptr(),
                self.identifier.as_ptr(),
                self.team.as_ptr(),
                pid,
                bytes.as_mut_ptr(),
                bytes.len(),
            )
        };
        if len == 0 || file_id(root, true)? != bundle || file_id(path, false)? != image {
            return None;
        }
        Some(Installation {
            bundle,
            image,
            signature: bytes.get(..len)?.to_vec(),
        })
    }
}

pub(super) struct Plan {
    location: Location,
    installation: Installation,
    cancelled: Arc<AtomicBool>,
}

impl RestartTarget for Application {
    type Plan = Plan;
    fn prepare(&self) -> Option<Plan> {
        let location = Location::new(self.candidate.product)?;
        let installation = location.snapshot(self.candidate.identity.pid as i32)?;
        self.current()?;
        Some(Plan {
            location,
            installation,
            cancelled: self.cancelled.clone(),
        })
    }
}

impl Plan {
    fn verify(&self, pid: i32) -> Option<explorer_application::process_safety::Target> {
        let loc = &self.location;
        // SAFETY: fixed live strings and a fresh PID from the workspace callback.
        let _handle = Handle(NonNull::new(unsafe {
            explorer_quit_observe(
                pid,
                loc.image.as_ptr(),
                loc.identifier.as_ptr(),
                loc.team.as_ptr(),
            )
        })?);
        if loc.snapshot(pid)? != self.installation {
            return None;
        }
        let current = read(pid, true)?;
        if current.path.as_deref()? != Path::new(loc.product.image) {
            return None;
        }
        let target = protection::classify(pid as u32, &current, false);
        (target.monitor_only_reason() == MonitorOnlyReason::ProtectionUnknown)
            .then(|| target.with_verified_user_app())
    }
}

impl ReopenPlan for Plan {
    fn matches_installation(&self, running: Option<Identity>) -> bool {
        !self.cancelled.load(Ordering::Acquire)
            && self
                .location
                .snapshot(running.map_or(0, |id| id.pid as i32))
                .as_ref()
                == Some(&self.installation)
            && !self.cancelled.load(Ordering::Acquire)
    }

    fn open_once(self, deadline: Instant) -> Launch {
        if self.cancelled.load(Ordering::Acquire) || Instant::now() >= deadline {
            return Launch::Blocked;
        }
        let Ok(start) = SystemTime::now().duration_since(UNIX_EPOCH) else {
            return Launch::Blocked;
        };
        let guard = DispatchGuard {
            deadline,
            cancelled: self.cancelled.clone(),
        };
        // SAFETY: fixed product strings and the synchronous guard outlive the call.
        match unsafe {
            explorer_restart_open(
                self.location.bundle.as_ptr(),
                self.location.identifier.as_ptr(),
                still_authorized,
                std::ptr::from_ref(&guard).cast(),
            )
        } {
            -2 => Launch::Blocked,
            -1 => Launch::Failed,
            pid if pid > 1 => self
                .verify(pid)
                .filter(|t| {
                    t.identity
                        .started
                        .is_some_and(|time| u128::from(time) >= start.as_micros())
                })
                .map_or(Launch::Unknown, Launch::Observed),
            _ => Launch::Unknown,
        }
    }
}

pub fn request_restart(
    key: QuitKey,
    cancelled: Arc<AtomicBool>,
    on_main: impl FnOnce(Box<dyn FnOnce() -> bool + Send>) -> bool,
) -> Outcome {
    FORCE_REVIEW.clear();
    let Some(candidate) = resolve(&key) else {
        return Outcome::Changed;
    };
    let identity = candidate.identity;
    let description = CString::new(format!(concat!(
        "{} (PID {}) · {}\nVerified signed application owned by your account.\n\n",
        "Save your work first. Unsaved work and pending writes are unknown. All windows may close. ",
        "The app may not restore your documents.\n\n",
        "File Explorer will request a normal quit and wait up to 5 seconds. ",
        "It will reopen the same installation once only after verified exit. ",
        "Approval expires after 15 seconds. If checks fail, the app may stay closed. No force quit."
    ), candidate.product.name, identity.pid, candidate.product.identifier)).expect("fixed prompt");
    let app = Application {
        candidate,
        cancelled: cancelled.clone(),
        handle: None,
    };
    restart::request(app, identity, || {
        let issued = Instant::now();
        on_main(Box::new(move || {
            if cancelled.load(Ordering::Acquire) || issued.elapsed() >= Duration::from_secs(15) {
                return false;
            }
            // SAFETY: backend-provided text outlives the synchronous main-thread modal.
            unsafe { explorer_confirm_restart(description.as_ptr()) }
        }))
    })
}
