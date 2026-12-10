//! Bounded FIFO admission with foreground reservation and starvation protection.
//! Legacy admission feasibility primitive. Production execution uses `crate::jobs`.
use crate::AppError;
use explorer_domain::ResourceLimits;
use std::{
    collections::VecDeque,
    sync::{
        Arc,
        atomic::{AtomicBool, Ordering},
    },
};

#[derive(Debug, Clone, Default)]
pub struct CancellationToken(Arc<AtomicBool>);
impl CancellationToken {
    pub fn cancel(&self) {
        self.0.store(true, Ordering::Release);
    }
    pub fn is_cancelled(&self) -> bool {
        self.0.load(Ordering::Acquire)
    }
}
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Priority {
    Foreground,
    Background,
}
struct Pending<T> {
    value: T,
    cancellation: CancellationToken,
}
pub struct AdmissionQueue<T> {
    foreground: VecDeque<Pending<T>>,
    background: VecDeque<Pending<T>>,
    capacity: usize,
    foreground_streak: u8,
}
impl<T> AdmissionQueue<T> {
    pub fn new(limits: ResourceLimits) -> Self {
        Self {
            foreground: VecDeque::new(),
            background: VecDeque::new(),
            capacity: limits.queue_capacity(),
            foreground_streak: 0,
        }
    }
    pub fn len(&self) -> usize {
        self.foreground.len() + self.background.len()
    }
    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }
    pub fn submit(
        &mut self,
        value: T,
        priority: Priority,
        cancellation: CancellationToken,
    ) -> Result<(), AppError> {
        self.foreground.retain(|p| !p.cancellation.is_cancelled());
        self.background.retain(|p| !p.cancellation.is_cancelled());
        if cancellation.is_cancelled() {
            return Err(AppError::Cancelled);
        }
        let limit = match priority {
            Priority::Foreground => self.capacity,
            Priority::Background => self.capacity.saturating_sub(1),
        };
        if self.len() >= limit {
            return Err(AppError::Busy);
        }
        let queue = match priority {
            Priority::Foreground => &mut self.foreground,
            Priority::Background => &mut self.background,
        };
        queue.push_back(Pending {
            value,
            cancellation,
        });
        Ok(())
    }
    pub fn next_ready(&mut self) -> Option<T> {
        loop {
            let background_turn = !self.background.is_empty()
                && (self.foreground.is_empty() || self.foreground_streak >= 8);
            let pending = if background_turn {
                self.foreground_streak = 0;
                self.background.pop_front()
            } else {
                self.foreground_streak = self.foreground_streak.saturating_add(1);
                self.foreground.pop_front()
            }?;
            if !pending.cancellation.is_cancelled() {
                return Some(pending.value);
            }
        }
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reserves_foreground_capacity_and_observes_cancellation() {
        let mut queue = AdmissionQueue::new(ResourceLimits::new(2, 1).unwrap());
        let token = CancellationToken::default();
        queue
            .submit(1, Priority::Background, token.clone())
            .unwrap();
        assert_eq!(
            queue.submit(2, Priority::Background, CancellationToken::default()),
            Err(AppError::Busy)
        );
        queue
            .submit(3, Priority::Foreground, CancellationToken::default())
            .unwrap();
        assert_eq!(queue.next_ready(), Some(3));
        token.cancel();
        assert_eq!(queue.next_ready(), None);
    }
    #[test]
    fn foreground_cannot_starve_background() {
        let mut queue = AdmissionQueue::new(ResourceLimits::new(16, 1).unwrap());
        queue
            .submit(99, Priority::Background, CancellationToken::default())
            .unwrap();
        for i in 0..10 {
            queue
                .submit(i, Priority::Foreground, CancellationToken::default())
                .unwrap();
        }
        for i in 0..8 {
            assert_eq!(queue.next_ready(), Some(i));
        }
        assert_eq!(queue.next_ready(), Some(99));
    }
}
