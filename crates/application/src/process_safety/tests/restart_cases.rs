use super::*;
use crate::process_safety::{
    graceful::{Exit, GracefulTarget},
    restart::{Launch, Outcome::*, ReopenPlan, RestartTarget, request},
};
use std::cell::Cell;

struct App<'a> {
    original: MockApp<'a>,
    plan: Option<Plan<'a>>,
}

#[derive(Clone, Copy)]
struct Plan<'a> {
    launches: &'a Cell<u8>,
    before: bool,
    after: bool,
    fresh: Option<Target>,
}
impl GracefulTarget for App<'_> {
    fn observe(&mut self) -> Option<Observation> {
        self.original.observe()
    }
    fn request_once(&mut self, deadline: Instant) -> bool {
        self.original.request_once(deadline)
    }
    fn wait_for_exit(self, limit: Duration) -> Exit {
        self.original.wait_for_exit(limit)
    }
}
impl<'a> RestartTarget for App<'a> {
    type Plan = Plan<'a>;
    fn prepare(&self) -> Option<Plan<'a>> {
        self.plan
    }
}
impl ReopenPlan for Plan<'_> {
    fn matches_installation(&self, running: Option<Identity>) -> bool {
        if let Some(id) = running {
            assert!(id == fixture().target.identity);
            self.before
        } else {
            self.after
        }
    }
    fn open_once(self, deadline: Instant) -> Launch {
        assert!(Instant::now() < deadline);
        self.launches.set(self.launches.get() + 1);
        self.fresh.map_or(Launch::Unknown, Launch::Observed)
    }
}

fn replacement() -> Target {
    let mut target = fixture().target;
    target.identity.pid += 1;
    target.identity.started = Some(456);
    target
}
fn app<'a>(sent: &'a Cell<u8>, launches: &'a Cell<u8>) -> App<'a> {
    App {
        original: MockApp {
            readings: vec![fixture(), fixture()].into_iter(),
            sent,
            accepted: true,
            exit: Exit::Verified,
        },
        plan: Some(Plan {
            launches,
            before: true,
            after: true,
            fresh: Some(replacement()),
        }),
    }
}

#[test]
fn restart_requires_separate_consent_and_unchanged_installation() {
    let sent = Cell::new(0);
    let launches = Cell::new(0);
    let make = || app(&sent, &launches);
    let id = fixture().target.identity;
    for other in [Quit, ForceQuit] {
        assert_eq!(
            confirm(other).revalidate(Restart, |_| panic!()),
            Err(Denial::ConfirmationMismatch)
        );
        assert_eq!(
            confirm(Restart).revalidate(other, |_| panic!()),
            Err(Denial::ConfirmationMismatch)
        );
    }
    let mut missing = make();
    missing.plan = None;
    assert_eq!(request(missing, id, || panic!()), Blocked);
    assert_eq!(request(make(), id, || false), Cancelled);
    let mut changed = make();
    changed.plan.as_mut().unwrap().before = false;
    assert_eq!(request(changed, id, || true), Changed);
    let mut protected = fixture();
    protected.target.protection = Protection::SecurityService;
    let mut lost = make();
    lost.original.readings = vec![fixture(), protected].into_iter();
    assert_eq!(request(lost, id, || true), Blocked);
    let mut reused = make();
    reused.original.readings = vec![
        fixture(),
        Observation {
            target: replacement(),
            ..fixture()
        },
    ]
    .into_iter();
    assert_eq!(request(reused, id, || true), Changed);
    assert_eq!((sent.get(), launches.get()), (0, 0));
}

#[test]
fn restart_never_reopens_after_refusal_uncertain_exit_or_replacement() {
    let id = fixture().target.identity;
    for (accepted, exit, after, outcome) in [
        (false, Exit::Verified, true, Refused),
        (true, Exit::Running, true, StillRunning),
        (true, Exit::Unknown, true, ExitUnverified),
        (true, Exit::Verified, false, ReopenBlocked),
    ] {
        let sent = Cell::new(0);
        let launches = Cell::new(0);
        let mut target = app(&sent, &launches);
        target.original.accepted = accepted;
        target.original.exit = exit;
        target.plan.as_mut().unwrap().after = after;
        assert_eq!(request(target, id, || true), outcome);
        assert_eq!((sent.get(), launches.get()), (1, 0));
    }
}

#[test]
fn restart_verifies_one_new_owned_instance_of_the_same_image() {
    let id = fixture().target.identity;
    let mut protected = replacement();
    protected.protection = Protection::System;
    let mut foreign = replacement();
    foreign.identity.owner = Owner::Other;
    let mut changed = replacement();
    changed.identity.image_id = Some([3; 16]);
    let mut earlier = replacement();
    earlier.identity.started = id.started;
    for (fresh, outcome) in [
        (Some(replacement()), Restarted),
        (None, LaunchUnverified),
        (Some(fixture().target), LaunchUnverified),
        (Some(earlier), LaunchUnverified),
        (Some(changed), LaunchUnverified),
        (Some(foreign), LaunchUnverified),
        (Some(protected), LaunchUnverified),
    ] {
        let sent = Cell::new(0);
        let launches = Cell::new(0);
        let mut target = app(&sent, &launches);
        target.plan.as_mut().unwrap().fresh = fresh;
        assert_eq!(request(target, id, || true), outcome);
        assert_eq!((sent.get(), launches.get()), (1, 1));
    }
}
