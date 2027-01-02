import { useMemo, useState } from 'react';
import { Button, Icon } from '@explorer/ui';
import type { SystemInventoryView } from '@explorer/contracts';
import { formatBytes } from '../features/file-format';

export type ProcessInventory = Extract<SystemInventoryView, { kind: 'processes' }>['data'];
const pageSize = 40;
const rate = (value: string | null | undefined) =>
  value == null ? '—' : formatBytes(value) + '/s';

// Small, embedded application groups keep their existing bounded pagination.
export function ProcessTable({
  inventory,
  appKey,
  showRates = false,
}: {
  inventory: ProcessInventory;
  appKey: string;
  showRates?: boolean;
}) {
  const [page, setPage] = useState(0);
  const filtered = useMemo(
    () =>
      inventory.processes
        .filter((p) => p.appKey === appKey)
        .sort((a, b) => (b.cpuPercent ?? -1) - (a.cpuPercent ?? -1) || a.pid - b.pid),
    [inventory, appKey],
  );
  const currentPage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  if (!inventory.supported)
    return <p className="system-notice">Process metrics are not available on this platform.</p>;
  return (
    <div className="process-table compact">
      <p className="system-footnote">
        {filtered.length} matched {filtered.length === 1 ? 'process' : 'processes'}
        {!inventory.complete && ' · Partial sample'}
        {inventory.unavailable > 0 && ` · ${inventory.unavailable} inaccessible or exited`}
      </p>
      {filtered.length ? (
        <div className="process-scroll">
          <table aria-label="Application processes">
            <thead>
              <tr>
                <th scope="col">Process</th>
                <th scope="col">CPU</th>
                <th scope="col">Resident RAM</th>
                {showRates && <th scope="col">Read / Write</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize).map((p) => (
                <tr key={p.instanceId ?? p.pid}>
                  <td>
                    <strong title={p.name}>{p.name}</strong>
                    <small>PID {p.pid}</small>
                  </td>
                  <td>{p.cpuPercent == null ? '—' : p.cpuPercent.toFixed(1) + '%'}</td>
                  <td>{p.residentBytes == null ? '—' : formatBytes(p.residentBytes)}</td>
                  {showRates && (
                    <td>
                      <span>{rate(p.readBytesPerSecond)}</span>
                      <small>{rate(p.writeBytesPerSecond)}</small>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="system-notice">No accessible process matched this bundle.</p>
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
        {showRates && 'Disk rates measure process I/O across drives. '}— = unavailable.
      </p>
    </div>
  );
}
