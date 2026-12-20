import { expect, it } from 'vitest';
import {
  emptyActivity,
  groupProcesses,
  recordActivity,
  selectApp,
  gapActivity,
} from './application-model';
import type { ProcessInventory } from './ProcessTable';
const sample: ProcessInventory = {
  supported: true,
  complete: false,
  unavailable: 2,
  processes: [
    {
      pid: 1,
      name: 'A',
      appKey: 'a',
      cpuPercent: 80,
      residentBytes: '1000',
      readBytesPerSecond: '0',
    },
    {
      pid: 2,
      name: 'A helper',
      appKey: 'a',
      cpuPercent: 50,
      residentBytes: '2000',
      readBytesPerSecond: '100',
    },
    { pid: 3, name: 'B', appKey: 'b', cpuPercent: 3, residentBytes: '500' },
    { pid: 4, name: 'A', cpuPercent: 999, residentBytes: '9999' },
  ],
};
it('groups exact app keys and does not infer a match by name', () => {
  const groups = groupProcesses(sample);
  expect(groups.size).toBe(2);
  expect(groups.get('a')).toEqual({
    count: 2,
    metrics: {
      cpuPercent: { total: 130, known: 2 },
      residentBytes: { total: 3000, known: 2 },
      readBytesPerSecond: { total: 100, known: 2 },
      writeBytesPerSecond: { total: null, known: 0 },
    },
  });
});
it('keeps partial metrics out of trend history but exposes known sums', () => {
  const incomplete = {
    ...sample,
    processes: sample.processes.map((p) => (p.pid === 2 ? { ...p, cpuPercent: null } : p)),
  };
  const state = recordActivity(selectApp(emptyActivity(), 'a'), 1, incomplete);
  expect(state.groups.get('a')?.metrics.cpuPercent).toEqual({ total: 80, known: 1 });
  expect(state.history.cpuPercent[0]?.value).toBeNull();
  expect(state.history.residentBytes[0]?.value).toBe(3000);
});
it('bounds history, separates app selection, and treats missing app as unavailable', () => {
  let state = selectApp(emptyActivity(), 'a');
  for (let i = 0; i < 100; i++) state = recordActivity(state, i, sample);
  expect(state.history.cpuPercent).toHaveLength(60);
  state = gapActivity(state, 100);
  expect(state.history.cpuPercent.at(-1)?.value).toBeNull();
  state = selectApp(state, 'b');
  expect(state.history.cpuPercent).toEqual([{ at: 99, value: 3 }]);
  state = recordActivity(state, 101, { ...sample, processes: [] });
  expect(state.history.cpuPercent.at(-1)?.value).toBeNull();
  expect(state.groups.has('b')).toBe(false);
});
