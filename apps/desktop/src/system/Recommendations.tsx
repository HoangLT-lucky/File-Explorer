import { useEffect, useState } from 'react';
import { Icon } from '@explorer/ui';
import type { HostHistory } from './monitor-model';
import type { DiskView } from './useDiskMonitor';
import {
  hostRecommendations,
  spaceRecommendation,
  type Recommendation,
} from './recommendation-model';

export function Recommendations({
  history,
  interval,
  disk,
  review,
}: {
  history: HostHistory;
  interval: number;
  disk: DiskView;
  review: (item: Recommendation) => void;
}) {
  const [expiredThrough, setExpiredThrough] = useState(() => Date.now());
  const items = hostRecommendations(history, interval);
  const space = spaceRecommendation(disk);
  if (space) items.push(space);
  const cutoff = Math.max(expiredThrough, history.cpu.at(-1)?.at ?? 0);
  const current = items.filter((item) => item.expires > cutoff);
  const nextExpiry = Math.min(...current.map((item) => item.expires));
  // A slow or blocked provider must not leave a stale recommendation visible.
  useEffect(() => {
    if (!Number.isFinite(nextExpiry)) return;
    const timer = setTimeout(
      () => setExpiredThrough(nextExpiry),
      Math.max(0, nextExpiry - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [nextExpiry]);
  if (!current.length) return null;
  return (
    <section className="monitor-card monitor-recommendations" aria-label="System recommendations">
      <h2>Recommendations</h2>
      {current.map((item) => (
        <button
          key={item.metric}
          type="button"
          className="overview-row"
          onClick={() => review(item)}
        >
          <span className="monitor-icon">
            <Icon
              name={
                item.metric === 'disk' ? 'drive' : item.metric === 'swap' ? 'layers' : item.metric
              }
            />
          </span>
          <span>
            <strong>{item.title}</strong>
            <small>{item.evidence}</small>
          </span>
          <span className="overview-action">{item.link}</span>
          <Icon name="forward" />
        </button>
      ))}
    </section>
  );
}
