//! A failed normal request can open a short window for a separate review.
//! No renderer-supplied evidence, and no transition directly to dispatch.
use super::{
    Action, Identity, Observation, UnresponsiveAfterQuit, UnsavedWork, Writes,
    graceful::{Exit, GracefulTarget, QuitKey},
    review,
};
use crate::AppError;
use std::{
    sync::Mutex,
    time::{Duration, Instant},
};

/// Cumulative counters for one process instance. Incomplete reads are None.
#[derive(Clone, Copy, PartialEq, Eq)]
pub struct Activity {
    pub logical_writes: u64,
    pub disk_writes: u64,
    pub mach_calls: u32,
    pub unix_calls: u32,
    pub messages: u32,
    pub start_ticks: u64,
}
impl Activity {
    /// The quit event can increment incoming messages without the app
    /// executing any code. Preserve all other pre-dispatch counters.
    pub(super) fn after_dispatch(self, sent: Self) -> Option<Self> {
        let baseline = Self {
            messages: sent.messages,
            ..self
        };
        (sent.messages >= self.messages && baseline == sent).then_some(baseline)
    }

    pub fn writes_since(self, previous: Self) -> Writes {
        if !self.usable()
            || !previous.usable()
            || self.start_ticks != previous.start_ticks
            || self.logical_writes < previous.logical_writes
            || self.disk_writes < previous.disk_writes
        {
            return Writes::Unknown;
        }
        if self.logical_writes != previous.logical_writes
            || self.disk_writes != previous.disk_writes
        {
            return Writes::Active;
        }
        if self != previous {
            return Writes::Unknown;
        }
        Writes::VerifiedIdle
    }
    fn usable(self) -> bool {
        self.start_ticks > 0 && self.mach_calls > 0 && self.unix_calls > 0
    }
}
pub struct Opportunity {
    attempt: UnresponsiveAfterQuit,
    baseline: Activity,
    issued: Instant,
}
impl Opportunity {
    pub(super) fn after_wait(
        identity: Identity,
        before: Option<Activity>,
        after: Option<Activity>,
    ) -> Option<Self> {
        let baseline = before?;
        if !baseline.usable() || baseline != after? {
            return None;
        }
        Some(Self {
            attempt: UnresponsiveAfterQuit(identity),
            baseline,
            issued: Instant::now(),
        })
    }
}

#[derive(PartialEq, Eq)]
pub struct ForceKey(String);
impl ForceKey {
    pub fn parse(value: String) -> Result<Self, AppError> {
        if value.len() != 64 || !value.bytes().all(|b| b.is_ascii_hexdigit()) {
            return Err(AppError::InvalidRequest);
        }
        Ok(Self(value))
    }
    pub fn as_str(&self) -> &str {
        &self.0
    }
}
struct Entry {
    window: String,
    key: ForceKey,
    quit: QuitKey,
    opportunity: Opportunity,
}

