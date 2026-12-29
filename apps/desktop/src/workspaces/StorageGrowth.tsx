import { useState } from 'react';
import { formatBytes } from '../features/file-format';
import { closings, contributors, type Scan, type Series, type Period } from './storage-growth';
import './storage-growth.css';

function change(delta: bigint) {
  return (
    (delta < 0n ? '−' : delta > 0n ? '+' : '') + formatBytes(String(delta < 0n ? -delta : delta))
  );
}

export function StorageGrowth({ scans, series }: { scans: Scan[]; series: Series | undefined }) {
  const [period, setPeriod] = useState<Period>('Daily');
  const points = closings(scans, series?.dailyIds ?? [], period);
  const latest = points.at(-1),
    previous = points.at(-2);
  if (!latest)
    return (
      <p role="status">
        No verified snapshot for this folder. Complete a new scan in Disk Analyzer. Older or partial
        scans remain in Storage History.
      </p>
    );
  const changes = previous && contributors(previous.scan, latest.scan);
  const forecast = series?.forecast;
  const max = Math.max(1, ...points.map((p) => Number(p.scan.bytes)));
  return (
    <div className="storage-growth">
      <div role="group" aria-label="Snapshot interval">
        {(['Daily', 'Weekly', 'Monthly'] as const).map((p) => (
          <button type="button" key={p} aria-pressed={p === period} onClick={() => setPeriod(p)}>
            {p}
          </button>
        ))}
      </div>
      <div className="growth-summary">
        <section>
          <h3>Folder change</h3>
          {previous ? (
            <>
              <strong>{change(BigInt(latest.scan.bytes) - BigInt(previous.scan.bytes))}</strong>
              <p>
                {previous.date} to {latest.date}
              </p>
              {changes ? (
                changes.length ? (
                  changes.map((c) => (
                    <div className="growth-change" key={c.name}>
                      <span>{c.name}</span>
                      <b>{change(c.delta)}</b>
                    </div>
                  ))
                ) : (
                  <p>No category changes.</p>
                )
              ) : (
                <p>Category breakdown unavailable.</p>
              )}
            </>
          ) : (
            <p>Scan this folder in another period with the same coverage to compare categories.</p>
          )}
        </section>
        <section>
          <h3>Volume forecast</h3>
          {forecast ? (
            <>
              <strong>
                About {forecast.days} {forecast.days === 1 ? 'day' : 'days'} to full
              </strong>
              <p>
                From {latest.date}, if available space keeps falling by{' '}
                {formatBytes(forecast.bytesPerDay)} per day. Based on {forecast.samples} daily
                readings across the volume.
              </p>
            </>
          ) : (
            <p>
              No reliable estimate. A forecast needs at least five recent daily readings spanning
              two weeks, with a steady decline in available volume space.
            </p>
          )}
        </section>
      </div>
      <table aria-label="Observed snapshots">
        <thead>
          <tr>
            <th>Scan date (UTC)</th>
            <th>Logical size</th>
            <th>Volume available</th>
          </tr>
        </thead>
        <tbody>
          {points.reverse().map(({ scan, date }) => (
            <tr key={scan.id}>
              <td>{date}</td>
              <td>
                <div>
                  <span style={{ width: (Number(scan.bytes) / max) * 100 + '%' }} />
                  {formatBytes(scan.bytes)}
                </div>
              </td>
              <td>{formatBytes(scan.volumeAvailable)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
