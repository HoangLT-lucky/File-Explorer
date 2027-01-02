//! Host-only volume admission and bounded session history.
use super::*;
use std::collections::BTreeSet;

#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub(super) enum Volume {
    Known(u64),
    Unknown,
}

impl JobContext {
    /// Call on a worker after identity lookup, before opening a stream or decoding.
    /// On contention, return Yield immediately. Future dispatches reserve the same
    /// volume with the other permits, so a blocked task never spins or parks a worker.
    pub fn try_volume(&self, volume: Option<u64>) -> Result<bool, JobError> {
        let volume = volume.map_or(Volume::Unknown, Volume::Known);
        let mut state = self.shared.state.lock().expect("jobs lock");
        self.checkpoint()?;
        let record = state.jobs.get_mut(&self.id).ok_or(JobError::Permanent)?;
        if !record.spec.resources.contains(&ResourceClass::DiskIo)
            || record.volume.is_some_and(|previous| previous != volume)
        {
            return Err(JobError::Permanent);
        }
        record.volume = Some(volume);
        Ok(*state.volumes.entry(volume).or_insert(self.id) == self.id)
    }
}

impl State {
    pub(super) fn remove_terminal(&mut self, id: JobId, capacity: usize) {
        debug_assert!(self.jobs[&id].snapshot.state.terminal() && self.jobs[&id].task.is_none());
        emit(self, id, capacity);
        self.events.back_mut().expect("removal event").removed = true;
        self.jobs.remove(&id);
    }

    /// Keep explicit acknowledgement as the default. Only disposable results
    /// may rotate out, and never while needed by existing or incoming work.
    pub(super) fn reclaim_history(
        &mut self,
        incoming: &JobSpec,
        capacity: usize,
    ) -> Result<(), AppError> {
        let protected: BTreeSet<_> = self
            .jobs
            .values()
            .filter(|r| !r.snapshot.state.terminal())
            .flat_map(|r| &r.spec.dependencies)
            .chain(&incoming.dependencies)
            .copied()
            .collect();
        let id = self
            .jobs
            .iter()
            .find_map(|(&id, r)| {
                (r.spec.discardable && r.snapshot.state.terminal() && !protected.contains(&id))
                    .then_some(id)
            })
            .ok_or(AppError::Busy)?;
        self.remove_terminal(id, capacity);
        Ok(())
    }
}
