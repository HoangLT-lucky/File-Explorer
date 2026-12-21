import { useEffect, useState } from 'react';
import { Button, Icon } from '@explorer/ui';
import type { ShellVolumes, UsageHistory, BrowsePage } from '@explorer/contracts';
import { storageHistory } from '../gateway';
import { formatBytes, displayPath } from '../features/file-format';
import {
  uniqueVolumes,
  volumeKey,
  volumeCapacity,
  pathKey,
  isTechnicalMount,
  type MountedVolume,
} from '../features/volume-model';

export function VolumeOverview({
  volumes,
  labels,
  revision,
  selected,
  inventoryReady,
  onSelect,
  reveal,
}: {
  volumes: ShellVolumes['volumes'];
  labels: string[];
  revision: string;
  selected: MountedVolume | undefined;
  inventoryReady: boolean;
  onSelect: (volume: MountedVolume) => void;
  reveal: (path: BrowsePage['path']) => void;
}) {
  const [history, setHistory] = useState<UsageHistory>();
  useEffect(() => {
    let disposed = false;
    void storageHistory()
      .then((result) => {
        if (!disposed) setHistory(result);
      })
      .catch(() => {
        if (!disposed) setHistory(undefined);
      });
    return () => {
      disposed = true;
    };
  }, [revision]);

  const entries = uniqueVolumes(volumes);
  const primary = entries.filter((v) => !isTechnicalMount(v));
  const technical = entries.filter(isTechnicalMount);
  // When analyzing a folder, a capacity preview is explicitly independent of
  // the folder: do not infer physical device membership through path prefixes.
  const current = selected
    ? entries.find((v) => volumeKey(v) === volumeKey(selected))
    : (primary[0] ?? technical[0]);
  const preview = current ?? selected;
  const verified = inventoryReady && !!current;
  const capacity = verified && current ? volumeCapacity(current) : null;
  const previous =
    preview && history?.scans.find((item) => pathKey(item.root) === pathKey(preview.mount));
  const row = (volume: MountedVolume) => {
    const active = !!selected && volumeKey(volume) === volumeKey(selected);
    const usage = inventoryReady ? volumeCapacity(volume) : null;
    return (
      <button
        type="button"
        key={volumeKey(volume)}
        className="storage-mount-choice"
        aria-pressed={active}
        disabled={!inventoryReady}
        onClick={() => onSelect(volume)}
        title={displayPath(volume.mount)}
      >
        <Icon name={volume.kind === 'Network' ? 'network' : 'drive'} />
        <span className="storage-mount-name">
          <strong>{volume.label}</strong>
          <small>{displayPath(volume.mount)}</small>
        </span>
        <span className="storage-mount-usage">
          {usage ? (
            <>
              <strong>{usage.percentage.toFixed(0)}% used</strong>
              <span className="storage-mount-track" aria-hidden="true">
                <span style={{ width: `${usage.percentage}%` }} />
              </span>
              <small>
                {usage.available == null
                  ? 'Available unknown'
                  : formatBytes(usage.available) + ' available'}
              </small>
            </>
          ) : (
            <small>Capacity unavailable</small>
          )}
          <small>{volume.kind}</small>
        </span>
        {active && <Icon name="check" />}
      </button>
    );
  };
  return (
    <div className="storage-overview-layout">
      <section className="storage-capacity-panel" aria-label="Volume capacity">
        <header className="storage-panel-heading">
          <div>
            <h2>{selected ? 'Selected volume' : 'Volume capacity preview'}</h2>
            {preview && (
              <p className="storage-muted">
                {preview.kind} · {preview.filesystem ?? 'Unknown filesystem'} ·{' '}
                {verified ? 'Mounted at last refresh' : 'Mount not currently verified'}
              </p>
            )}
          </div>
          {preview && (
            <Button disabled={!verified} onClick={() => reveal(preview.mount)}>
              Open volume
            </Button>
          )}
        </header>
        {preview ? (
          <>
            <div className="storage-capacity-name">
              <Icon name={preview.kind === 'Network' ? 'network' : 'drive'} />
              <div>
                <strong>{preview.label}</strong>
                <small title={displayPath(preview.mount)}>{displayPath(preview.mount)}</small>
              </div>
            </div>
            {capacity === null ? (
              <p role="status" className="storage-capacity-unavailable">
                Capacity is unavailable or not current. Refresh to retry.
              </p>
            ) : (
              <>
                <div className="storage-capacity-hero">
                  <div>
                    <strong>
                      {capacity.available == null ? 'Unknown' : formatBytes(capacity.available)}
                    </strong>
                    <span>Available to you</span>
                  </div>
                  <div className="storage-capacity-total">
                    <strong>{formatBytes(current?.total)}</strong>
                    <span>Total capacity</span>
                  </div>
                </div>
                <progress
                  aria-label={preview.label + ' storage utilization'}
                  max={100}
                  value={capacity.percentage}
                />
                <div className="storage-capacity-legend">
                  <span>
                    <i />
                    {formatBytes(current?.used)} used · {capacity.percentage.toFixed(1)}%
                  </span>
                  <span>
                    <i />
                    {formatBytes(capacity.remaining)} remaining (capacity − used)
                  </span>
                </div>
                <p className="storage-muted">
                  Available space is reported separately; quotas and reserved space may affect it.
                </p>
              </>
            )}
            <p className="storage-capacity-history">
              {previous
                ? `Historical path match (identity not verified) · ${new Date(previous.startedAt * 1000).toLocaleDateString()} · ${previous.partial ? 'Partial scan' : 'Completed within exclusion rules'}`
                : history
                  ? 'No saved whole-volume scan'
                  : 'Scan history unavailable'}
            </p>
          </>
        ) : (
          <p role="status">
            Capacity information unavailable. Refresh volumes to discover accessible storage.
          </p>
        )}
        <p className="storage-muted">
          {selected
            ? 'Capacity describes this mount.'
            : 'Capacity preview only; analysis still targets the current folder.'}{' '}
          Mounts may share storage. Do not add their capacities together.
        </p>
      </section>
      <section className="storage-mount-panel" aria-label="Mounted volumes">
        <header className="storage-panel-heading">
          <h2>Mounted volumes</h2>
          <span className="storage-muted">{entries.length || labels.length}</span>
        </header>
        {primary.length > 0 && <div className="storage-mount-list">{primary.map(row)}</div>}
        {technical.length > 0 && (
          <details className="storage-technical-mounts">
            <summary>Technical mounts ({technical.length})</summary>
            <p className="storage-muted">
              System mount paths; capacity may be shared with other mounts.
            </p>
            <div className="storage-mount-list">{technical.map(row)}</div>
          </details>
        )}
        {!entries.length &&
          labels.map((label, i) => (
            <div key={i} className="storage-mount-placeholder">
              <Icon name="drive" />
              <strong>{label}</strong>
              <small>Capacity information unavailable</small>
            </div>
          ))}
        {!entries.length && !labels.length && (
          <p className="storage-muted">No mounted volumes reported.</p>
        )}
      </section>
    </div>
  );
}
