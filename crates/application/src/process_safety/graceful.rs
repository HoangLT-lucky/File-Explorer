//! A lookup key invites native review only. Neither approval nor a PID comes from IPC.
use super::force::{Activity, Opportunity};
use super::{Action, Denial, Identity, Observation, UnsavedWork, review};
use crate::AppError;
use std::time::{Duration, Instant};

#[derive(Clone, PartialEq, Eq)]
pub struct QuitKey(String);
impl std::fmt::Debug for QuitKey {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("QuitKey(redacted)")
    }
}
impl QuitKey {
    pub fn parse(value: String) -> Result<Self, AppError> {
        if value.len() != 48 || !value.bytes().all(|c| c.is_ascii_hexdigit()) {
            return Err(AppError::InvalidRequest);
        }
        Ok(Self(value))
    }
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ResultState {
    Blocked,
    Cancelled,
    Expired,
    Changed,
    Refused,
    Exited,
    StillRunning,
    Unverified,
    Unsupported,
}
impl From<Denial> for ResultState {
    fn from(value: Denial) -> Self {
        match value {
            Denial::Expired => Self::Expired,
            Denial::TargetChanged | Denial::WorkChanged => Self::Changed,
            _ => Self::Blocked,
        }
    }
}

/// The fresh handle includes a pre-armed exit observer. There is deliberately
/// no PID-based dispatch, retry, signal fallback or force capability here.
pub trait GracefulTarget {
    fn observe(&mut self) -> Option<Observation>;
    fn activity(&self) -> Option<Activity> {
        None
    }
    /// Recheck this original consent deadline immediately before native dispatch.
    fn request_once(&mut self, deadline: Instant) -> bool;
    fn wait_for_exit(self, limit: Duration) -> Exit;
}
pub enum Exit {
    Verified,
    Running,
    Observed(Activity),
    Unknown,
}

pub fn request(
    target: impl GracefulTarget,
    expected: Identity,
    confirm: impl FnOnce() -> bool,
) -> ResultState {
    request_with_evidence(target, expected, confirm, |_| {})
}

pub fn request_with_evidence(
    mut target: impl GracefulTarget,
    expected: Identity,
    confirm: impl FnOnce() -> bool,
    offer: impl FnOnce(Opportunity),
) -> ResultState {
    use ResultState::*;
    let Some(observed) = target.observe() else {
        return Blocked;
    };
    if observed.target.identity != expected {
        return Changed;
    }
    let review = match review(observed, Action::Quit, None) {
        Ok(review) => review,
        Err(reason) => return reason.into(),
    };
    // The native prompt specifically discloses unknown unsaved work.
    if review.disclosure() != UnsavedWork::Unknown {
        return Blocked;
    }
    if !confirm() {
        return if review.check_time().is_err() {
            Expired
        } else {
            Cancelled
        };
    }
    let deadline = review.deadline();
    let mut before = None;
    let authorized = review
        .confirm(Action::Quit, UnsavedWork::Unknown)
        .and_then(|auth| {
            auth.revalidate(Action::Quit, |_| {
                let observation = target.observe()?;
                before = target.activity();
                Some(observation)
            })
        });
    if let Err(reason) = authorized {
        return reason.into();
    }
    if !target.request_once(deadline) {
        return if Instant::now() >= deadline {
            Expired
        } else {
            Refused
        };
    }
    let baseline = before.and_then(|initial| initial.after_dispatch(target.activity()?));
    match target.wait_for_exit(Duration::from_secs(5)) {
        Exit::Verified => Exited,
        Exit::Running => StillRunning,
        Exit::Observed(after) => {
            if let Some(opportunity) = Opportunity::after_wait(expected, baseline, Some(after)) {
                offer(opportunity);
            }
            StillRunning
        }
        Exit::Unknown => Unverified,
    }
}
