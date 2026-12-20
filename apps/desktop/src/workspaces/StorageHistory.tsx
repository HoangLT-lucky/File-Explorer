import { ScanComparison } from './ScanComparison';
import { useEffect, useState } from 'react';
import type { UsageHistory } from '@explorer/contracts';
import { Button } from '@explorer/ui';
import { storageHistory } from '../gateway';
import { formatCount, formatBytes } from '../features/file-format';
export function StorageHistory({ revision }: { revision: string }) {
  const [history, setHistory] = useState<UsageHistory>();
  const [error, setError] = useState('');
  const [root, setRoot] = useState('');
  useEffect(() => {
    let disposed = false;
    void storageHistory()
      .then((data) => {
        if (!disposed) setHistory(data);
      })
      .catch(() => {
        if (!disposed) setError('Saved scan history could not be loaded.');
      });
    return () => {
      disposed = true;
    };
  }, [revision]);
  const roots = [
    ...new Map(
      (history?.scans ?? []).map((scan) => [JSON.stringify(scan.root), scan.label]),
    ).entries(),
  ];
  const current = roots.some(([key]) => key === root) ? root : roots[0]?.[0];
  const scans = (history?.scans ?? [])
    .filter((scan) => JSON.stringify(scan.root) === current)
    .sort((a, b) => a.startedAt - b.startedAt);
  const max = Math.max(1, ...scans.map((scan) => Number(scan.bytes)));
  return (
    <section className="storage-detail-panel" aria-label="Saved storage history">
      <header className="storage-panel-heading">
        <h2>Saved scans</h2>
        <Button
          onClick={() => {
            void storageHistory()
              .then((data) => {
                setHistory(data);
                setError('');
              })
              .catch(() => setError('Saved scan history could not be loaded.'));
          }}
        >
          Refresh history
        </Button>
      </header>
      <p>
        Up to 100 completed scans are saved on this device. Compare the same folder and scan
        coverage; partial scans and exclusions can change totals.
      </p>
      {error && <p role="alert">{error}</p>}
      {roots.length > 0 && (
        <label>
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
      {scans.length > 0 ? (
        <>
          <div className="storage-history-plot">
            <header className="storage-panel-heading">
              <h2>Observed logical size</h2>
              <strong>{formatBytes(scans.at(-1)?.bytes)}</strong>
            </header>
            <svg
              className="history-chart"
              viewBox="0 0 600 160"
              role="img"
              aria-label={`Observed logical storage across ${scans.length} scans`}
            >
              <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                points={scans
                  .map(
                    (scan, i) =>
                      `${20 + (i / Math.max(1, scans.length - 1)) * 560},${140 - (Number(scan.bytes) / max) * 120}`,
                  )
                  .join(' ')}
              />
              {scans.map((scan, i) => (
                <circle
                  key={scan.id}
                  cx={20 + (i / Math.max(1, scans.length - 1)) * 560}
                  cy={140 - (Number(scan.bytes) / max) * 120}
                  r="4"
                >
                  <title>
                    {new Date(scan.startedAt * 1000).toLocaleString()} · {formatBytes(scan.bytes)}
                    {scan.partial ? ' · Partial' : ''}
                  </title>
                </circle>
              ))}
            </svg>
          </div>
          <ScanComparison key={current} scans={scans} />
          <div className="history-list">
            {[...scans].reverse().map((scan) => (
              <div key={scan.id}>
                <time>{new Date(scan.startedAt * 1000).toLocaleString()}</time>
                <strong>{formatBytes(scan.bytes)}</strong>
                <span>{formatCount(scan.files, 'file')}</span>
                <span>{scan.partial ? 'Partial coverage' : 'Within scan scope'}</span>
              </div>
            ))}
          </div>
        </>
      ) : (
        !error && (
          <div className="empty-state">
            <h2>No saved scans</h2>
            <p>Complete a storage scan to begin a history for that folder.</p>
          </div>
        )
      )}
    </section>
  );
}
