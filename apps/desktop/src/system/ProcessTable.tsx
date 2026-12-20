import { useMemo, useState } from 'react';
import { Button, Icon, SearchField } from '@explorer/ui';
import type { SystemInventoryView } from '@explorer/contracts';
import { formatBytes } from '../features/file-format';

export type ProcessInventory = Extract<SystemInventoryView, { kind: 'processes' }>['data'];
type Process = ProcessInventory['processes'][number];
type Sort = 'cpuPercent' | 'residentBytes' | 'readBytesPerSecond' | 'writeBytesPerSecond';
const pageSize = 40;
const rate = (value: string | null | undefined) =>
  value == null ? '—' : formatBytes(value) + '/s';
const metric = (p: Process, field: Sort) => (p[field] == null ? -1 : Number(p[field]));

export function ProcessTable({
  inventory,
  appKey,
  selected,
  onSelect,
}: {
  inventory: ProcessInventory;
  appKey?: string;
  selected?: Process | undefined;
  onSelect?: (process: Process) => void;
}) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('cpuPercent');
  const [page, setPage] = useState(0);
  const [linkedOnly, setLinkedOnly] = useState(false);
  const filtered = useMemo(
    () =>
      inventory.processes
        .filter(
          (p) =>
            (!appKey || p.appKey === appKey) &&
            (!linkedOnly || p.appKey != null) &&
            (!query ||
              (p.name + ' ' + (p.appName ?? '') + ' ' + p.pid)
                .toLowerCase()
                .includes(query.toLowerCase())),
        )
        .sort((a, b) => metric(b, sort) - metric(a, sort) || a.pid - b.pid),
    [inventory, appKey, linkedOnly, query, sort],
  );
  const currentPage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  if (!inventory.supported)
    return <p className="system-notice">Process metrics are not available on this platform.</p>;
  return (
    <div className={appKey ? 'process-table compact' : 'process-table'}>
      {!appKey && (
        <div className="system-toolbar">
          <SearchField
            label="Filter processes"
            placeholder="Process, application or PID"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
          <label className="process-check">
            <input
              type="checkbox"
              checked={linkedOnly}
              onChange={(e) => {
                setLinkedOnly(e.target.checked);
                setPage(0);
              }}
            />{' '}
            Matched apps only
          </label>
          <select
            aria-label="Sort processes by"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as Sort);
              setPage(0);
            }}
          >
            <option value="cpuPercent">CPU usage</option>
            <option value="residentBytes">Resident RAM</option>
            <option value="readBytesPerSecond">Disk read rate</option>
            <option value="writeBytesPerSecond">Disk write rate</option>
          </select>
        </div>
      )}
      <p className="system-footnote">
        {filtered.length} {appKey ? 'matched' : 'visible'} processes
        {!inventory.complete && ' · Partial sample'}
        {inventory.unavailable > 0 && ` · ${inventory.unavailable} inaccessible or exited`}
      </p>
      {filtered.length ? (
        <div className="process-scroll">
          <table aria-label={appKey ? 'Application processes' : 'System processes'}>
            <thead>
              <tr>
                <th scope="col">Process</th>
                {!appKey && <th scope="col">Application</th>}
                <th scope="col">CPU</th>
                <th scope="col">Resident RAM</th>
                {!appKey && (
                  <>
                    <th scope="col">Disk read</th>
                    <th scope="col">Disk write</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize).map((p) => (
                <tr
                  key={p.instanceId ?? p.pid}
                  data-selected={
                    !!selected &&
                    p.pid === selected.pid &&
                    p.instanceId != null &&
                    p.instanceId === selected.instanceId
                  }
                >
                  <td>
                    {onSelect ? (
                      <button
                        className="process-name-button"
                        aria-label={`Inspect ${p.name}, PID ${p.pid}`}
                        aria-pressed={
                          !!selected &&
                          p.pid === selected.pid &&
                          p.instanceId != null &&
                          p.instanceId === selected.instanceId
                        }
                        onClick={() => onSelect(p)}
                      >
                        <strong title={p.name}>{p.name}</strong>
                      </button>
                    ) : (
                      <strong title={p.name}>{p.name}</strong>
                    )}
                    <small>PID {p.pid}</small>
                  </td>
                  {!appKey && <td title={p.appName ?? undefined}>{p.appName ?? 'Not matched'}</td>}
                  <td>{p.cpuPercent == null ? '—' : p.cpuPercent.toFixed(1) + '%'}</td>
                  <td>{p.residentBytes == null ? '—' : formatBytes(p.residentBytes)}</td>
                  {!appKey && (
                    <>
                      <td>{rate(p.readBytesPerSecond)}</td>
                      <td>{rate(p.writeBytesPerSecond)}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="system-notice">
          {appKey ? 'No accessible process matched this bundle.' : 'No matching processes.'}
        </p>
      )}
      {filtered.length > pageSize && (
        <footer className="system-pages">
          <span>
            {currentPage * pageSize + 1}–{Math.min((currentPage + 1) * pageSize, filtered.length)}{' '}
            of {filtered.length}
          </span>
          <Button disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>
            <Icon name="back" />
            Previous
          </Button>
          <Button
            disabled={(currentPage + 1) * pageSize >= filtered.length}
            onClick={() => setPage(currentPage + 1)}
          >
            Next
            <Icon name="forward" />
          </Button>
        </footer>
      )}
      <p className="system-footnote">
        CPU: 100% = one logical core. Resident RAM can include shared pages.{' '}
        {!appKey && 'Disk rates are OS-reported process I/O, not drive utilization. '}— =
        unavailable.
      </p>
    </div>
  );
}
