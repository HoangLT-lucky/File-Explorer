//! Policy only. Inputs are trusted backend observations, never renderer samples.
//! Nothing here opens a process handle, sends a signal or schedules an escalation.
pub mod force;
pub mod graceful;
pub mod restart;
use std::time::{Duration, Instant};

const REVIEW_LIFETIME: Duration = Duration::from_secs(15);

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Owner {
    Current(u64),
    Other,
    Privileged,
    Unknown,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub struct Identity {
    pub pid: u32,
    pub started: Option<u64>,
    pub owner: Owner,
    pub image_id: Option<[u8; 16]>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ImageRole {
    System,
    Critical,
    SecurityService,
    Unavailable,
    Unclassified,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum KernelState {
    System,
    Privileged,
    Unstable,
    Ordinary,
}

#[derive(Clone, Copy)]
enum Protection {
    Unstable,
    System,
    Critical,
    SecurityService,
    FileExplorer,
    Unknown,
    /// Requires positive native verification. A name, path or ownership alone cannot qualify.
    VerifiedUserApp,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MonitorOnlyReason {
    System,
    Critical,
    SecurityService,
    FileExplorer,
    OtherUser,
    OwnerUnknown,
    IdentityUnknown,
    ProtectionUnknown,
    ControlsDisabled,
}

impl MonitorOnlyReason {
    pub fn allows_file_lookup(self) -> bool {
        matches!(
            self,
            Self::ProtectionUnknown | Self::FileExplorer | Self::ControlsDisabled
        )
    }
}

#[derive(Clone, Copy)]
pub struct Target {
    pub identity: Identity,
    protection: Protection,
}

impl Target {
    /// Neither a familiar executable nor ordinary credentials establish trust.
    pub fn classify(
        identity: Identity,
        host_pid: u32,
        kernel: KernelState,
        image: ImageRole,
    ) -> Self {
        let protection = match (kernel, image) {
            (_, ImageRole::Critical) => Protection::Critical,
            (_, ImageRole::SecurityService) => Protection::SecurityService,
            (KernelState::System | KernelState::Privileged, _) | (_, ImageRole::System) => {
                Protection::System
            }
            (KernelState::Unstable, _) | (_, ImageRole::Unavailable) => Protection::Unstable,
            _ if identity.pid == host_pid => Protection::FileExplorer,
            _ => Protection::Unknown,
        };
        Self {
            identity,
            protection,
        }
    }

    /// Only after native GUI and code verification. No positive signal clears a denial.
    pub fn with_verified_user_app(mut self) -> Self {
        if self.restriction() == Some(MonitorOnlyReason::ProtectionUnknown) {
            self.protection = Protection::VerifiedUserApp;
        }
        self
    }

    fn restriction(self) -> Option<MonitorOnlyReason> {
        use MonitorOnlyReason as Reason;
        let id = self.identity;
        if id.pid <= 1 {
            return Some(Reason::Critical);
        }
        match self.protection {
            Protection::Unstable => return Some(Reason::IdentityUnknown),
            Protection::System => return Some(Reason::System),
            Protection::Critical => return Some(Reason::Critical),
            Protection::SecurityService => return Some(Reason::SecurityService),
            Protection::FileExplorer => return Some(Reason::FileExplorer),
            Protection::Unknown | Protection::VerifiedUserApp => {}
        }
        match id.owner {
            Owner::Privileged | Owner::Current(0) => return Some(Reason::System),
            Owner::Other => return Some(Reason::OtherUser),
            Owner::Unknown => return Some(Reason::OwnerUnknown),
            Owner::Current(_) => {}
        }
        if id.started.unwrap_or_default() == 0 || id.image_id.unwrap_or_default() == [0; 16] {
            return Some(Reason::IdentityUnknown);
        }
        matches!(self.protection, Protection::Unknown).then_some(Reason::ProtectionUnknown)
    }

    /// Inventory observations alone never grant permission to quit.
    pub fn monitor_only_reason(self) -> MonitorOnlyReason {
        self.restriction()
            .unwrap_or(MonitorOnlyReason::ControlsDisabled)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum UnsavedWork {
    Unknown,
    Present,
    NoneDetected,
}

#[derive(Clone, Copy)]
pub enum Writes {
    Unknown,
    Active,
    Critical,
    VerifiedIdle,
}

#[derive(Clone, Copy)]
pub struct Observation {
    pub target: Target,
    pub unsaved: UnsavedWork,
    pub writes: Writes,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Action {
    Quit,
    Restart,
    ForceQuit,
}

#[derive(Debug, PartialEq, Eq)]
pub enum Denial {
    MonitorOnly(MonitorOnlyReason),
    GracefulFirst,
    WritesUnverified,
    WritesInProgress,
    ConfirmationMismatch,
    Expired,
    TargetChanged,
    WorkChanged,
}

impl Observation {
    fn check(self, action: Action) -> Result<(), Denial> {
        if let Some(reason) = self.target.restriction() {
            return Err(Denial::MonitorOnly(reason));
        }
        if action == Action::ForceQuit {
            match self.writes {
                Writes::Unknown => return Err(Denial::WritesUnverified),
                Writes::Active | Writes::Critical => return Err(Denial::WritesInProgress),
                Writes::VerifiedIdle => {}
            }
        }
        Ok(())
    }
}

/// Created only inside this module after a failed normal request with
/// matching activity evidence. An inventory identity alone never suffices.
pub struct UnresponsiveAfterQuit(Identity);

/// One target per review. No review automatically advances to another action.
pub fn review(
    observed: Observation,
    action: Action,
    attempt: Option<UnresponsiveAfterQuit>,
) -> Result<Review, Denial> {
    observed.check(action)?;
    let identity = observed.target.identity;
    if action == Action::ForceQuit && attempt.map(|failed| failed.0) != Some(identity) {
        return Err(Denial::GracefulFirst);
    }
    Ok(Review {
        identity,
        action,
        unsaved: observed.unsaved,
        issued: Instant::now(),
    })
}

#[must_use]
pub struct Review {
    identity: Identity,
    action: Action,
    unsaved: UnsavedWork,
    issued: Instant,
}

impl Review {
    pub fn disclosure(&self) -> UnsavedWork {
        self.unsaved
    }

    fn deadline(&self) -> Instant {
        self.issued + REVIEW_LIFETIME
    }

    fn check_time(&self) -> Result<(), Denial> {
        if Instant::now() >= self.deadline() {
            return Err(Denial::Expired);
        }
        Ok(())
    }

    /// Only explicit confirmation of this action and disclosure can advance.
    /// Cancelling drops the review. Confirmation never extends the deadline.
    pub fn confirm(
        self,
        action: Action,
        acknowledged: UnsavedWork,
    ) -> Result<Authorization, Denial> {
        self.check_time()?;
        if action != self.action || acknowledged != self.unsaved {
            return Err(Denial::ConfirmationMismatch);
        }
        Ok(Authorization(self))
    }
}

/// Backend-only, non-cloneable, non-serializable. Even a failed check consumes it.
///
/// ```compile_fail,E0382
/// use explorer_application::process_safety::{Action, Authorization};
/// fn replay(auth: Authorization) {
///     let _ = auth.revalidate(Action::Quit, |_| None);
///     let _ = auth.revalidate(Action::Quit, |_| None);
/// }
/// ```
#[must_use]
pub struct Authorization(Review);

impl Authorization {
    /// Re-read the target at the point of use and check expiry again after the read.
    /// Success is a policy result only. It cannot close a native check/use race.
    pub fn revalidate(
        self,
        action: Action,
        observe: impl FnOnce(u32) -> Option<Observation>,
    ) -> Result<(), Denial> {
        let review = self.0;
        review.check_time()?;
        if action != review.action {
            return Err(Denial::ConfirmationMismatch);
        }
        let fresh = observe(review.identity.pid).ok_or(Denial::TargetChanged)?;
        review.check_time()?;
        if fresh.target.identity != review.identity {
            return Err(Denial::TargetChanged);
        }
        fresh.check(action)?;
        if fresh.unsaved != review.unsaved {
            return Err(Denial::WorkChanged);
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests;
