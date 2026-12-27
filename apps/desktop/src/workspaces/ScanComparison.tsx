import { Button, Icon } from '@explorer/ui';
import { materialPlatform } from '../shell/material';
import { HistoryPlot, HistoryEntries } from './ScanTimeline';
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
  const mac = materialPlatform(navigator.platform) === 'mac';
  if (!scans.length) return null;
  if (scans.length === 1)
    return (
      <>
        <HistoryPlot scans={scans} />
        <p>Scan this folder again to compare two saved scans.</p>
        <HistoryEntries scans={scans} />
      </>
    );
  const a = scans.find((s) => s.id === from) ?? scans.at(-2)!;
  const b = scans.find((s) => s.id === to) ?? scans.at(-1)!;
  const select = (title: string, scan: Scan, change: (id: string) => void) => (
    <label data-endpoint={title === 'From scan' ? 'From' : 'To'}>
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
    const change = delta(old, current, bytes);
    return (
      <tr key={title}>
        <th scope="row">{title}</th>
        <td>{display(old)}</td>
        <td>{display(current)}</td>
        <td
          data-direction={
            change.startsWith('+') ? 'increase' : change.startsWith('−') ? 'decrease' : undefined
          }
        >
          {change}
        </td>
      </tr>
    );
  };
  const categories = new Set([...(a.categories ?? []), ...(b.categories ?? [])].map((c) => c.name));
  const size = (s: Scan, name: string) =>
    s.policy == null ? null : (s.categories?.find((c) => c.name === name)?.bytes ?? '0');
  return (
    <>
      <HistoryPlot scans={scans} from={a.id} to={b.id} />
      <section className="storage-history-comparison" aria-label="Scan comparison">
        <h2>Scan comparison</h2>
        <div className="storage-file-controls">
          {select('From scan', a, setFrom)}
          {mac && (
            <Button
              aria-label="Swap scans"
              title="Swap scans"
              disabled={a.id === b.id}
              onClick={() => {
                setFrom(b.id);
                setTo(a.id);
              }}
            >
              <Icon name="swap" />
            </Button>
          )}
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
                Coverage may differ. Check partial scans, exclusions and older accounting rules
                before interpreting changes.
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
      <HistoryEntries scans={scans} from={a.id} to={b.id} />
    </>
  );
}
