import { formatBytes } from '../features/file-format';
import {
  monitorReasons,
  photoProfile,
  quitReviewKey,
  systemProtected,
  type Process,
} from './process-model';

export const statuses = {
  starting: 'Starting',
  runnable: 'Runnable',
  sleeping: 'Sleeping',
  stopped: 'Stopped',
  zombie: 'Zombie',
} satisfies Record<NonNullable<Process['status']>, string>;
const owners = {
  currentUser: 'Current user',
  otherUser: 'Other user',
  privileged: 'Privileged',
} satisfies Record<NonNullable<Process['owner']>, string>;

export const columns = [
  ['name', 'Process', 140],
  ['pid', 'PID', 65],
  ['cpuPercent', 'CPU', 76],
  ['residentBytes', 'Resident RAM', 121],
  ['status', 'Status', 92],
  ['monitorOnlyReason', 'Safety', 184],
  ['readBytesPerSecond', 'Disk read', 112],
  ['writeBytesPerSecond', 'Disk write', 112],
  ['appName', 'Application', 160],
  ['owner', 'Owner', 120],
  ['parentPid', 'Parent PID', 108],
  ['threadCount', 'Threads', 94],
  ['cpuTimeMs', 'CPU time', 120],
  ['startedUnixMs', 'Started', 188],
] as const;
export type Column = (typeof columns)[number][0];
export type Sort = { key: Column; direction: 'ascending' | 'descending' };
export const defaultColumns: Column[] = [
  'name',
  'pid',
  'cpuPercent',
  'residentBytes',
  'status',
  'monitorOnlyReason',
  'readBytesPerSecond',
  'writeBytesPerSecond',
];
export const defaultSort: Sort = { key: 'cpuPercent', direction: 'descending' };
export function initialSort(key: Column): Sort {
  return {
    key,
    direction: [
      'name',
      'pid',
      'appName',
      'owner',
      'parentPid',
      'status',
      'monitorOnlyReason',
    ].includes(key)
      ? 'ascending'
      : 'descending',
  };
}
export function cellText(p: Process, key: Column): string {
  const raw = p[key];
  if (raw == null) return '—';
  switch (key) {
    case 'monitorOnlyReason':
      if (photoProfile(p)) return 'Photo & video app';
      return quitReviewKey(p) ? 'Quit review available' : monitorReasons[p.monitorOnlyReason];
    case 'owner':
      return owners[p.owner!];
    case 'status':
      return statuses[p.status!];
    case 'cpuPercent':
      return p.cpuPercent!.toFixed(1) + '%';
    case 'residentBytes':
      return formatBytes(p.residentBytes);
    case 'writeBytesPerSecond':
    case 'readBytesPerSecond':
      return formatBytes(p[key]) + '/s';
    case 'startedUnixMs': {
      const start = new Date(Number(raw));
      return Number.isFinite(start.getTime()) ? start.toLocaleString() : '—';
    }
    case 'cpuTimeMs': {
      const ms = Number(raw);
      if (!Number.isSafeInteger(ms) || ms < 0) return '—';
      const seconds = Math.floor(ms / 1000);
      const two = (n: number) => String(n).padStart(2, '0');
      return (
        Math.floor(seconds / 3600) +
        ':' +
        two(Math.floor(seconds / 60) % 60) +
        ':' +
        two(seconds % 60) +
        '.' +
        String(ms % 1000).padStart(3, '0')
      );
    }
    default:
      return String(raw);
  }
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
function sortValue(p: Process, key: Column) {
  const raw = p[key];
  if (raw == null) return null;
  switch (key) {
    case 'monitorOnlyReason':
    case 'status':
    case 'owner':
      return cellText(p, key);
    case 'cpuTimeMs':
    case 'startedUnixMs':
    case 'residentBytes':
    case 'readBytesPerSecond':
    case 'writeBytesPerSecond':
      // Keep decimal wire counters exact above Number.MAX_SAFE_INTEGER.
      return /^\d+$/.test(String(raw)) ? BigInt(raw) : null;
    default:
      return raw;
  }
}

export type Filters = { query: string; linkedOnly: boolean; status: string; reason: string };
export const emptyFilters: Filters = { query: '', linkedOnly: false, status: '', reason: '' };
function matchesSafety(p: Process, reason: string) {
  if (!reason) return true;
  if (reason === 'protected') return systemProtected(p);
  if (photoProfile(p)) return reason === 'creative';
  return (quitReviewKey(p) ? 'quitReview' : p.monitorOnlyReason) === reason;
}
export function processRows(processes: Process[], filters: Filters, sort: Sort) {
  const q = filters.query.trim().toLowerCase();
  const direction = sort.direction === 'ascending' ? 1 : -1;
  return processes
    .filter(
      (p) =>
        (!filters.linkedOnly || !!p.appKey) &&
        (!filters.status || (p.status ?? 'unknown') === filters.status) &&
        matchesSafety(p, filters.reason) &&
        (!q || (p.name + ' ' + (p.appName ?? '') + ' ' + p.pid).toLowerCase().includes(q)),
    )
    .map((p) => ({ p, value: sortValue(p, sort.key) }))
    .sort((a, b) => {
      if (a.value == null || b.value == null)
        return Number(a.value == null) - Number(b.value == null) || a.p.pid - b.p.pid;
      const diff =
        typeof a.value === 'string' && typeof b.value === 'string'
          ? collator.compare(a.value, b.value)
          : a.value < b.value
            ? -1
            : a.value > b.value
              ? 1
              : 0;
      return direction * diff || a.p.pid - b.p.pid;
    })
    .map((row) => row.p);
}
