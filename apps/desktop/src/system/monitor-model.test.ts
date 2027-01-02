import { expect, it } from 'vitest';
import {
  appendPoint,
  numberValue,
  observedRate,
  topProcesses,
  coreHistory,
  cpuMetrics,
  topHostShares,
  appendHostSample,
  emptyHostHistory,
} from './monitor-model';

import type { ProcessInventory } from './ProcessTable';

const inventory: ProcessInventory = {
  supported: true,
  complete: false,
  unavailable: 1,
  processes: [
    {
      pid: 1,
      monitorOnlyReason: 'critical',
      name: 'One',
      cpuPercent: 150,
      readBytesPerSecond: '20',
    },
    {
      pid: 2,
      monitorOnlyReason: 'identityUnknown',
      name: 'Two',
      cpuPercent: 0,
      readBytesPerSecond: '0',
    },
    { pid: 3, monitorOnlyReason: 'identityUnknown', name: 'Three', residentBytes: '100' },
  ],
};
it('retains zero, rejects missing and malformed data, and bounds history', () => {
  expect([undefined, null, '', '-1', 'NaN', Infinity, -1].map(numberValue)).toEqual(
    Array(7).fill(null),
  );
  expect(numberValue('0')).toBe(0);
  let points: ReturnType<typeof appendPoint> = [];
  for (let i = 0; i < 70; i++) points = appendPoint(points, i, i);
  expect(points).toHaveLength(60);
  expect(points[0]).toEqual({ at: 10, value: 10 });
  expect(appendPoint(points, 70, null).at(-1)?.value).toBeNull();
});
it('distinguishes partial rates and unavailable rates; preserves multi-core CPU', () => {
  expect(observedRate(inventory, 'readBytesPerSecond')).toEqual({ value: 20, known: 2, count: 3 });
  expect(observedRate(inventory, 'writeBytesPerSecond')).toEqual({
    value: null,
    known: 0,
    count: 3,
  });
  expect(observedRate(undefined, 'readBytesPerSecond').value).toBeNull();
  expect(topProcesses(inventory, 'cpuPercent').map((row) => row.value)).toEqual([150, 0]);
  expect(topProcesses(inventory, 'residentBytes').map((row) => row.value)).toEqual([100]);
});

it('keeps bounded device-specific history and prevents reconnect identity mixups', () => {
  let history = appendHostSample(emptyHostHistory, 1, {
    diskDevices: [{ id: 'one', name: 'disk0', readBytesPerSecond: '100' }],
  });
  history = appendHostSample(history, 2);
  expect(history.devices.one?.read.at(-1)?.value).toBeNull();
  history = appendHostSample(history, 3, {
    diskDevices: [{ id: 'two', name: 'disk0', readBytesPerSecond: '0' }],
  });
  expect(history.devices.one).toBeUndefined();
  expect(history.devices.two?.read).toEqual([{ at: 3, value: 0 }]);
});

it('keeps host percentages independent of per-process units and hides inconsistent splits', () => {
  expect(cpuMetrics({ cpuPercent: 0, cpuUserPercent: 0, cpuSystemPercent: 0 })).toEqual({
    busy: 0,
    user: 0,
    system: 0,
    idle: 100,
  });
  expect(cpuMetrics({ cpuPercent: 100, cpuUserPercent: 99.9, cpuSystemPercent: 0.1 })).toEqual({
    busy: 100,
    user: 99.9,
    system: 0.1,
    idle: 0,
  });
  expect(cpuMetrics({ cpuPercent: 25, cpuUserPercent: 10, cpuSystemPercent: 20 })).toEqual({
    busy: 25,
    user: null,
    system: null,
    idle: 75,
  });
  expect(cpuMetrics({ cpuPercent: 110 })).toEqual({
    busy: null,
    user: null,
    system: null,
    idle: null,
  });
  const history = appendHostSample(emptyHostHistory, 10, {
    cpuPercent: 150,
    corePercent: [101, -1, 0, 100],
  });
  expect(history.cpu[0]?.value).toBeNull();
  expect(history.cores[0]?.values).toEqual([null, null, 0, 100]);
  expect(topHostShares(inventory, 4).map((p) => p.value)).toEqual([37.5, 0]);
  expect(topHostShares(inventory, 1).map((p) => p.value)).toEqual([0]);
  expect(inventory.processes[0]?.cpuPercent).toBe(150);
  for (const count of [undefined, 0, 1.5, 257, NaN])
    expect(topHostShares(inventory, count)).toEqual([]);
});

it('keeps missing intervals as gaps and resets logical CPU histories on a count change', () => {
  const first = {
    cpuPercent: 50,
    cpuUserPercent: 30,
    cpuSystemPercent: 20,
    corePercent: [null, 0],
  };
  let history = appendHostSample(emptyHostHistory, 1, first);
  history = appendHostSample(history, 2);
  history = appendHostSample(history, 3, { ...first, corePercent: [90, 60] });
  expect(coreHistory(history, 0).map((p) => p.value)).toEqual([null, null, 90]);
  expect(coreHistory(history, 1).map((p) => p.value)).toEqual([0, null, 60]);
  expect(history.cpuUser.map((p) => p.value)).toEqual([30, null, 30]);
  expect(history.cpuSystem.map((p) => p.value)).toEqual([20, null, 20]);
  history = appendHostSample(history, 4, { corePercent: [0] });
  expect(coreHistory(history, 0)).toEqual([{ at: 4, value: 0 }]);
  expect(history.cpuUser.at(-1)?.value).toBeNull();
  expect(appendHostSample(history, 5, {}).cores).toEqual([]);
});

it('bounds core history by both logical CPU count and sampling depth', () => {
  const source = Array<number>(256).fill(42);
  let history = emptyHostHistory;
  for (let at = 1; at <= 100; at++)
    history = appendHostSample(history, at, { corePercent: source });
  source[255] = 100;
  expect(history.cores).toHaveLength(60);
  expect(coreHistory(history, 255)[0]).toEqual({ at: 41, value: 42 });
  expect(appendHostSample(history, 101, { corePercent: [...source, 0] }).cores).toEqual([]);
});

it('keeps the top five with deterministic ties and excludes impossible host shares before ranking', () => {
  const data: ProcessInventory = {
    ...inventory,
    processes: Array.from({ length: 2048 }, (_, i) => ({
      name: 'Worker',
      pid: 2049 - i,
      monitorOnlyReason: 'identityUnknown',
      cpuPercent: i % 11 === 0 ? null : (i * 217) % 701,
      residentBytes: i % 13 === 0 ? 'invalid' : String((i * 499) % 101),
    })),
  };
  const original = data.processes.slice();
  for (const field of ['cpuPercent', 'residentBytes'] as const) {
    const expected = original
      .flatMap((process) => {
        const value = numberValue(process[field]);
        return value == null ? [] : [{ process, value }];
      })
      .sort((a, b) => b.value - a.value || a.process.pid - b.process.pid);
    for (const limit of [0, 1, 5, 12, 2048])
      expect(topProcesses(data, field, limit)).toEqual(expected.slice(0, limit));
    if (field === 'cpuPercent') {
      const shares = expected
        .filter((row) => row.value <= 400)
        .slice(0, 5)
        .map((row) => ({ ...row, value: row.value / 4 }));
      expect(topHostShares(data, 4)).toEqual(shares);
    }
  }
  expect(data.processes).toEqual(original);
});
