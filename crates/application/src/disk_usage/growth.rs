//! Capacity is measured on the containing volume, never inferred from logical
//! folder bytes. Inputs are comparable, ordered daily closing observations.
const DAY: i64 = 86_400;

#[derive(Debug, Clone, Copy)]
pub struct Reading {
    pub at: i64,
    pub total: u64,
    pub available: u64,
}

#[derive(Debug, PartialEq, Eq)]
pub struct Forecast {
    pub days: u64,
    pub bytes_per_day: u64,
    pub samples: usize,
}

/// Require five days of observations spanning at least two weeks. A recent,
/// consistent drawdown is evidence for a conditional estimate, not a deadline.
pub fn forecast(daily: &[Option<Reading>], now: i64) -> Option<Forecast> {
    let latest = (*daily.last()?)?;
    if latest.at <= 0 || latest.at > now || now - latest.at > 7 * DAY || latest.available == 0 {
        return None;
    }
    let mut points = Vec::new();
    for &sample in daily.iter().rev() {
        let Some(p) = sample else { break };
        if p.total != latest.total
            || p.available > p.total
            || p.at <= 0
            || latest.at - p.at > 90 * DAY
        {
            break;
        }
        points.push(p);
    }
    let first = points.last()?;
    let span = latest.at - first.at;
    if points.len() < 5 || span < 14 * DAY || first.available <= latest.available {
        return None;
    }
    let loss = u128::from(first.available - latest.available);
    let span = span as u128;
    for pair in points.windows(2) {
        let [newer, older] = [pair[0], pair[1]];
        let seconds = newer.at - older.at;
        if !(1..=21 * DAY).contains(&seconds) || newer.at / DAY == older.at / DAY {
            return None;
        }
        let interval = u128::from(older.available.checked_sub(newer.available)?);
        // Suppress spikes, plateaus and reversals. Each interval's rate must
        // be within 50% of the observed mean, even for irregular sampling.
        let expected = loss * seconds as u128;
        if !(expected..=3 * expected).contains(&(2 * interval * span)) {
            return None;
        }
    }
    let per_day = loss * DAY as u128;
    let days = (u128::from(latest.available) * span).div_ceil(per_day);
    if days > 365 || per_day < span {
        return None;
    }
    Some(Forecast {
        days: days as u64,
        bytes_per_day: u64::try_from(per_day / span).ok()?,
        samples: points.len(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    fn readings() -> Vec<Option<Reading>> {
        [1, 4, 8, 12, 15]
            .into_iter()
            .map(|d| {
                Some(Reading {
                    at: d * DAY,
                    total: 1_000_000,
                    available: (500_000 - 10_000 * d) as u64,
                })
            })
            .collect()
    }
    #[test]
    fn irregular_daily_readings_use_elapsed_time() {
        let rows = readings();
        assert_eq!(
            forecast(&rows, 15 * DAY),
            Some(Forecast {
                days: 35,
                bytes_per_day: 10_000,
                samples: 5
            })
        );
        assert!(forecast(&rows[1..], 15 * DAY).is_none());
        assert!(forecast(&rows, 23 * DAY).is_none());
        assert!(forecast(&rows, 14 * DAY).is_none());
    }
    #[test]
    fn unstable_incomplete_or_unrepresentative_data_has_no_forecast() {
        for available in [390_000, 460_000, 470_000, 1_000_001] {
            let mut rows = readings();
            rows[2].as_mut().unwrap().available = available;
            assert!(forecast(&rows, 15 * DAY).is_none());
        }
        for at in [DAY, 14 * DAY, 40 * DAY] {
            let mut rows = readings();
            rows[4].as_mut().unwrap().at = at;
            assert!(forecast(&rows, at).is_none());
        }
        let mut rows = readings();
        rows[2].as_mut().unwrap().total += 1;
        assert!(forecast(&rows, 15 * DAY).is_none());
        rows[2] = None;
        assert!(forecast(&rows, 15 * DAY).is_none());
        let mut rows = readings();
        for p in rows.iter_mut().flatten() {
            p.available = 900_000 - p.at as u64 / DAY as u64;
        }
        assert!(forecast(&rows, 15 * DAY).is_none());
    }
}
