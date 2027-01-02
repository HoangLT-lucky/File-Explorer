//! A renderer may ask for review. Only a verified, current GUI application
//! and an action-specific native prompt can reach either AppKit request.
#[path = "restart.rs"]
mod restart;
use super::{read, sampled_identity};
use crate::system_inventory::application_bundle_target;
use explorer_application::{
    process_safety::{
        Identity, MonitorOnlyReason, Observation, Owner, UnsavedWork, Writes,
        force::{self, Activity, ForceKey, ForceTarget, Outcome, ReviewSlot},
        graceful::{self, Exit, GracefulTarget, QuitKey, ResultState},
    },
    system_inventory::{ApplicationKey, ProcessSample},
};
pub use restart::request_restart;
use std::{
    ffi::{CString, c_char, c_void},
    path::Path,
    ptr::NonNull,
    sync::{
        Arc, LazyLock, Mutex,
        atomic::{AtomicBool, Ordering},
    },
    time::{Duration, Instant},
};

pub(super) struct Product {
    image: &'static str,
    identifier: &'static str,
    team: &'static str,
    name: &'static str,
}
const PRODUCTS: &[Product] = &[
    Product {
        image: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        identifier: "com.google.Chrome",
        team: "EQHXZ8M8AV",
        name: "Google Chrome",
    },
    Product {
        image: "/Applications/Firefox.app/Contents/MacOS/firefox",
        identifier: "org.mozilla.firefox",
        team: "43AQ936H96",
        name: "Firefox",
    },
    Product {
        image: "/Applications/Notion.app/Contents/MacOS/Notion",
        identifier: "notion.id",
        team: "LBQJ96FQ8D",
        name: "Notion",
    },
];

#[derive(Clone)]
struct Candidate {
    product: &'static Product,
    identity: Identity,
    bundle: String,
    key: QuitKey,
    sampled: Instant,
}
const TTL: Duration = Duration::from_secs(60);
static CANDIDATES: LazyLock<Mutex<Vec<Candidate>>> = LazyLock::new(Default::default);

fn random_hex<const N: usize>() -> String {
    use std::fmt::Write;
    let mut bytes = [0u8; N];
    // SAFETY: bytes is writable for its entire length.
    unsafe { libc::arc4random_buf(bytes.as_mut_ptr().cast(), bytes.len()) };
    let mut key = String::with_capacity(N * 2);
    for b in bytes {
        write!(key, "{b:02x}").expect("string write");
    }
    key
}
fn new_key() -> QuitKey {
    QuitKey::parse(random_hex::<24>()).expect("hex key")
}

pub(super) fn product(path: &Path) -> Option<&'static Product> {
    PRODUCTS.iter().find(|p| Path::new(p.image) == path)
}

