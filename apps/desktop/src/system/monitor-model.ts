import type { ChartPoint } from '@explorer/ui';
import type { SystemInventoryView } from '@explorer/contracts';

type ProcessInventory = Extract<SystemInventoryView, { kind: 'processes' }>['data'];
type Process = ProcessInventory['processes'][number];
export const HISTORY_LIMIT = 60;
export const numberValue = (value: string | number | null | undefined): number | null => {
  if (value == null || (typeof value === 'string' && !/^\d+$/.test(value))) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
};

export function appendPoint(history: readonly ChartPoint[], at: number, value: number | null) {
  return [...history.slice(-(HISTORY_LIMIT - 1)), { at, value: numberValue(value) }];
}

type DiskField = 'readBytesPerSecond' | 'writeBytesPerSecond';
export function observedRate(inventory: ProcessInventory | undefined, key: DiskField) {
  let total = 0;
  let known = 0;
  const processes = inventory?.supported ? inventory.processes : [];
  for (const p of processes) {
    const value = numberValue(p[key]);
    if (value == null) continue;
    total += value;
    known++;
  }
  return { value: known && Number.isFinite(total) ? total : null, known, count: processes.length };
}
export function topProcesses(
  inventory: ProcessInventory | undefined,
  field: 'cpuPercent' | 'residentBytes',
  limit = 5,
) {
  if (!inventory?.supported) return [];
  return inventory.processes
    .map((process: Process) => ({ process, value: numberValue(process[field]) }))
    .filter((p): p is { process: Process; value: number } => p.value != null)
    .sort((a, b) => b.value - a.value || a.process.pid - b.process.pid)
    .slice(0, limit);
}

type HostSample = Extract<SystemInventoryView, { kind: 'resources' }>['data'];
export type HostHistory = Record<
  'cpu' | 'available' | 'free' | 'receive' | 'send' | 'battery' | 'gpu',
  ChartPoint[]
>;
export const emptyHostHistory: HostHistory = {
  cpu: [],
  available: [],
  free: [],
  receive: [],
  send: [],
  battery: [],
  gpu: [],
};
export function validGpu(sample: HostSample | undefined) {
  const value = numberValue(sample?.gpuPercent);
  return value != null && value <= 100 ? value : null;
}
export function validBattery(sample: HostSample | undefined) {
  const value = numberValue(sample?.batteryPercent);
  return sample?.batteryPresent === true && value != null && value <= 100 ? value : null;
}
export function appendHostSample(old: HostHistory, at: number, sample?: HostSample): HostHistory {
  return {
    cpu: appendPoint(old.cpu, at, numberValue(sample?.cpuPercent)),
    available: appendPoint(old.available, at, numberValue(sample?.memoryAvailable)),
    free: appendPoint(old.free, at, numberValue(sample?.memoryFree)),
    receive: appendPoint(old.receive, at, numberValue(sample?.networkReceiveBytesPerSecond)),
    send: appendPoint(old.send, at, numberValue(sample?.networkSendBytesPerSecond)),
    battery: appendPoint(old.battery, at, validBattery(sample)),
    gpu: appendPoint(old.gpu, at, validGpu(sample)),
  };
}
