//! Evidence describes observations, never certainty that a file was never opened.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum UsageClass {
    ConfirmedUse,
    InferredInactivity,
    NeverObserved,
    Unknown,
}
#[derive(Clone, Copy, Debug, Default)]
pub struct UsageEvidence {
    /// Only explicit, successfully completed user opens/previews may set this.
    pub intentional_use: Option<i64>,
    pub accessed: Option<i64>,
    pub modified: Option<i64>,
    pub created: Option<i64>,
    /// Start of application observation coverage, not the file's lifetime.
    pub observed_since: Option<i64>,
}
impl UsageEvidence {
    pub fn classify(self, now: i64, days: u32) -> UsageClass {
        if self.intentional_use.is_some_and(|t| t <= now) {
            return UsageClass::ConfirmedUse;
        }
        let cutoff = now.saturating_sub(i64::from(days) * 86_400);
        let dates = [self.accessed, self.modified, self.created];
        // Future and recent metadata contradict an inactivity suggestion; do not hide them.
        if dates.into_iter().flatten().any(|t| t > cutoff) {
            return UsageClass::Unknown;
        }
        if dates.into_iter().flatten().next().is_some() {
            return UsageClass::InferredInactivity;
        }
        if self.observed_since.is_some_and(|t| t <= now) {
            return UsageClass::NeverObserved;
        }
        UsageClass::Unknown
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    const NOW: i64 = 2_000_000_000;
    #[test]
    fn missing_evidence_is_unknown_not_never_opened() {
        assert_eq!(
            UsageEvidence::default().classify(NOW, 90),
            UsageClass::Unknown
        );
        assert_eq!(
            UsageEvidence {
                observed_since: Some(NOW),
                ..Default::default()
            }
            .classify(NOW, 90),
            UsageClass::NeverObserved
        );
    }
    #[test]
    fn old_metadata_is_inference_and_recent_or_future_dates_prevent_suggestions() {
        let old = NOW - 100 * 86_400;
        assert_eq!(
            UsageEvidence {
                modified: Some(old),
                ..Default::default()
            }
            .classify(NOW, 90),
            UsageClass::InferredInactivity
        );
        for accessed in [NOW, NOW + 1] {
            assert_eq!(
                UsageEvidence {
                    modified: Some(old),
                    accessed: Some(accessed),
                    ..Default::default()
                }
                .classify(NOW, 90),
                UsageClass::Unknown
            );
        }
        assert_eq!(
            UsageEvidence {
                intentional_use: Some(old),
                modified: Some(old),
                ..Default::default()
            }
            .classify(NOW, 90),
            UsageClass::ConfirmedUse
        );
    }
}
