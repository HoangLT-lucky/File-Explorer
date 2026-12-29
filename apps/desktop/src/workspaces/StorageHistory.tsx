import { ScanComparison } from './ScanComparison';
import { useEffect, useState } from 'react';
import type { UsageHistory } from '@explorer/contracts';
import { Button, Icon } from '@explorer/ui';
import { storageHistory } from '../gateway';
import { materialPlatform } from '../shell/material';
import { StorageGrowth } from './StorageGrowth';
import { displayPath } from '../features/file-format';
import './mac-history.css';
export function StorageHistory({
  revision,
  growth = false,
}: {
  revision: string;
  growth?: boolean;
}) {
  const mac = materialPlatform(navigator.platform) === 'mac';
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState<UsageHistory>();
  const [error, setError] = useState('');
  const [root, setRoot] = useState('');
  useEffect(() => {
    let disposed = false;
    setLoading(true);
    setError('');
    void storageHistory()
      .then((data) => {
        if (!disposed) setHistory(data);
      })
      .catch(() => {
        if (!disposed) setError('Saved scan history could not be loaded.');
      })
      .finally(() => {
        if (!disposed) setLoading(false);
      });
    return () => {
      disposed = true;
    };
  }, [revision, refresh]);
  const roots = [
    ...new Map(
      (history?.scans ?? []).map((scan) => [
        JSON.stringify(scan.root),
        growth ? displayPath(scan.root) : scan.label,
      ]),
    ).entries(),
  ];
  const current = roots.some(([key]) => key === root) ? root : roots[0]?.[0];
  const scans = (history?.scans ?? [])
    .filter((scan) => JSON.stringify(scan.root) === current)
    .sort((a, b) => a.startedAt - b.startedAt || (a.finishedAt ?? 0) - (b.finishedAt ?? 0));

  return (
    <section
      className="storage-detail-panel scan-history"
      aria-label={growth ? 'Storage growth' : 'Saved storage history'}
    >
      <header className="storage-panel-heading">
        <h2>{growth ? 'Growth snapshots' : 'Saved scans'}</h2>
        <Button disabled={loading} onClick={() => setRefresh((n) => n + 1)}>
          {mac && <Icon name="refresh" />}
          Refresh history
        </Button>
      </header>
      <p>
        {growth
          ? 'Each period shows its last comparable scan in UTC. Weeks start on Monday. Only periods with scans appear, from up to 100 saved scans on this device.'
          : 'Up to 100 completed scans are saved on this device. Compare the same folder and scan coverage. Partial scans and exclusions can change totals.'}
      </p>
      {loading && (
        <p className="history-loading" role="status">
          Loading saved scans…
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {roots.length > 0 && (
        <label className="history-folder">
          Scanned folder{' '}
          <select
            aria-label="History folder"
            value={current}
            onChange={(e) => setRoot(e.target.value)}
          >
            {roots.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
      {!loading && !error && scans.length > 0 ? (
        growth ? (
          <StorageGrowth
            key={current}
            scans={scans}
            series={history?.growth?.find((s) => s.dailyIds.at(-1) === scans.at(-1)?.id)}
          />
        ) : (
          <ScanComparison key={current} scans={scans} />
        )
      ) : (
        !error &&
        !loading && (
          <div className="empty-state">
            <h2>No saved scans</h2>
            <p>Complete a storage scan to begin a history for that folder.</p>
          </div>
        )
      )}
    </section>
  );
}
