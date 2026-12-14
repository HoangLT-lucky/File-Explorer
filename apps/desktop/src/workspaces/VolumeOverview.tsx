import { useEffect, useState } from 'react';
import { Button, Icon } from '@explorer/ui';
import type { ShellVolumes, UsageHistory, BrowsePage } from '@explorer/contracts';
import { storageHistory } from '../gateway';
import { formatBytes } from '../features/file-format';
export function VolumeOverview({
  volumes,
  labels,
  revision,
  scan,
  disabled,
  reveal,
}: {
  volumes: ShellVolumes['volumes'];
  labels: string[];
  revision: string;
  disabled: boolean;
  scan: (path: BrowsePage['path']) => void;
  reveal: (path: BrowsePage['path']) => void;
}) {
  const [history, setHistory] = useState<UsageHistory>();
  useEffect(() => {
    let disposed = false;
    void storageHistory()
      .then((result) => {
        if (!disposed) setHistory(result);
      })
      .catch(() => {});
    return () => {
      disposed = true;
    };
  }, [revision]);
  if (!volumes?.length)
    return (
      <div className="volume-list">
        {labels.map((label, i) => (
          <div key={i}>
            <Icon name="drive" />
            <strong>{label}</strong>
            <span>Capacity information unavailable</span>
          </div>
        ))}
      </div>
    );
  return (
    <div className="volume-overview">
      {volumes.map((volume) => {
        const previous = history?.scans.find(
          (item) => JSON.stringify(item.root) === JSON.stringify(volume.mount),
        );
        const percentage =
          volume.total && Number(volume.total) > 0 && volume.used
            ? Math.min(100, (Number(volume.used) / Number(volume.total)) * 100)
            : null;
        return (
          <section key={JSON.stringify(volume.mount)} className="volume-row">
            <header>
              <Icon name={volume.kind === 'Network' ? 'network' : 'drive'} />
              <h2>{volume.label}</h2>
              <span>
                {volume.kind} · {volume.filesystem ?? 'Unknown filesystem'} · Mounted at last
                refresh
              </span>
            </header>
            {volume.capacityError ? (
              <p role="status">
                Capacity unavailable. The volume may be inaccessible or disconnected; refresh to
                retry.
              </p>
            ) : (
              <>
                <progress
                  aria-label={`${volume.label} storage utilization`}
                  max={100}
                  value={percentage ?? 0}
                />
                <div className="volume-capacity">
                  <strong>{formatBytes(volume.used)} used</strong>
                  <span>{formatBytes(volume.available)} available to you</span>
                  <span>
                    {formatBytes(volume.total)} capacity
                    {percentage === null ? '' : ` · ${percentage.toFixed(1)}% used`}
                  </span>
                </div>
              </>
            )}
            <footer>
              <small>
                {previous
                  ? `Last scan ${new Date(previous.startedAt * 1000).toLocaleString()} · ${previous.partial ? 'Partial scan' : 'Completed within exclusion rules'}`
                  : history
                    ? 'No saved whole-volume scan'
                    : 'Scan history unavailable'}
              </small>
              <Button onClick={() => reveal(volume.mount)}>Open volume</Button>
              <Button disabled={disabled} onClick={() => scan(volume.mount)}>
                Analyze volume
              </Button>
            </footer>
          </section>
        );
      })}
      <p className="native-hint">
        Volumes can share underlying storage. Do not add their capacities together. Available
        capacity may differ from total minus used because of quotas or reserved space.
      </p>
    </div>
  );
}
