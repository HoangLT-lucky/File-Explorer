use super::*;
use Action::{ForceQuit, Quit, Restart};
use MonitorOnlyReason as Reason;

fn fixture() -> Observation {
    Observation {
        target: Target {
            identity: Identity {
                pid: 42,
                started: Some(123),
                owner: Owner::Current(501),
                image_id: Some([1; 16]),
            },
            protection: Protection::VerifiedUserApp,
        },
        unsaved: UnsavedWork::Unknown,
        writes: Writes::VerifiedIdle,
    }
}

fn prior_attempt(sample: Observation, action: Action) -> Option<UnresponsiveAfterQuit> {
    (action == ForceQuit).then_some(UnresponsiveAfterQuit(sample.target.identity))
}

fn confirm(action: Action) -> Authorization {
    let sample = fixture();
    review(sample, action, prior_attempt(sample, action))
        .unwrap()
        .confirm(action, UnsavedWork::Unknown)
        .unwrap()
}

fn assert_restricted(sample: Observation, reason: Reason) {
    assert_eq!(sample.target.monitor_only_reason(), reason);
    for action in [Quit, Restart, ForceQuit] {
        assert_eq!(
            review(sample, action, prior_attempt(sample, action)).err(),
            Some(Denial::MonitorOnly(reason))
        );
    }
}

#[test]
fn protected_and_unclassified_targets_are_monitor_only() {
    assert_eq!(
        fixture().target.monitor_only_reason(),
        Reason::ControlsDisabled
    );
    for (protection, reason) in [
        (Protection::System, Reason::System),
        (Protection::Critical, Reason::Critical),
        (Protection::SecurityService, Reason::SecurityService),
        (Protection::FileExplorer, Reason::FileExplorer),
        (Protection::Unknown, Reason::ProtectionUnknown),
    ] {
        let mut sample = fixture();
        sample.target.protection = protection;
        assert_restricted(sample, reason);
        for action in [Quit, Restart, ForceQuit] {
            assert_eq!(
                confirm(action).revalidate(action, |_| Some(sample)),
                Err(Denial::MonitorOnly(reason))
            );
        }
    }
}

#[test]
fn foreign_privileged_or_unverified_identity_blocks_both_actions() {
    for (owner, reason) in [
        (Owner::Current(0), Reason::System),
        (Owner::Privileged, Reason::System),
        (Owner::Other, Reason::OtherUser),
        (Owner::Unknown, Reason::OwnerUnknown),
    ] {
        let mut sample = fixture();
        sample.target.identity.owner = owner;
        assert_restricted(sample, reason);
    }
    for pid in [0, 1] {
        let mut sample = fixture();
        sample.target.identity.pid = pid;
        assert_restricted(sample, Reason::Critical);
    }
    for started in [None, Some(0)] {
        let mut sample = fixture();
        sample.target.identity.started = started;
        assert_restricted(sample, Reason::IdentityUnknown);
    }
    for image_id in [None, Some([0; 16])] {
        let mut sample = fixture();
        sample.target.identity.image_id = image_id;
        assert_restricted(sample, Reason::IdentityUnknown);
    }
}

#[test]
fn force_requires_same_instance_graceful_attempt_and_separate_confirmation() {
    let sample = fixture();
    assert_eq!(
        review(sample, ForceQuit, None).err(),
        Some(Denial::GracefulFirst)
    );
    let quit = review(sample, Quit, None).unwrap();
    assert_eq!(
        quit.confirm(ForceQuit, sample.unsaved).err(),
        Some(Denial::ConfirmationMismatch)
    );
    assert_eq!(
        confirm(Quit).revalidate(ForceQuit, |_| panic!("wrong action")),
        Err(Denial::ConfirmationMismatch)
    );
    assert_eq!(
        confirm(ForceQuit).revalidate(Quit, |_| panic!("wrong action")),
        Err(Denial::ConfirmationMismatch)
    );
    for action in [Quit, Restart, ForceQuit] {
        assert_eq!(
            confirm(action).revalidate(action, |pid| {
                assert_eq!(pid, sample.target.identity.pid);
                Some(sample)
            }),
            Ok(())
        );
    }
}

