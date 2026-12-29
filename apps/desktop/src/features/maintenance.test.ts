import { isPrimaryWindow } from '../gateway';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  alertFor,
  checkSchedule,
  defaults,
  quiet,
  read,
  save,
  snapshot,
  targets,
} from './maintenance';
import { volumeKey, type MountedVolume } from './volume-model';

const { loadVolumes, storageUsage } = vi.hoisted(() => ({
  loadVolumes: vi.fn(),
  storageUsage: vi.fn(),
}));
vi.mock('../gateway', () => ({ isPrimaryWindow: vi.fn(), loadVolumes, storageUsage }));
const volume: MountedVolume = {
  mount: { Unix: [47] },
  label: 'Main',
  kind: 'Internal',
  mountIdentity: '2:3',
  filesystem: 'APFS',
  total: '1000',
  used: '950',
  available: '50',
  capacityError: false,
};
const schedule = { ...defaults, target: volumeKey(volume), next: 1, status: 'Waiting' };
const notify = vi.fn();
const tick = (busy = false, idle = 300000) =>
  checkSchedule(
    () => busy,
    () => Date.now() - idle,
    notify,
  );
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 0, 1, 12));
  vi.stubGlobal('navigator', {
    locks: {
      request: (_key: string, _options: unknown, run: (lock: object) => Promise<void>) => run({}),
    },
  });
  loadVolumes.mockResolvedValue({ volumes: [volume] });
  save(schedule);
});
afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.resetAllMocks();
});
it('applies local quiet hours with inclusive start and exclusive end', () => {
  for (const [start, end, hours] of [
    ['22:00', '07:00', [22, 23, 0, 1, 2, 3, 4, 5, 6]],
    ['09:00', '11:00', [9, 10]],
  ] as const) {
    for (let h = 0; h < 24; h++)
      expect(quiet({ ...defaults, start, end }, new Date(2026, 0, 1, h))).toBe(
        hours.some((n) => n === h),
      );
  }
});
it('skips disabled, malformed, conflicting, busy, active and quiet periods before inventory', async () => {
  save(null);
  await tick();
  expect(read('{')).toBeNull();
  expect(read(JSON.stringify({ ...schedule, end: schedule.start }))).toBeNull();
  expect(read(JSON.stringify({ ...schedule, days: 0 }))).toBeNull();
  save(schedule);
  await tick(true);
  await tick(false, 299999);
  vi.setSystemTime(new Date(2026, 0, 1, 23));
  await tick();
  expect(loadVolumes).not.toHaveBeenCalled();
  expect(notify).not.toHaveBeenCalled();
});
it('issues one conservative scan per interval with a fresh mount and current exclusions', async () => {
  localStorage.setItem('storage:excluded', 'Cache\nTrash');
  await tick();
  await tick();
  expect(storageUsage).toHaveBeenCalledExactlyOnceWith(volume.mount, {
    expectedRootIdentity: '2:3',
    conservative: true,
    exclusions: ['Cache', 'Trash'],
  });
  expect(notify).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(15 * 86400000);
  await tick();
  await tick();
  expect(storageUsage).toHaveBeenCalledTimes(2);
});
it('does not scan stale, external, technical or unidentified volumes', async () => {
  expect(
    targets([
      { ...volume, kind: 'External' },
      { ...volume, mountIdentity: null },
      { ...volume, mount: { Unix: Array.from(new TextEncoder().encode('/System/Volumes/VM')) } },
    ]),
  ).toEqual([]);
  loadVolumes.mockResolvedValue({ volumes: [{ ...volume, mountIdentity: '3:4' }] });
  await tick();
  await tick();
  expect(loadVolumes).toHaveBeenCalledTimes(1);
  expect(storageUsage).not.toHaveBeenCalled();
  expect(notify).not.toHaveBeenCalled();
});
it('rechecks opt-in and quiet hours after awaiting inventory', async () => {
  loadVolumes.mockImplementationOnce(() => {
    save(null);
    return { volumes: [volume] };
  });
  await tick();
  save(schedule);
  loadVolumes.mockImplementationOnce(() => {
    vi.setSystemTime(new Date(2026, 0, 1, 22));
    return { volumes: [volume] };
  });
  await tick();
  expect(storageUsage).not.toHaveBeenCalled();
  expect(notify).not.toHaveBeenCalled();
});
it('fails closed on corrupt exclusions and does not replay ambiguous IPC failures', async () => {
  localStorage.setItem('storage:excluded', '..');
  await tick();
  expect(storageUsage).not.toHaveBeenCalled();
  localStorage.removeItem('storage:excluded');
  vi.advanceTimersByTime(900000);
  storageUsage.mockRejectedValueOnce(new Error());
  await tick();
  await tick();
  expect(storageUsage).toHaveBeenCalledTimes(1);
  expect(read(snapshot())?.status).toMatch(/could not confirm/i);
});
it('compares exact available bytes and suppresses invalid, equal or disabled thresholds', () => {
  expect(alertFor(volume, 0)).toBeUndefined();
  expect(alertFor(volume, 5)).toBeUndefined();
  expect(alertFor({ ...volume, capacityError: true }, 10)).toBeUndefined();
  expect(alertFor({ ...volume, available: null }, 10)).toBeUndefined();
  expect(
    alertFor({ ...volume, total: '10000000000000000000', available: '999999999999999999' }, 10),
  ).toContain('Low space');
});
it('leaves a busy cross-window lock alone and limits the fallback to the primary window', async () => {
  vi.stubGlobal('navigator', {
    locks: {
      request: (_key: string, _options: unknown, run: (lock: null) => Promise<void>) => run(null),
    },
  });
  await tick();
  vi.stubGlobal('navigator', {});
  vi.mocked(isPrimaryWindow).mockReturnValue(false);
  await tick();
  expect(loadVolumes).not.toHaveBeenCalled();
  vi.mocked(isPrimaryWindow).mockReturnValue(true);
  await Promise.all([tick(), tick()]);
  expect(storageUsage).toHaveBeenCalledTimes(1);
});