#[derive(Default)]
pub struct ReviewSlot(Mutex<Option<Entry>>);
impl ReviewSlot {
    pub fn clear(&self) {
        if let Ok(mut slot) = self.0.lock() {
            *slot = None;
        }
    }
    pub fn offer(
        &self,
        window: String,
        key: ForceKey,
        quit: QuitKey,
        opportunity: Opportunity,
    ) -> Option<String> {
        let mut slot = self.0.lock().ok()?;
        let lookup = key.as_str().to_owned();
        *slot = Some(Entry {
            window,
            key,
            quit,
            opportunity,
        });
        Some(lookup)
    }
    /// Consume before prompting, even on denial, cancellation or transport failure.
    pub fn take(&self, window: &str, key: &ForceKey, quit: &QuitKey) -> Option<Opportunity> {
        let mut slot = self.0.lock().ok()?;
        let entry = slot.as_ref()?;
        if entry.window != window || entry.key != *key || entry.quit != *quit {
            return None;
        }
        let opportunity = slot.take()?.opportunity;
        (opportunity.issued.elapsed() < Duration::from_secs(30)).then_some(opportunity)
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum Outcome {
    Blocked,
    Cancelled,
    Expired,
    Changed,
    Activity,
    Refused,
    Exited,
    StillRunning,
    Unverified,
    Unsupported,
}
pub trait ForceTarget: GracefulTarget {
    fn observe_for_force(&mut self, baseline: Activity) -> Option<Observation>;
    /// The native dispatch must still check cancellation and this deadline.
    fn force_once(&mut self, deadline: Instant) -> bool;
}

fn observe(target: &mut impl ForceTarget, baseline: Activity) -> Result<Observation, Outcome> {
    let observation = target.observe_for_force(baseline).ok_or(Outcome::Changed)?;
    if !matches!(observation.writes, Writes::VerifiedIdle) {
        return Err(Outcome::Activity);
    }
    Ok(observation)
}

pub fn request(
    mut target: impl ForceTarget,
    opportunity: Opportunity,
    confirm: impl FnOnce() -> bool,
) -> Outcome {
    use super::Denial;
    if opportunity.issued.elapsed() >= Duration::from_secs(30) {
        return Outcome::Expired;
    }
    let baseline = opportunity.baseline;
    let initial = match observe(&mut target, baseline) {
        Ok(o) => o,
        Err(e) => return e,
    };
    let Ok(pending) = review(initial, Action::ForceQuit, Some(opportunity.attempt)) else {
        return Outcome::Blocked;
    };
    if pending.disclosure() != UnsavedWork::Unknown {
        return Outcome::Blocked;
    }
    if !confirm() {
        return if pending.check_time().is_err() {
            Outcome::Expired
        } else {
            Outcome::Cancelled
        };
    }
    let deadline = pending.deadline();
    let Ok(authorization) = pending.confirm(Action::ForceQuit, UnsavedWork::Unknown) else {
        return Outcome::Expired;
    };
    let mut failure = Outcome::Changed;
    let checked = authorization.revalidate(Action::ForceQuit, |_| {
        match observe(&mut target, baseline) {
            Ok(o) => Some(o),
            Err(e) => {
                failure = e;
                None
            }
        }
    });
    match checked {
        Ok(()) => {}
        Err(Denial::Expired) => return Outcome::Expired,
        Err(Denial::TargetChanged) => return failure,
        Err(_) => return Outcome::Blocked,
    }
    // A target can resume writing while the post-confirmation checks run.
    let latest = target.activity();
    if Instant::now() >= deadline {
        return Outcome::Expired;
    }
    if !latest.is_some_and(|now| matches!(now.writes_since(baseline), Writes::VerifiedIdle)) {
        return Outcome::Activity;
    }
    if !target.force_once(deadline) {
        return if Instant::now() >= deadline {
            Outcome::Expired
        } else {
            Outcome::Refused
        };
    }
    match target.wait_for_exit(Duration::from_secs(5)) {
        Exit::Verified => Outcome::Exited,
        Exit::Running | Exit::Observed(_) => Outcome::StillRunning,
        Exit::Unknown => Outcome::Unverified,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::process_safety::{Owner, Protection, Target, graceful};
    use std::cell::Cell;

    fn identity() -> Identity {
        Identity {
            pid: 42,
            started: Some(100),
            owner: Owner::Current(501),
            image_id: Some([4; 16]),
        }
    }
    fn observation() -> Observation {
        Observation {
            target: Target {
                identity: identity(),
                protection: Protection::VerifiedUserApp,
            },
            writes: Writes::VerifiedIdle,
            unsaved: UnsavedWork::Unknown,
        }
    }
    fn sample() -> Activity {
        Activity {
            logical_writes: 20,
            disk_writes: 14,
            mach_calls: 34,
            unix_calls: 44,
            messages: 1,
            start_ticks: 400,
        }
    }
    fn attempt() -> Opportunity {
        Opportunity::after_wait(identity(), Some(sample()), Some(sample())).unwrap()
    }
    struct Fixture<'a> {
        observations: std::vec::IntoIter<Observation>,
        latest: Option<Activity>,
        normal: &'a Cell<u8>,
        forced: &'a Cell<u8>,
        exit: Exit,
    }
    impl GracefulTarget for Fixture<'_> {
        fn observe(&mut self) -> Option<Observation> {
            self.observations.next()
        }
        fn activity(&self) -> Option<Activity> {
            self.latest
        }
        fn request_once(&mut self, deadline: Instant) -> bool {
            assert!(Instant::now() < deadline);
            self.normal.set(self.normal.get() + 1);
            true
        }
        fn wait_for_exit(self, limit: Duration) -> Exit {
            assert_eq!(limit, Duration::from_secs(5));
            self.exit
        }
    }
    impl ForceTarget for Fixture<'_> {
        fn observe_for_force(&mut self, baseline: Activity) -> Option<Observation> {
            assert!(baseline == sample());
            self.observe()
        }
        fn force_once(&mut self, deadline: Instant) -> bool {
            assert!(Instant::now() < deadline);
            self.forced.set(self.forced.get() + 1);
            true
        }
    }

