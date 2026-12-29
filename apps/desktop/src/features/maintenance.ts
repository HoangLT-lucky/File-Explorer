import { isPrimaryWindow, loadVolumes, storageUsage } from '../gateway';
import { parseScanExclusions } from '../settings/scan-preferences';
import { formatBytes } from './file-format';
import {
  isTechnicalMount,
  uniqueVolumes,
  volumeCapacity,
  volumeKey,
  type MountedVolume,
} from './volume-model';

const key = 'explorer.maintenance.v1';
const event = 'maintenance-change';
export const defaults = {
  target: '',
  days: 7,
  threshold: 10,
  quiet: true,
  start: '22:00',
  end: '07:00',
  idle: true,
};
export type Options = typeof defaults;
export type Schedule = Options & { next: number; status: string };
export function targets(volumes?: MountedVolume[]) {
  return uniqueVolumes(volumes).filter(
    (v) => v.kind === 'Internal' && v.mountIdentity && !isTechnicalMount(v),
  );
}
export function valid(s: Options) {
  const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  return (
    typeof s.target === 'string' &&
    !!s.target &&
    [1, 7].includes(s.days) &&
    [0, 5, 10, 20].includes(s.threshold) &&
    typeof s.idle === 'boolean' &&
    typeof s.quiet === 'boolean' &&
    typeof s.start === 'string' &&
    typeof s.end === 'string' &&
    time.test(s.start) &&
    time.test(s.end) &&
    (!s.quiet || s.start !== s.end)
  );
}
export function quiet(s: Options, date: Date) {
  const t =
    String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');
  return s.quiet && (s.start < s.end ? t >= s.start && t < s.end : t >= s.start || t < s.end);
}
export function alertFor(v: MountedVolume, threshold: number) {
  const available = volumeCapacity(v)?.available;
  if (
    !threshold ||
    available == null ||
    BigInt(available) * 100n >= BigInt(v.total!) * BigInt(threshold)
  )
    return;
  return (
    'Low space on ' +
    v.label +
    ' · ' +
    formatBytes(available) +
    ' available (below ' +
    threshold +
    '%). Review Storage.'
  );
}
export function snapshot() {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
export function read(raw: string | null) {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as Schedule;
    return s &&
      valid(s) &&
      Number.isSafeInteger(s.next) &&
      s.next > 0 &&
      s.next <= 8640000000000000 &&
      typeof s.status === 'string'
      ? s
      : null;
  } catch {
    return null;
  }
}
export function save(s: Schedule | null) {
  if (s) localStorage.setItem(key, JSON.stringify(s));
  else localStorage.removeItem(key);
  window.dispatchEvent(new Event(event));
}
export function subscribe(change: () => void) {
  const storage = (e: StorageEvent) => {
    if (e.key === key || e.key === null) change();
  };
  window.addEventListener(event, change);
  window.addEventListener('storage', storage);
  return () => {
    window.removeEventListener(event, change);
    window.removeEventListener('storage', storage);
  };
}

// Some desktop webviews lack Web Locks. Only the single native main window
// may schedule in that case. The snapshot check after discovery still applies.
export function canSchedule() {
  return !!navigator.locks || isPrimaryWindow();
}

export async function checkSchedule(
  busy: () => boolean,
  lastInput: () => number,
  notify: (message: string) => void,
) {
  const raw = snapshot();
  const s = read(raw);
  if (!s) return;
  const ready = () =>
    snapshot() === raw &&
    Date.now() >= s.next &&
    !quiet(s, new Date()) &&
    !busy() &&
    (!s.idle || Date.now() - lastInput() >= 300000);
  if (!ready()) return;
  const run = async () => {
    if (!ready()) return;
    const retry = (status: string) => {
      if (snapshot() === raw) save({ ...s, next: Date.now() + 900000, status });
    };
    let volumes;
    try {
      volumes = await loadVolumes();
    } catch {
      retry('Volume check failed. Will retry.');
      return;
    }
    if (!ready()) return;
    const v = targets(volumes.volumes).find((v) => volumeKey(v) === s.target);
    if (!v || !v.mountIdentity) {
      retry('Volume unavailable or changed. Check your selection.');
      return;
    }
    const { invalid, exclusions } = parseScanExclusions(
      localStorage.getItem('storage:excluded') ?? '',
    );
    if (invalid) {
      retry('Fix invalid scan exclusions to continue.');
      return;
    }
    // Record admission before IPC, so another window or a restart cannot replay it.
    const claim = {
      ...s,
      next: Date.now() + s.days * 86400000,
      status: 'Scan requested. See Activity or Storage History.',
    };
    save(claim);
    const message = alertFor(v, s.threshold);
    if (message) notify(message);
    try {
      await storageUsage(v.mount, {
        expectedRootIdentity: v.mountIdentity,
        conservative: true,
        exclusions,
      });
    } catch {
      if (snapshot() === JSON.stringify(claim))
        save({
          ...claim,
          status: 'Could not confirm scan start. Check Activity before rescheduling.',
        });
    }
  };
  if (navigator.locks) {
    await navigator.locks.request(key, { ifAvailable: true }, async (lock) => {
      if (lock) await run();
    });
  } else if (isPrimaryWindow()) await run();
}
