import { expect, it } from 'vitest';
import {
  appendPoint,
  numberValue,
  observedRate,
  topProcesses,
  appendHostSample,
  emptyHostHistory,
} from './monitor-model';

const inventory = {
  supported: true,
  complete: false,
  unavailable: 1,
  processes: [
    { pid: 1, name: 'One', cpuPercent: 150, readBytesPerSecond: '20' },
    { pid: 2, name: 'Two', cpuPercent: 0, readBytesPerSecond: '0' },
    { pid: 3, name: 'Three', residentBytes: '100' },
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
