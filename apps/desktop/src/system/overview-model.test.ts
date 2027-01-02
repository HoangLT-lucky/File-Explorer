import { expect, it } from 'vitest';
import type { ProcessInventory } from './ProcessTable';
import { hasHostReadings, observations, topApplications } from './overview-model';

const readings = (...values: (number | null)[]) =>
  values.map((value, index) => ({ at: index * 3500, value }));

it('requires three recent, valid, consecutive high host samples', () => {
  const cpu = (...values: (number | null)[]) => observations({}, readings(...values), 3000)[0];
  expect(cpu(99)?.elevated).toBe(false);
  expect(cpu(85, 90, 100)?.elevated).toBe(true);
  expect(cpu(85, 90, 100, 84.9)?.elevated).toBe(false);
  expect(cpu(85, 90, null, 100)?.elevated).toBe(false);
  expect(cpu(85, 90, 101)).toBeUndefined();
  expect(cpu(85, 90, null)).toBeUndefined();
  expect(cpu(0)?.evidence).toContain('0.0%');
  expect(cpu(100, ...Array(10).fill(20))?.evidence).toBe('CPU peak · 20.0% in 10 samples');
  for (const at of [3499, 3500, 9501, NaN]) {
    const row = observations({}, [...readings(86, 90), { at, value: 98 }], 3000)[0];
    expect(row?.elevated).not.toBe(true);
  }
});

it('uses only reported pressure and prioritizes elevated readings', () => {
  expect(observations({ memoryFree: '0', swapUsed: '90000' }, [], 3000)).toEqual([]);
  expect(
    observations(
      { memoryPressure: 'normal', thermalState: 'serious' },
      readings(92, 99, 86),
      3000,
    ).map((note) => note.metric),
  ).toEqual(['thermal', 'cpu', 'memory']);
  expect(
    observations({ memoryPressure: 'critical', thermalState: 'critical' }, [], 3000).map(
      (note) => note.elevated,
    ),
  ).toEqual([true, true]);
});

it('ranks three exact matches, keeps partial sums and zero, and excludes unknown metrics', () => {
  const row = { name: 'Helper', monitorOnlyReason: 'protectionUnknown' as const };
  const sample: ProcessInventory = {
    supported: true,
    complete: false,
    unavailable: 1,
    processes: [
      { ...row, pid: 2, appKey: 'a', appName: 'Editor', cpuPercent: 130 },
      { ...row, pid: 3, appKey: 'a', appName: 'Editor', cpuPercent: 20 },
      { ...row, pid: 4, appKey: 'a', appName: 'Editor' },
      { ...row, pid: 5, appKey: 'b', appName: 'Editor', cpuPercent: 140, residentBytes: '0' },
      { ...row, pid: 6, appKey: 'c', appName: 'Browser', cpuPercent: 10 },
      { ...row, pid: 7, appKey: 'd', appName: 'Maps', cpuPercent: 12 },
      { ...row, pid: 8, name: 'Editor', cpuPercent: 990 },
    ],
  };
  const rows = topApplications(sample, 'cpuPercent');
  expect(rows.map((item) => item.key)).toEqual(['a', 'b', 'd']);
  expect(rows[0]).toMatchObject({ known: 2, count: 3, total: 150 });
  expect(topApplications(sample, 'residentBytes')).toEqual([
    { key: 'b', name: 'Editor', total: 0, known: 1, count: 1 },
  ]);
  expect(topApplications({ ...sample, supported: false }, 'cpuPercent')).toEqual([]);
});

it('bounds the overview at the native process limit', () => {
  const inventory: ProcessInventory = {
    supported: true,
    complete: true,
    unavailable: 0,
    processes: Array.from({ length: 2048 }, (_, i) => ({
      pid: i + 2,
      name: 'Helper',
      appName: 'Editor ' + (i % 512),
      appKey: String(i % 512),
      monitorOnlyReason: 'protectionUnknown',
      cpuPercent: i,
    })),
  };
  expect(topApplications(inventory, 'cpuPercent').map((row) => row.key)).toEqual([
    '511',
    '510',
    '509',
  ]);
});

it('recognizes zero and false readings without counting provider flags as measurements', () => {
  expect(hasHostReadings({})).toBe(false);
  expect(
    hasHostReadings({
      gpuIssue: 'unsupported',
      thermalSupported: false,
      corePercent: [null],
      diskDevices: [],
      cpuPercent: null,
    }),
  ).toBe(false);
  expect(hasHostReadings({ cpuPercent: 0 })).toBe(true);
  expect(hasHostReadings({ corePercent: [null, 0] })).toBe(true);
  expect(hasHostReadings({ batteryPresent: false })).toBe(true);
});

it('handles missing names, partial metrics, overflow and ties at the application cutoff', () => {
  const data: ProcessInventory = {
    supported: true,
    complete: false,
    unavailable: 3,
    processes: [
      ['a', '', 10],
      ['c', 'C', 20],
      ['b', 'B', 20],
      ['z', 'Z', 20],
      ['a', 'A', 10],
      ['a', 'A', null],
      ['huge', 'Overflow', Number.MAX_VALUE],
      ['huge', 'Overflow', Number.MAX_VALUE],
      ['anon', '', 200],
    ].map(([key, name, value], index) => ({
      pid: index + 2,
      name: 'Helper',
      appName: String(name),
      appKey: String(key),
      monitorOnlyReason: 'identityUnknown',
      cpuPercent: typeof value === 'number' ? value : null,
    })),
  };
  expect(topApplications(data, 'cpuPercent')).toEqual([
    { key: 'a', name: 'A', total: 20, count: 3, known: 2 },
    { key: 'b', name: 'B', total: 20, count: 1, known: 1 },
    { key: 'c', name: 'C', total: 20, count: 1, known: 1 },
  ]);
});