    #[test]
    fn only_failed_quit_with_unchanged_complete_counters_offers_review() {
        let a = sample();
        let delivered = Activity {
            messages: a.messages + 1,
            ..a
        };
        assert!(a.after_dispatch(delivered) == Some(delivered));
        assert!(
            a.after_dispatch(Activity {
                logical_writes: 21,
                ..delivered
            })
            .is_none()
        );
        assert!(
            a.after_dispatch(Activity {
                unix_calls: 45,
                ..delivered
            })
            .is_none()
        );
        assert!(delivered.after_dispatch(a).is_none());
        let normal = Cell::new(0);
        let forced = Cell::new(0);
        let run = |exit| {
            let target = Fixture {
                observations: vec![observation(); 2].into_iter(),
                latest: Some(sample()),
                normal: &normal,
                forced: &forced,
                exit,
            };
            let mut offer = None;
            graceful::request_with_evidence(target, identity(), || true, |o| offer = Some(o));
            offer.is_some()
        };
        assert!(!run(Exit::Verified));
        assert!(!run(Exit::Unknown));
        assert!(!run(Exit::Running));
        assert!(!run(Exit::Observed(Activity {
            unix_calls: 45,
            ..a
        })));
        assert!(run(Exit::Observed(a)));
        assert_eq!(forced.get(), 0);
        assert!(Opportunity::after_wait(identity(), None, Some(a)).is_none());
        for changed in [
            Activity {
                disk_writes: 15,
                ..a
            },
            Activity {
                logical_writes: 21,
                ..a
            },
            Activity {
                logical_writes: 19,
                ..a
            },
            Activity {
                mach_calls: 35,
                ..a
            },
            Activity { messages: 2, ..a },
            Activity {
                start_ticks: 401,
                ..a
            },
            Activity { unix_calls: 0, ..a },
        ] {
            assert!(Opportunity::after_wait(identity(), Some(a), Some(changed)).is_none());
            assert!(!matches!(changed.writes_since(a), Writes::VerifiedIdle));
        }
        assert!(
            Opportunity::after_wait(
                identity(),
                Some(Activity { mach_calls: 0, ..a }),
                Some(Activity { mach_calls: 0, ..a })
            )
            .is_none()
        );
        assert!(matches!(a.writes_since(a), Writes::VerifiedIdle));
    }

    #[test]
    fn review_slot_binds_window_and_instance_and_consumes_once() {
        let slot = ReviewSlot::default();
        let key = || ForceKey::parse("ab".repeat(32)).unwrap();
        let quit = || QuitKey::parse("cd".repeat(24)).unwrap();
        let take = || slot.take("main", &key(), &quit());
        assert!(take().is_none());
        slot.offer("main".into(), key(), quit(), attempt());
        assert!(slot.take("workspace-2", &key(), &quit()).is_none());
        assert!(
            slot.take("main", &ForceKey::parse("cc".repeat(32)).unwrap(), &quit())
                .is_none()
        );
        assert!(
            slot.take("main", &key(), &QuitKey::parse("ca".repeat(24)).unwrap())
                .is_none()
        );
        assert!(take().is_some());
        assert!(take().is_none());
        let mut old = attempt();
        old.issued -= Duration::from_secs(30);
        slot.offer("main".into(), key(), quit(), old);
        assert!(take().is_none());
        slot.offer("main".into(), key(), quit(), attempt());
        slot.clear();
        assert!(take().is_none());
    }

