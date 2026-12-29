//! Prioritize review only. No ranking can authorize a file operation.
use super::*;
use std::cmp::Reverse;

pub struct Factors {
    pub rebuild: &'static str,
    pub impact: &'static str,
    pub verification_bytes: u128,
}

#[derive(PartialEq, Eq, PartialOrd, Ord)]
struct Priority {
    caution: bool,
    // Compare similar allocations together. A few bytes should not outweigh
    // a retained copy, recent changes, or a much longer verification read.
    band: Reverse<Option<u32>>,
    rebuild: u8,
    active: bool,
    verification_bytes: u128,
    allocation: Reverse<Option<u64>>,
}

impl Analysis {
    fn priority(&self, i: usize) -> Priority {
        let row = &self.rows[i];
        let kept = self.keeper(i).is_some();
        Priority {
            caution: row.caution,
            band: Reverse(row.allocation.and_then(u64::checked_ilog2)),
            rebuild: if kept {
                0
            } else if row.tags.contains(&INSTALLERS) {
                1
            } else {
                2
            },
            active: row.modified <= 0 || !old(row.modified, self.now, 30),
            // One full fingerprint or one byte comparison of two files per check.
            verification_bytes: u128::from(self.report.files[i].size) * if kept { 2 } else { 1 },
            allocation: Reverse(row.allocation),
        }
    }

    pub fn recovery_factors(&self, i: usize) -> Option<Factors> {
        if !self.ranked || !self.rows.get(i)?.selectable {
            return None;
        }
        let key = self.priority(i);
        Some(Factors {
            rebuild: match key.rebuild {
                0 => "Copy retained",
                1 => "Trusted installer needed",
                _ => "Backup required",
            },
            impact: if self.rows[i].modified <= 0 || self.rows[i].modified > self.now {
                "Activity unknown"
            } else if key.active {
                "Modified within 30 days"
            } else {
                "Unchanged for 30+ days"
            },
            verification_bytes: key.verification_bytes,
        })
    }

    pub fn rank_recovery(
        &mut self,
        mut check: impl FnMut(&duplicates::File, Option<&duplicates::File>) -> Result<()>,
        cancel: &dyn Fn() -> bool,
    ) -> Result<()> {
        let mut ranked = Vec::new();
        let mut seen = HashSet::new();
        for &i in &self.order {
            if cancel() {
                return Err("Cancelled.");
            }
            let row = &self.rows[i];
            if !row.selectable {
                continue;
            }
            let Some(file) = self.report.files.get(i) else {
                return Err(CHANGED);
            };
            let keeper = self.keeper(i);
            let blocked = if row.metadata_only
                || row.allocation == Some(0)
                || (!row.caution && keeper.is_none())
                || !seen.insert(file.id)
            {
                Some("Not eligible for recovery planning")
            } else {
                keeper
                    .map_or(Ok(()), |_| crate::cleanup_safety::independent_target(file))
                    .and_then(|()| check(file, keeper))
                    .err()
            };
            if let Some(reason) = blocked {
                self.rows[i].selectable = false;
                self.rows[i].reason = reason;
                continue;
            }
            ranked.push((self.priority(i), i));
        }
        ranked.sort_unstable_by(|(a, i), (b, j)| {
            a.cmp(b)
                .then_with(|| self.report.files[*i].path.cmp(&self.report.files[*j].path))
        });
        if cancel() {
            return Err("Cancelled.");
        }
        self.order = ranked.into_iter().map(|(_, i)| i).collect();
        self.ranked = true;
        Ok(())
    }
}
