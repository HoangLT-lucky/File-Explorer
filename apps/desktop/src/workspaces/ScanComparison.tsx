import { useState } from 'react';
import type { UsageHistory } from '@explorer/contracts';
import { formatBytes } from '../features/file-format';
type Scan = UsageHistory['scans'][number];
type Value = string | null | undefined;

function delta(a: Value, b: Value, bytes: boolean) {
  if (a == null || b == null || !/^\d+$/.test(a) || !/^\d+$/.test(b)) return 'Unknown';
  const difference = BigInt(b) - BigInt(a);
  const magnitude = String(difference < 0n ? -difference : difference);
  return (
    (difference < 0n ? '−' : difference > 0n ? '+' : '') +
    (bytes ? formatBytes(magnitude) : magnitude)
  );
}

export function ScanComparison({ scans }: { scans: Scan[] }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  if (scans.length < 2) return <p>Scan this folder again to compare two saved scans.</p>;
  const a = scans.find((s) => s.id === from) ?? scans.at(-2)!;
  const b = scans.find((s) => s.id === to) ?? scans.at(-1)!;
  const select = (title: string, scan: Scan, change: (id: string) => void) => (
    <label>
      {title}{' '}
      <select value={scan.id} onChange={(e) => change(e.target.value)}>
        {scans.map((s, i) => (
          <option key={s.id} value={s.id}>
            {i + 1} · {new Date(s.startedAt * 1000).toLocaleString()}
            {s.partial ? ' · Partial' : ''}
          </option>
        ))}
      </select>
    </label>
  );
  const row = (title: string, old: Value, current: Value, bytes = false) => {
    const display = (v: Value) => (v == null ? 'Unknown' : bytes ? formatBytes(v) : v);
    return (
      <tr key={title}>
        <th scope="row">{title}</th>
        <td>{display(old)}</td>
        <td>{display(current)}</td>
        <td>{delta(old, current, bytes)}</td>
      </tr>
    );
  };
  const categories = new Set([...(a.categories ?? []), ...(b.categories ?? [])].map((c) => c.name));
  const size = (s: Scan, name: string) =>
    s.policy == null ? null : (s.categories?.find((c) => c.name === name)?.bytes ?? '0');
  return (
    <section className="storage-history-comparison" aria-label="Scan comparison">
      <h2>Scan comparison</h2>
      <div className="storage-file-controls">
        {select('From scan', a, setFrom)}
        {select('To scan', b, setTo)}
      </div>
      {a.id === b.id ? (
        <p>Choose two different scans.</p>
      ) : (
        <>
          {(a.partial ||
            b.partial ||
            !a.policy ||
            a.policy !== b.policy ||
            a.excluded !== b.excluded) && (
            <p role="status">
              Coverage may differ. Check partial scans, exclusions and older accounting rules before
              interpreting changes.
            </p>
          )}
          <div className="storage-table-scroll">
            <table className="usage-table">
              <thead>
                <tr>
                  <th>Measure</th>
                  <th>From</th>
                  <th>To</th>
                  <th>Change</th>
                </tr>
              </thead>
              <tbody>
                {row('Logical size', a.bytes, b.bytes, true)}
                {row('Allocated size', a.allocated, b.allocated, true)}
                {row('Files', a.files, b.files)}
                {row('Folders', a.directories, b.directories)}
                {row('Excluded entries', a.excluded, b.excluded)}
                {Array.from(categories, (name) => row(name, size(a, name), size(b, name), true))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