#[test]
fn disappearance_pid_reuse_and_credential_or_image_changes_invalidate_review() {
    let sample = fixture();
    let id = sample.target.identity;
    for identity in [
        Identity { pid: 43, ..id },
        Identity {
            started: Some(124),
            ..id
        },
        Identity {
            started: None,
            ..id
        },
        Identity {
            owner: Owner::Current(502),
            ..id
        },
        Identity {
            owner: Owner::Other,
            ..id
        },
        Identity {
            owner: Owner::Unknown,
            ..id
        },
        Identity {
            image_id: None,
            ..id
        },
        Identity {
            image_id: Some([2; 16]),
            ..id
        },
    ] {
        assert_eq!(
            review(sample, ForceQuit, Some(UnresponsiveAfterQuit(identity))).err(),
            Some(Denial::GracefulFirst)
        );
        let mut changed = sample;
        changed.target.identity = identity;
        for action in [Quit, Restart, ForceQuit] {
            assert_eq!(
                confirm(action).revalidate(action, |_| Some(changed)),
                Err(Denial::TargetChanged)
            );
        }
    }
    for action in [Quit, Restart, ForceQuit] {
        assert_eq!(
            confirm(action).revalidate(action, |_| None),
            Err(Denial::TargetChanged)
        );
    }
}

#[test]
fn unknown_and_active_writes_block_force_even_after_confirmation() {
    for (writes, denial) in [
        (Writes::Unknown, Denial::WritesUnverified),
        (Writes::Active, Denial::WritesInProgress),
        (Writes::Critical, Denial::WritesInProgress),
    ] {
        let sample = Observation {
            writes,
            ..fixture()
        };
        assert!(review(sample, Quit, None).is_ok());
        assert_eq!(
            review(sample, ForceQuit, prior_attempt(sample, ForceQuit))
                .err()
                .as_ref(),
            Some(&denial)
        );
        assert_eq!(
            confirm(ForceQuit).revalidate(ForceQuit, |_| Some(sample)),
            Err(denial)
        );
    }
}

#[test]
fn unsaved_work_requires_matching_disclosure_and_fresh_evidence() {
    for action in [Quit, Restart, ForceQuit] {
        for unsaved in [
            UnsavedWork::Unknown,
            UnsavedWork::Present,
            UnsavedWork::NoneDetected,
        ] {
            let sample = Observation {
                unsaved,
                ..fixture()
            };
            let pending = review(sample, action, prior_attempt(sample, action)).unwrap();
            assert_eq!(pending.disclosure(), unsaved);
            let changed = if unsaved == UnsavedWork::Unknown {
                UnsavedWork::Present
            } else {
                UnsavedWork::Unknown
            };
            assert_eq!(
                pending.confirm(action, changed).err(),
                Some(Denial::ConfirmationMismatch)
            );
            let auth = review(sample, action, prior_attempt(sample, action))
                .unwrap()
                .confirm(action, unsaved)
                .unwrap();
            assert_eq!(
                auth.revalidate(action, |_| Some(Observation {
                    unsaved: changed,
                    ..sample
                })),
                Err(Denial::WorkChanged)
            );
        }
    }
}

#[test]
fn expired_reviews_and_authorizations_cannot_be_used() {
    for action in [Quit, Restart, ForceQuit] {
        let sample = fixture();
        let mut pending = review(sample, action, prior_attempt(sample, action)).unwrap();
        pending.issued -= REVIEW_LIFETIME;
        assert_eq!(
            pending.confirm(action, sample.unsaved).err(),
            Some(Denial::Expired)
        );
        let mut auth = confirm(action);
        auth.0.issued -= REVIEW_LIFETIME;
        assert_eq!(
            auth.revalidate(action, |_| panic!("expired")),
            Err(Denial::Expired)
        );
    }
}

struct MockApp<'a> {
    readings: std::vec::IntoIter<Observation>,
    sent: &'a std::cell::Cell<u8>,
    accepted: bool,
    exit: graceful::Exit,
}
impl graceful::GracefulTarget for MockApp<'_> {
    fn observe(&mut self) -> Option<Observation> {
        self.readings.next()
    }
    fn request_once(&mut self, deadline: Instant) -> bool {
        assert!(Instant::now() < deadline);
        self.sent.set(self.sent.get() + 1);
        self.accepted
    }
    fn wait_for_exit(self, limit: Duration) -> graceful::Exit {
        assert!(self.accepted);
        assert_eq!(limit, Duration::from_secs(5));
        self.exit
    }
}