pub(super) fn publish(rows: &mut [(ProcessSample, Identity, Option<&'static Product>)]) {
    let Ok(mut previous) = CANDIDATES.lock() else {
        return;
    };
    let mut next = Vec::new();
    for (row, id, product) in rows {
        // Deny before creating or retaining any native action key.
        if row.creative_profile().is_some()
            || row.monitor_only_reason != MonitorOnlyReason::ProtectionUnknown
            || !matches!(id.owner, Owner::Current(uid) if uid != 0)
            || id.pid <= 1
            || id.pid == std::process::id()
            || id.started.is_none()
            || id.image_id.is_none()
        {
            continue;
        }
        let (Some(product), Some(bundle)) = (*product, row.app_key.as_ref()) else {
            continue;
        };
        let key = previous
            .iter()
            .find(|old| {
                old.identity == *id
                    && old.product.image == product.image
                    && old.bundle == *bundle
                    && old.sampled.elapsed() < TTL
            })
            .map_or_else(new_key, |old| old.key.clone());
        row.quit_key = Some(key.clone());
        next.push(Candidate {
            product,
            identity: *id,
            bundle: bundle.clone(),
            key,
            sampled: Instant::now(),
        });
    }
    *previous = next;
}
fn resolve(key: &QuitKey) -> Option<Candidate> {
    CANDIDATES
        .lock()
        .ok()?
        .iter()
        .find(|c| c.key == *key && c.sampled.elapsed() < TTL)
        .cloned()
}

struct DispatchGuard {
    deadline: Instant,
    cancelled: Arc<AtomicBool>,
}

extern "C" fn still_authorized(context: *const c_void) -> bool {
    if context.is_null() {
        return false;
    }
    // SAFETY: invoked synchronously on the calling worker, before the native request.
    let guard = unsafe { &*context.cast::<DispatchGuard>() };
    !guard.cancelled.load(Ordering::Acquire) && Instant::now() < guard.deadline
}

unsafe extern "C" {
    fn explorer_quit_observe(
        pid: i32,
        path: *const c_char,
        identifier: *const c_char,
        team: *const c_char,
    ) -> *mut c_void;
    fn explorer_quit_release(handle: *mut c_void);
    fn explorer_quit_send(
        handle: *mut c_void,
        check: extern "C" fn(*const c_void) -> bool,
        context: *const c_void,
    ) -> bool;
    fn explorer_quit_wait(handle: *mut c_void, seconds: u32) -> i32;
    fn explorer_force_quit_send(
        handle: *mut c_void,
        check: extern "C" fn(*const c_void) -> bool,
        context: *const c_void,
    ) -> bool;
    fn explorer_confirm_force_quit(description: *const c_char) -> bool;
    fn explorer_confirm_quit(description: *const c_char) -> bool;
}
struct Handle(NonNull<c_void>);
impl Drop for Handle {
    fn drop(&mut self) {
        // SAFETY: exactly one release balances the retained observation.
        unsafe { explorer_quit_release(self.0.as_ptr()) }
    }
}

struct Application {
    candidate: Candidate,
    cancelled: Arc<AtomicBool>,
    handle: Option<Handle>,
}
impl Application {
    // Activity counters are optional for a normal quit. A fresh identity and
    // protection check are mandatory even if the activity read failed.
    fn current(&self) -> Option<super::Counters> {
        let c = &self.candidate;
        let row = read(c.identity.pid as i32, true)?;
        let target = super::protection::classify(c.identity.pid, &row, false);
        if target.identity != c.identity
            || target.monitor_only_reason() != MonitorOnlyReason::ProtectionUnknown
            || row.path.as_deref() != Some(Path::new(c.product.image))
            || resolve(&c.key)?.identity != c.identity
            || self.cancelled.load(Ordering::Acquire)
        {
            return None;
        }
        Some(row)
    }

    fn checked_handle(&self) -> Option<&Handle> {
        let handle = self.handle.as_ref()?;
        self.current()?;
        Some(handle)
    }
}

impl GracefulTarget for Application {
    fn observe(&mut self) -> Option<Observation> {
        self.handle = None;
        let c = &self.candidate;
        let pid = c.identity.pid;
        if self.cancelled.load(Ordering::Acquire) || resolve(&c.key)?.identity != c.identity {
            return None;
        }
        let bundle = application_bundle_target(&ApplicationKey::parse(c.bundle.clone()).ok()?)?;
        if Path::new(c.product.image).ancestors().nth(3)? != crate::to_path(&bundle).ok()? {
            return None;
        }
        let path = CString::new(c.product.image).ok()?;
        let identifier = CString::new(c.product.identifier).ok()?;
        let team = CString::new(c.product.team).ok()?;
        // SAFETY: these three NUL-terminated values come from the fixed product table.
        let handle = Handle(NonNull::new(unsafe {
            explorer_quit_observe(
                pid as i32,
                path.as_ptr(),
                identifier.as_ptr(),
                team.as_ptr(),
            )
        })?);
        // Read libproc last, after signature validation and exit registration.
        let current = read(pid as i32, true)?;
        let identity = sampled_identity(pid, &current);
        if current.path.as_deref() != Some(Path::new(c.product.image))
            || identity != c.identity
            || resolve(&c.key)?.identity != identity
        {
            return None;
        }
        self.handle = Some(handle);
        Some(Observation {
            target: super::protection::classify(pid, &current, false).with_verified_user_app(),
            unsaved: UnsavedWork::Unknown,
            writes: Writes::Unknown,
        })
    }

    fn activity(&self) -> Option<Activity> {
        let id = self.candidate.identity;
        let pid = id.pid as i32;
        let mut usage = std::mem::MaybeUninit::<libc::rusage_info_v4>::zeroed();
        // SAFETY: Darwin V4 writes the matching SDK structure on success.
        if unsafe { libc::proc_pid_rusage(pid, libc::RUSAGE_INFO_V4, usage.as_mut_ptr().cast()) }
            != 0
        {
            return None;
        }
        // SAFETY: proc_pid_rusage initialized this buffer.
        let usage = unsafe { usage.assume_init() };
        let task = super::task(pid)?;
        let current = self.current()?;
        if Some(usage.ri_uuid) != id.image_id
            || task.pbsd.pbi_pid != id.pid
            || super::identity(&task) != current.start
        {
            return None;
        }
        Some(Activity {
            logical_writes: usage.ri_logical_writes,
            disk_writes: usage.ri_diskio_byteswritten,
            start_ticks: usage.ri_proc_start_abstime,
            mach_calls: task.ptinfo.pti_syscalls_mach.try_into().ok()?,
            unix_calls: task.ptinfo.pti_syscalls_unix.try_into().ok()?,
            messages: task.ptinfo.pti_messages_received.try_into().ok()?,
        })
    }

    fn request_once(&mut self, deadline: Instant) -> bool {
        let Some(handle) = self.checked_handle() else {
            return false;
        };
        let guard = DispatchGuard {
            deadline,
            cancelled: self.cancelled.clone(),
        };
        // SAFETY: both the retained observer and guard outlive this synchronous call.
        unsafe {
            explorer_quit_send(
                handle.0.as_ptr(),
                still_authorized,
                std::ptr::from_ref(&guard).cast(),
            )
        }
    }
    fn wait_for_exit(self, limit: Duration) -> Exit {
        let Some(handle) = &self.handle else {
            return Exit::Unknown;
        };
        let id = self.candidate.identity;
        // SAFETY: the registered observer is retained through this bounded wait.
        match unsafe { explorer_quit_wait(handle.0.as_ptr(), limit.as_secs() as u32) } {
            1 => Exit::Verified,
            0 if read(id.pid as i32, false)
                .is_some_and(|row| sampled_identity(id.pid, &row) == id) =>
            {
                self.activity().map_or(Exit::Running, Exit::Observed)
            }
            _ => Exit::Unknown,
        }
    }
}

impl ForceTarget for Application {
    fn observe_for_force(&mut self, baseline: Activity) -> Option<Observation> {
        let mut fresh = self.observe()?;
        fresh.writes = self
            .activity()
            .map_or(Writes::Unknown, |now| now.writes_since(baseline));
        Some(fresh)
    }
    fn force_once(&mut self, deadline: Instant) -> bool {
        let Some(handle) = self.checked_handle() else {
            return false;
        };
        let guard = DispatchGuard {
            deadline,
            cancelled: self.cancelled.clone(),
        };
        // SAFETY: both the retained observer and guard outlive this synchronous call.
        unsafe {
            explorer_force_quit_send(
                handle.0.as_ptr(),
                still_authorized,
                std::ptr::from_ref(&guard).cast(),
            )
        }
    }
}

static FORCE_REVIEW: LazyLock<ReviewSlot> = LazyLock::new(ReviewSlot::default);

pub fn request_graceful_quit(
    window: String,
    key: QuitKey,
    cancelled: Arc<AtomicBool>,
    on_main: impl FnOnce(Box<dyn FnOnce() -> bool + Send>) -> bool,
) -> (ResultState, Option<String>) {
    FORCE_REVIEW.clear();
    let Some(candidate) = resolve(&key) else {
        return (ResultState::Changed, None);
    };
    let identity = candidate.identity;
    let description = CString::new(format!(
        concat!(
            "{} (PID {}) · {}\nVerified signed application owned by your account.\n\n",
            "Unsaved work and active writes are unknown. Save your work before continuing. ",
            "All windows of this application may close.\n\n",
            "Approval expires after 15 seconds. File Explorer will wait up to 5 seconds ",
            "and will never escalate automatically."
        ),
        candidate.product.name, identity.pid, candidate.product.identifier
    ))
    .expect("static label and numeric PID");
    let app = Application {
        candidate,
        cancelled: cancelled.clone(),
        handle: None,
    };
    let mut lookup = None;
    let result = graceful::request_with_evidence(
        app,
        identity,
        || {
            let issued = Instant::now();
            on_main(Box::new(move || {
                if cancelled.load(Ordering::Acquire) || issued.elapsed() >= Duration::from_secs(15)
                {
                    return false;
                }
                // SAFETY: this modal receives a live backend-only string and checks the main thread.
                unsafe { explorer_confirm_quit(description.as_ptr()) }
            }))
        },
        |opportunity| {
            let token = ForceKey::parse(random_hex::<32>()).expect("hex key");
            lookup = FORCE_REVIEW.offer(window, token, key, opportunity);
        },
    );
    (result, lookup)
}

pub fn review_force_quit(
    window: &str,
    key: QuitKey,
    token: ForceKey,
    cancelled: Arc<AtomicBool>,
    on_main: impl FnOnce(Box<dyn FnOnce() -> bool + Send>) -> bool,
) -> Outcome {
    let Some(opportunity) = FORCE_REVIEW.take(window, &token, &key) else {
        return Outcome::Expired;
    };
    let Some(candidate) = resolve(&key) else {
        return Outcome::Changed;
    };
    let description=CString::new(format!(concat!(
        "{} (PID {}) · {}\nVerified signed application owned by your account.\n\n",
        "The app did not exit after normal quit. Check for a save prompt before continuing. ",
        "No new writes or system calls were observed for this process. Pending writes and unsaved work are unknown.\n\n",
        "Force quitting can lose unsaved work or damage files. Approval expires after 15 seconds."
    ),candidate.product.name,candidate.identity.pid,candidate.product.identifier)).expect("static label and numeric PID");
    let app = Application {
        candidate,
        cancelled: cancelled.clone(),
        handle: None,
    };
    force::request(app, opportunity, || {
        let issued = Instant::now();
        on_main(Box::new(move || {
            if cancelled.load(Ordering::Acquire) || issued.elapsed() >= Duration::from_secs(15) {
                return false;
            }
            // SAFETY: a backend-generated string outlives the synchronous native dialog.
            unsafe { explorer_confirm_force_quit(description.as_ptr()) }
        }))
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn native_dispatch_rechecks_deadline_and_cancellation() {
        let cancelled = Arc::new(AtomicBool::new(false));
        let check = |deadline| {
            let guard = DispatchGuard {
                deadline,
                cancelled: cancelled.clone(),
            };
            still_authorized(std::ptr::from_ref(&guard).cast())
        };
        let now = Instant::now();
        let future = now + Duration::from_secs(15);
        assert!(!still_authorized(std::ptr::null()));
        assert!(!check(now));
        assert!(check(future));
        cancelled.store(true, Ordering::Release);
        assert!(!check(future));
    }

    #[test]
    fn only_explicit_main_images_can_begin_native_review() {
        for p in PRODUCTS {
            assert_eq!(
                product(Path::new(p.image)).unwrap().identifier,
                p.identifier
            );
        }
        for path in [
            "/System/Applications/Firefox.app/Contents/MacOS/firefox",
            "/Applications/Firefox.app/Contents/MacOS/helper",
            "/tmp/Google Chrome",
            "/Applications/Notion.app/Contents/Frameworks/Helper.app/Contents/MacOS/Notion",
        ] {
            assert!(product(Path::new(path)).is_none());
        }
        assert_eq!(
            request_graceful_quit("main".into(), new_key(), Arc::default(), |_| panic!(
                "unknown lookup reached confirmation"
            )),
            (ResultState::Changed, None)
        );
    }
}
