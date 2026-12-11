//! Pure resource policy. No I/O, serialization, GUI or platform dependencies.
use std::fmt;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ResourceLimits {
    queue_capacity: usize,
    worker_count: usize,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct InvalidLimits;

impl fmt::Display for InvalidLimits {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str("queue capacity must be 1..=1024 and worker count 1..=16")
    }
}
impl std::error::Error for InvalidLimits {}

impl ResourceLimits {
    pub fn new(queue_capacity: usize, worker_count: usize) -> Result<Self, InvalidLimits> {
        if !(1..=1024).contains(&queue_capacity) || !(1..=16).contains(&worker_count) {
            return Err(InvalidLimits);
        }
        Ok(Self {
            queue_capacity,
            worker_count,
        })
    }
    pub const fn queue_capacity(self) -> usize {
        self.queue_capacity
    }
    pub const fn worker_count(self) -> usize {
        self.worker_count
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_unbounded_or_zero_resources() {
        for (queue, workers) in [(0, 4), (1025, 4), (4, 0), (4, 17)] {
            assert!(ResourceLimits::new(queue, workers).is_err());
        }
        assert!(ResourceLimits::new(1024, 16).is_ok());
    }
}

pub mod platform;

pub mod filesystem;

pub mod storage;

pub mod usage;
