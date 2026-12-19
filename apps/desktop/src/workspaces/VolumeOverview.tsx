import { useEffect, useState } from 'react';
import { Button, Icon } from '@explorer/ui';
import type { ShellVolumes, UsageHistory, BrowsePage } from '@explorer/contracts';
import { storageHistory } from '../gateway';
import { formatBytes, displayPath } from '../features/file-format';
import {
  uniqueVolumes,
  volumeKey,
  volumeUsage,
  type MountedVolume,
} from '../features/volume-model';
export function VolumeOverview({
  volumes,
  labels,
  revision,
  scan,
  disabled,
  inventoryReady,
  reveal,
}: {
  volumes: ShellVolumes['volumes'];
  labels: string[];
  revision: string;
  disabled: boolean;
  inventoryReady: boolean;
  scan: (volume: MountedVolume) => void;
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
      {uniqueVolumes(volumes).map((volume) => {
        const previous = history?.scans.find(
          (item) => JSON.stringify(item.root) === JSON.stringify(volume.mount),
        );
        const percentage = inventoryReady ? volumeUsage(volume) : null;
        return (
          <section key={volumeKey(volume)} className="volume-row">
            <header>
              <Icon name={volume.kind === 'Network' ? 'network' : 'drive'} />
              <h2>{volume.label}</h2>
              <span>
                {volume.kind} · {volume.filesystem ?? 'Unknown filesystem'} ·{' '}
                {inventoryReady
                  ? 'Mounted at last refresh'
                  : 'Last known mount · refreshing or unavailable'}
              </span>
            </header>
            <small className="volume-mount" title={displayPath(volume.mount)}>
              {displayPath(volume.mount)}
            </small>
            {percentage === null ? (
              <p role="status">Capacity is unavailable or not current. Refresh to retry.</p>
            ) : (
              <>
                <progress
                  aria-label={`${volume.label} storage utilization`}
                  max={100}
                  value={percentage}
                />
                <div className="volume-capacity">
                  <strong>{formatBytes(volume.used)} used</strong>
                  <span>{formatBytes(volume.available)} available to you</span>
                  <span>
                    {formatBytes(volume.total)} capacity
                    {` · ${percentage.toFixed(1)}% used`}
                  </span>
                </div>
              </>
            )}
            <footer>
              <small>
                {previous
                  ? `Historical path match (identity not verified) · ${new Date(previous.startedAt * 1000).toLocaleString()} · ${previous.partial ? 'Partial scan' : 'Completed within exclusion rules'}`
                  : history
                    ? 'No saved whole-volume scan'
                    : 'Scan history unavailable'}
              </small>
              <Button disabled={!inventoryReady} onClick={() => reveal(volume.mount)}>
                Open volume
              </Button>
              <Button
                disabled={disabled || !inventoryReady || !volume.mountIdentity}
                title={
                  !volume.mountIdentity
                    ? 'Mount identity unavailable; refresh or browse to a folder'
                    : undefined
                }
                onClick={() => scan(volume)}
              >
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
