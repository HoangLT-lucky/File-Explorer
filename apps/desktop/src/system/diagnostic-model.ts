import type { SystemInventoryView } from '@explorer/contracts';
import type { Process } from './process-model';

export type Diagnostics = Extract<SystemInventoryView, { kind: 'diagnostics' }>['data'];

// Match only direct links within this capture. A PID can be recycled, and
// process samples can be incomplete or contain ambiguous parent references.
export function relatives(rows: Process[], selected: Process) {
  const ids = new Map<number, Process | null>();
  for (const row of rows) ids.set(row.pid, ids.has(row.pid) ? null : row);
  const linked = (parent: Process, child: Process) =>
    parent.pid > 0 &&
    parent !== child &&
    ids.get(parent.pid) === parent &&
    ids.get(child.pid) === child &&
    child.parentPid === parent.pid &&
    parent.parentPid !== child.pid &&
    (parent.startedUnixMs == null ||
      child.startedUnixMs == null ||
      Number(parent.startedUnixMs) <= Number(child.startedUnixMs));
  const parent = selected.parentPid == null ? null : ids.get(selected.parentPid);
  return {
    parent: parent && linked(parent, selected) ? parent : null,
    children: rows.filter((row) => linked(selected, row)),
  };
}

// Construct the export from scratch. Never include text from process, file,
// device, error or query fields, even if the host adds fields in the future.
const count = (n: unknown) =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : null;
const percent = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null);
const bytes = (n: unknown) =>
  typeof n === 'string' && /^(0|[1-9]\d{0,19})$/.test(n) && BigInt(n) <= 18446744073709551615n
    ? n
    : null;
export function redactedReport({ host, inventory }: Diagnostics, selected?: Process) {
  const process =
    inventory.supported && selected && inventory.processes.includes(selected) ? selected : null;
  return JSON.stringify(
    {
      version: 1,
      host: {
        cpuPercent: percent(host.cpuPercent),
        memoryTotal: bytes(host.memoryTotal),
        memoryAvailable: bytes(host.memoryAvailable),
        swapUsed: bytes(host.swapUsed),
        gpuPercent: percent(host.gpuPercent),
        networkReceiveBytesPerSecond: bytes(host.networkReceiveBytesPerSecond),
        networkSendBytesPerSecond: bytes(host.networkSendBytesPerSecond),
      },
      processes: inventory.supported
        ? {
            complete: inventory.complete === true,
            observed: inventory.processes.length,
            unavailable: count(inventory.unavailable),
          }
        : null,
      selectedProcess: process
        ? {
            cpuPercent: percent(process.cpuPercent),
            residentBytes: bytes(process.residentBytes),
            readBytesPerSecond: bytes(process.readBytesPerSecond),
            writeBytesPerSecond: bytes(process.writeBytesPerSecond),
            threadCount: count(process.threadCount),
          }
        : null,
    },
    null,
    2,
  );
}
