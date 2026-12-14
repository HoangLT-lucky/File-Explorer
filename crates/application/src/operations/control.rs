use std::{
    io,
    sync::{Condvar, Mutex},
    time::{Duration, Instant},
};

#[derive(Default, Clone, Copy, Debug)]
pub struct Progress {
    pub bytes: u64,
    pub total: u64,
    pub items: usize,
    pub count: usize,
    pub speed: u64,
    pub remaining: Option<u64>,
    pub paused: bool,
    pub cancelled: bool,
}
#[derive(Default)]
struct State {
    progress: Progress,
    activity: u64,
    started: Option<Instant>,
    paused_at: Option<Instant>,
}
#[derive(Default)]
pub struct Control(Mutex<State>, Condvar);
impl Control {
    pub fn cancel(&self) {
        let mut s = self.0.lock().unwrap();
        s.progress.cancelled = true;
        self.1.notify_all();
    }
    pub fn pause(&self, pause: bool) {
        let mut s = self.0.lock().unwrap();
        if pause {
            s.paused_at.get_or_insert_with(Instant::now);
        } else {
            if let Some(time) = s.paused_at.take()
                && let Some(start) = &mut s.started
            {
                *start += time.elapsed();
            }
            s.progress.paused = false;
            self.1.notify_all();
        }
    }
    pub fn progress(&self) -> Progress {
        self.0.lock().unwrap().progress
    }
    /// Includes planning and verification, where transferred byte counts do not change.
    pub fn activity(&self) -> (u64, bool) {
        let state = self.0.lock().unwrap();
        (state.activity, state.paused_at.is_some())
    }
    pub fn checkpoint(&self) -> io::Result<()> {
        let mut s = self.0.lock().unwrap();
        while s.paused_at.is_some() && !s.progress.cancelled {
            s.progress.paused = true;
            s = self.1.wait(s).unwrap();
        }
        s.activity = s.activity.wrapping_add(1);
        if s.progress.cancelled {
            return Err(io::Error::new(io::ErrorKind::Interrupted, "Cancelled"));
        }
        Ok(())
    }
    pub(super) fn start(&self, total: u64, count: usize) {
        let mut s = self.0.lock().unwrap();
        s.started = Some(Instant::now());
        s.progress.total = total;
        s.progress.count = count;
    }
    pub fn advance(&self, bytes: u64, items: usize) {
        let mut s = self.0.lock().unwrap();
        let elapsed = s
            .started
            .map(|t| t.elapsed())
            .unwrap_or_default()
            .max(Duration::from_millis(1));
        let p = &mut s.progress;
        p.bytes += bytes;
        p.items += items;
        p.speed = (p.bytes as f64 / elapsed.as_secs_f64()) as u64;
        p.remaining = (p.speed > 0).then(|| p.total.saturating_sub(p.bytes).div_ceil(p.speed));
    }
}
