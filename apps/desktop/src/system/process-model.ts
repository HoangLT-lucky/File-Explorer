import type { ProcessInventory } from './ProcessTable';
import { appendPoint, numberValue } from './monitor-model';
import type { ChartPoint } from '@explorer/ui';

export type Process = ProcessInventory['processes'][number];
type History = Record<'cpu' | 'memory' | 'read' | 'write', ChartPoint[]>;
export type ProcessSelection = {
  last: Process;
  at: number;
  status: 'observed' | 'notObserved' | 'replaced' | 'gap' | 'unverified';
  history: History;
};
function historySample(history: History, at: number, p?: Process): History {
  return {
    cpu: appendPoint(history.cpu, at, numberValue(p?.cpuPercent)),
    memory: appendPoint(history.memory, at, numberValue(p?.residentBytes)),
    read: appendPoint(history.read, at, numberValue(p?.readBytesPerSecond)),
    write: appendPoint(history.write, at, numberValue(p?.writeBytesPerSecond)),
  };
}
export function selectProcess(p: Process, at: number): ProcessSelection {
  return {
    last: p,
    at,
    status: 'observed',
    history: historySample({ cpu: [], memory: [], read: [], write: [] }, at, p),
  };
}
export function updateProcess(
  previous: ProcessSelection | undefined,
  at: number,
  inventory?: ProcessInventory,
): ProcessSelection | undefined {
  if (!previous || previous.status === 'replaced' || previous.status === 'unverified')
    return previous;
  const candidate = inventory?.supported
    ? inventory.processes.find((p) => p.pid === previous.last.pid)
    : undefined;
  if (candidate && previous.last.instanceId && candidate.instanceId === previous.last.instanceId) {
    return {
      last: candidate,
      at,
      status: 'observed',
      history: historySample(previous.history, at, candidate),
    };
  }
  const status = !inventory?.supported
    ? 'gap'
    : !previous.last.instanceId || (candidate && !candidate.instanceId)
      ? 'unverified'
      : candidate
        ? 'replaced'
        : 'notObserved';
  return { ...previous, status, history: historySample(previous.history, at) };
}