    #[test]
    fn competing_reviews_have_one_winner_and_never_survive_recovery() {
        use std::sync::Barrier;
        let slot = ReviewSlot::default();
        let key = ForceKey::parse("ab".repeat(32)).unwrap();
        let quit = QuitKey::parse("cd".repeat(24)).unwrap();
        let offer = |token: &ForceKey| {
            slot.offer(
                "main".into(),
                ForceKey::parse(token.as_str().into()).unwrap(),
                quit.clone(),
                attempt(),
            )
            .unwrap();
        };
        offer(&key);
        let start = Barrier::new(8);
        std::thread::scope(|scope| {
            let workers: Vec<_> = (0..8)
                .map(|_| {
                    scope.spawn(|| {
                        start.wait();
                        slot.take("main", &key, &quit).is_some()
                    })
                })
                .collect();
            let winners = workers
                .into_iter()
                .map(|w| w.join().unwrap())
                .filter(|won| *won)
                .count();
            assert_eq!(winners, 1);
        });
        assert!(slot.take("main", &key, &quit).is_none());
        let replacement = ForceKey::parse("ee".repeat(32)).unwrap();
        offer(&replacement);
        assert!(slot.take("main", &key, &quit).is_none());
        drop(slot);
        let recovered = ReviewSlot::default();
        assert!(recovered.take("main", &replacement, &quit).is_none());
    }

    #[test]
    fn late_activity_or_missing_evidence_consumes_review_without_dispatch() {
        let normal = Cell::new(0);
        let forced = Cell::new(0);
        let slot = ReviewSlot::default();
        let quit = QuitKey::parse("bc".repeat(24)).unwrap();
        for (i, latest) in [
            None,
            Some(Activity {
                logical_writes: 21,
                ..sample()
            }),
            Some(Activity {
                disk_writes: 15,
                ..sample()
            }),
            Some(Activity {
                start_ticks: 401,
                ..sample()
            }),
            Some(Activity {
                messages: 2,
                ..sample()
            }),
        ]
        .into_iter()
        .enumerate()
        {
            let token = || ForceKey::parse(format!("{i:064x}")).unwrap();
            slot.offer("main".into(), token(), quit.clone(), attempt())
                .unwrap();
            let target = Fixture {
                observations: vec![observation(); 2].into_iter(),
                normal: &normal,
                forced: &forced,
                latest,
                exit: Exit::Verified,
            };
            let take = || slot.take("main", &token(), &quit);
            assert_eq!(request(target, take().unwrap(), || true), Outcome::Activity);
            assert!(take().is_none());
        }
        assert_eq!((normal.get(), forced.get()), (0, 0));
    }

    #[test]
    fn force_dispatch_requires_new_consent_and_fresh_idle_identity() {
        let normal = Cell::new(0);
        let forced = Cell::new(0);
        let app = |rows: Vec<_>, exit| Fixture {
            observations: rows.into_iter(),
            latest: Some(sample()),
            normal: &normal,
            forced: &forced,
            exit,
        };
        let valid = observation();
        assert_eq!(
            request(app(vec![valid], Exit::Verified), attempt(), || false),
            Outcome::Cancelled
        );
        assert_eq!(
            request(app(vec![valid], Exit::Verified), attempt(), || true),
            Outcome::Changed
        );
        let mut expired = attempt();
        expired.issued -= Duration::from_secs(30);
        assert_eq!(
            request(app(vec![valid], Exit::Verified), expired, || panic!()),
            Outcome::Expired
        );
        for writes in [Writes::Unknown, Writes::Active, Writes::Critical] {
            let changed = Observation { writes, ..valid };
            assert_eq!(
                request(app(vec![changed], Exit::Verified), attempt(), || panic!()),
                Outcome::Activity
            );
            assert_eq!(
                request(app(vec![valid, changed], Exit::Verified), attempt(), || {
                    true
                }),
                Outcome::Activity
            );
        }
        let mut replaced = valid;
        replaced.target.identity.started = Some(900);
        let mut protected = valid;
        protected.target.protection = Protection::SecurityService;
        for changed in [
            replaced,
            protected,
            Observation {
                unsaved: UnsavedWork::Present,
                ..valid
            },
        ] {
            assert_eq!(
                request(app(vec![changed], Exit::Verified), attempt(), || panic!()),
                Outcome::Blocked
            );
            assert!(matches!(
                request(app(vec![valid, changed], Exit::Verified), attempt(), || {
                    true
                }),
                Outcome::Blocked | Outcome::Changed
            ));
        }
        assert_eq!(forced.get(), 0);
        for (exit, expected) in [
            (Exit::Verified, Outcome::Exited),
            (Exit::Unknown, Outcome::Unverified),
            (Exit::Running, Outcome::StillRunning),
        ] {
            let count = forced.get();
            assert_eq!(
                request(app(vec![valid, valid], exit), attempt(), || true),
                expected
            );
            assert_eq!(forced.get(), count + 1);
        }
        assert_eq!(normal.get(), 0);
    }
}