#[test]
fn graceful_requires_native_consent_and_a_fresh_same_instance() {
    use graceful::{Exit, ResultState::*, request};
    let id = fixture().target.identity;
    let sent = std::cell::Cell::new(0);
    let app = |rows: Vec<_>| MockApp {
        readings: rows.into_iter(),
        sent: &sent,
        accepted: true,
        exit: Exit::Verified,
    };
    let mut protected = fixture();
    protected.target.protection = Protection::SecurityService;
    assert_eq!(request(app(vec![protected]), id, || panic!()), Blocked);
    assert_eq!(request(app(vec![fixture()]), id, || false), Cancelled);
    assert_eq!(request(app(vec![fixture()]), id, || true), Changed);
    assert_eq!(
        request(app(vec![fixture(), protected]), id, || true),
        Blocked
    );
    for replacement in [
        Identity { pid: 51, ..id },
        Identity {
            started: Some(999),
            ..id
        },
        Identity {
            owner: Owner::Other,
            ..id
        },
        Identity {
            image_id: Some([2; 16]),
            ..id
        },
    ] {
        let mut row = fixture();
        row.target.identity = replacement;
        assert_eq!(request(app(vec![row]), id, || panic!()), Changed);
        assert_eq!(request(app(vec![fixture(), row]), id, || true), Changed);
    }
    assert_eq!(sent.get(), 0);
}

#[test]
fn graceful_verifies_exit_without_retry_or_escalation() {
    use graceful::{Exit, ResultState::*, request};
    for (accepted, exit, expected) in [
        (false, Exit::Unknown, Refused),
        (true, Exit::Verified, Exited),
        (true, Exit::Unknown, Unverified),
        (true, Exit::Running, StillRunning),
    ] {
        let sent = std::cell::Cell::new(0);
        let mut observation = fixture();
        observation.writes = Writes::Critical;
        let app = MockApp {
            readings: vec![observation, observation].into_iter(),
            sent: &sent,
            accepted,
            exit,
        };
        assert_eq!(request(app, observation.target.identity, || true), expected);
        assert_eq!(sent.get(), 1);
    }
}

#[test]
fn protected_signals_override_verified_gui_identity() {
    use ImageRole as Image;
    use KernelState as Kernel;
    let identity = fixture().target.identity;
    for (host, kernel, image, reason) in [
        (
            42,
            Kernel::Ordinary,
            Image::Unclassified,
            Reason::FileExplorer,
        ),
        (99, Kernel::System, Image::Unclassified, Reason::System),
        (99, Kernel::Privileged, Image::Unclassified, Reason::System),
        (99, Kernel::Ordinary, Image::System, Reason::System),
        (99, Kernel::System, Image::Critical, Reason::Critical),
        (
            99,
            Kernel::Privileged,
            Image::SecurityService,
            Reason::SecurityService,
        ),
        (
            99,
            Kernel::Unstable,
            Image::Unclassified,
            Reason::IdentityUnknown,
        ),
        (
            99,
            Kernel::Ordinary,
            Image::Unavailable,
            Reason::IdentityUnknown,
        ),
    ] {
        let target = Target::classify(identity, host, kernel, image);
        assert_eq!(target.monitor_only_reason(), reason);
        let sample = Observation {
            target: target.with_verified_user_app(),
            ..fixture()
        };
        assert_restricted(sample, reason);
        for action in [Quit, Restart, ForceQuit] {
            assert_eq!(
                confirm(action).revalidate(action, |_| Some(sample)),
                Err(Denial::MonitorOnly(reason))
            );
        }
    }
    let ordinary = Target::classify(identity, 99, Kernel::Ordinary, Image::Unclassified);
    assert_eq!(ordinary.monitor_only_reason(), Reason::ProtectionUnknown);
    assert_eq!(ordinary.with_verified_user_app().restriction(), None);
}

mod restart_cases;
