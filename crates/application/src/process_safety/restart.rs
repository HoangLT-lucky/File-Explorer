//! One explicit review, one normal quit and at most one verified reopen.
//! No force capability or renderer-supplied launch parameters.
use super::{
    Action, Denial, Identity, Target, UnsavedWork,
    graceful::{Exit, GracefulTarget},
    review,
};
use std::time::{Duration, Instant};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Outcome {
    Blocked,
    Cancelled,
    Changed,
    Expired,
    Refused,
    StillRunning,
    ExitUnverified,
    ReopenBlocked,
    ReopenFailed,
    LaunchUnverified,
    Restarted,
    Unsupported,
}

pub trait RestartTarget: GracefulTarget {
    type Plan: ReopenPlan;
    /// Bind the installed code to the observed running image before consent.
    fn prepare(&self) -> Option<Self::Plan>;
}

pub trait ReopenPlan {
    /// Before quit require the original instance. After exit require no running instance.
    fn matches_installation(&self, running: Option<Identity>) -> bool;
    fn open_once(self, deadline: Instant) -> Launch;
}

pub enum Launch {
    Blocked,
    Failed,
    Unknown,
    Observed(Target),
}

pub fn request(
    mut app: impl RestartTarget,
    expected: Identity,
    confirm: impl FnOnce() -> bool,
) -> Outcome {
    use Outcome::*;
    let Some(initial) = app.observe() else {
        return Blocked;
    };
    if initial.target.identity != expected {
        return Changed;
    }
    if initial.check(Action::Restart).is_err() || initial.unsaved != UnsavedWork::Unknown {
        return Blocked;
    }
    let Some(plan) = app.prepare() else {
        return Blocked;
    };
    let Ok(pending) = review(initial, Action::Restart, None) else {
        return Blocked;
    };
    let deadline = pending.deadline();
    if !confirm() {
        return if pending.check_time().is_err() {
            Expired
        } else {
            Cancelled
        };
    }
    let authorized = pending
        .confirm(Action::Restart, UnsavedWork::Unknown)
        .and_then(|auth| {
            auth.revalidate(Action::Restart, |_| {
                if !plan.matches_installation(Some(expected)) {
                    return None;
                }
                app.observe()
            })
        });
    if let Err(reason) = authorized {
        return match reason {
            Denial::Expired => Expired,
            Denial::TargetChanged | Denial::WorkChanged => Changed,
            _ => Blocked,
        };
    }
    if !app.request_once(deadline) {
        return if Instant::now() >= deadline {
            Expired
        } else {
            Refused
        };
    }
    match app.wait_for_exit(Duration::from_secs(5)) {
        Exit::Verified => {}
        Exit::Running | Exit::Observed(_) => return StillRunning,
        Exit::Unknown => return ExitUnverified,
    }
    if Instant::now() >= deadline || !plan.matches_installation(None) || Instant::now() >= deadline
    {
        return ReopenBlocked;
    }
    match plan.open_once(deadline) {
        Launch::Blocked => ReopenBlocked,
        Launch::Failed => ReopenFailed,
        Launch::Unknown => LaunchUnverified,
        Launch::Observed(fresh) => {
            let id = fresh.identity;
            if fresh.restriction().is_none()
                && id.owner == expected.owner
                && id.image_id == expected.image_id
                && id.pid != expected.pid
                && id.started > expected.started
            {
                Restarted
            } else {
                LaunchUnverified
            }
        }
    }
}
