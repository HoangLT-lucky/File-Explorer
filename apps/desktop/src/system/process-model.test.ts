import { expect, it } from 'vitest';
import { selectProcess, updateProcess, type Process } from './process-model';
const process: Process = {
  pid: 8,
  monitorOnlyReason: 'identityUnknown',
  instanceId: '8:1:0',
  name: 'Worker',
  cpuPercent: 135,
  residentBytes: '1000',
  readBytesPerSecond: '0',
};
const inventory = (processes: Process[]) => ({
  supported: true,
  complete: false,
  unavailable: 1,
  processes,
});
it('preserves history across samples and gaps only for the same process instance', () => {
  let state = selectProcess(process, 1);
  state = updateProcess(state, 2, inventory([]))!;
  expect(state.status).toBe('notObserved');
  expect(state.history.cpu.at(-1)?.value).toBeNull();
  expect(state.last.cpuPercent).toBe(135);
  state = updateProcess(state, 3, inventory([{ ...process, cpuPercent: 0 }]))!;
  expect(state.status).toBe('observed');
  expect(state.history.cpu.map((p) => p.value)).toEqual([135, null, 0]);
  state = updateProcess(state, 4)!;
  expect(state.status).toBe('gap');
  expect(state.history.read.at(-1)?.value).toBeNull();
});
it('permanently stops following reused PIDs or unidentified instances', () => {
  const state = selectProcess(process, 1);
  const replaced = updateProcess(
    state,
    2,
    inventory([{ ...process, instanceId: '8:2:0', cpuPercent: 999 }]),
  )!;
  expect(replaced.status).toBe('replaced');
  expect(replaced.last.cpuPercent).toBe(135);
  expect(updateProcess(replaced, 3, inventory([process]))).toBe(replaced);
  const unknown = updateProcess(
    selectProcess({ pid: 8, monitorOnlyReason: 'identityUnknown', name: 'Worker' }, 1),
    2,
    inventory([process]),
  )!;
  expect(unknown.status).toBe('unverified');
  expect(unknown.history.cpu.at(-1)?.value).toBeNull();
});
it('retains at most 60 readings of each metric with no allocation per other process', () => {
  let state = selectProcess(process, 0);
  for (let i = 1; i < 200; i++) state = updateProcess(state, i, inventory([process]))!;
  expect(Object.values(state.history).map((h) => h.length)).toEqual([60, 60, 60, 60]);
  expect(state.history.cpu[0]?.at).toBe(140);
  expect(state.history.write.at(-1)?.value).toBeNull();
});
