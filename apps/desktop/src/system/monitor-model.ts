import { energyReading, gpuReading, networkReading, type EnergyPoint } from './hardware-model';
import { memoryReading, type MemoryPoint } from './memory-model';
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
type ProcessRank = { process: Process; value: number };

// The cards only need five rows. Keep that short list in display order as
// samples arrive, skipping candidates that cannot displace its last entry.
export function topProcesses(
  inventory: ProcessInventory | undefined,
  field: 'cpuPercent' | 'residentBytes',
  limit = 5,
  ceiling = Infinity,
) {
  const rows: ProcessRank[] = [];
  if (!inventory?.supported || limit === 0) return rows;
  // Larger callers should not pay for repeated insertions into a long array.
  const small = Number.isInteger(limit) && limit > 0 && limit <= 5;
  for (const process of inventory.processes) {
    const value = numberValue(process[field]);
    if (value == null || value > ceiling) continue;
    if (!small) {
      rows.push({ process, value });
      continue;
    }
    let index = rows.length;
    while (index > 0) {
      const previous = rows[index - 1]!;
      if (
        previous.value > value ||
        (previous.value === value && previous.process.pid <= process.pid)
      )
        break;
      index--;
    }
    if (index >= limit) continue;
    if (rows.length === limit) rows.pop();
    rows.splice(index, 0, { process, value });
  }
  if (!small)
    return rows.sort((a, b) => b.value - a.value || a.process.pid - b.process.pid).slice(0, limit);
  return rows;
}

export function topHostShares(inventory: ProcessInventory | undefined, cores: number | undefined) {
  if (!cores || !Number.isInteger(cores) || cores > 256 || cores < 1) return [];
  // Exclude impossible rates before selecting leaders so valid rows can move up.
  return topProcesses(inventory, 'cpuPercent', 5, 100 * cores).map(({ process, value }) => ({
    process,
    value: value / cores,
  }));
}

type HostSample = Extract<SystemInventoryView, { kind: 'resources' }>['data'];
export type HostHistory = Record<
  'cpu' | 'cpuUser' | 'cpuSystem' | 'receive' | 'send' | 'battery' | 'gpu',
  ChartPoint[]
> & {
  memory: MemoryPoint[];
  energy: EnergyPoint[];
  cores: { at: number; values: (number | null)[] }[];
  devices: Record<string, { read: ChartPoint[]; write: ChartPoint[] }>;
};
export const emptyHostHistory: HostHistory = {
  cpu: [],
  cpuUser: [],
  cpuSystem: [],
  cores: [],
  memory: [],
  energy: [],
  devices: {},
  receive: [],
  send: [],
  battery: [],
  gpu: [],
};
const percent = (value: number | null | undefined) =>
  value != null && value >= 0 && value <= 100 ? value : null;

export function cpuMetrics(sample?: HostSample) {
  const busy = percent(sample?.cpuPercent);
  const user = percent(sample?.cpuUserPercent);
  const system = percent(sample?.cpuSystemPercent);
  const valid =
    busy != null && user != null && system != null && Math.abs(user + system - busy) < 1e-6;
  return {
    busy,
    user: valid ? user : null,
    system: valid ? system : null,
    idle: busy == null ? null : 100 - busy,
  };
}

export function logicalCpus(sample?: HostSample) {
  const values = sample?.corePercent;
  return values && values.length <= 256 ? values.map(percent) : [];
}

// Store one compact row per host reading. Only the inspected CPU needs chart points.
function appendCores(previous: HostHistory['cores'], at: number, sample?: HostSample) {
  const count = previous.at(-1)?.values.length ?? 0;
  const values = sample ? logicalCpus(sample) : Array<null>(count).fill(null);
  if (!values.length) return [];
  const history = values.length === count ? previous.slice(1 - HISTORY_LIMIT) : [];
  return [...history, { at, values }];
}

export function coreHistory(history: HostHistory, index: number): ChartPoint[] {
  return history.cores.map(({ at, values }) => ({ at, value: values[index] ?? null }));
}

export function appendHostSample(old: HostHistory, at: number, sample?: HostSample): HostHistory {
  const devices: HostHistory['devices'] = Object.create(null);
  if (sample?.diskDevices) {
    for (const device of sample.diskDevices.slice(0, 64)) {
      const previous = old.devices[device.id];
      devices[device.id] = {
        read: appendPoint(previous?.read ?? [], at, numberValue(device.readBytesPerSecond)),
        write: appendPoint(previous?.write ?? [], at, numberValue(device.writeBytesPerSecond)),
      };
    }
  } else if (!sample) {
    for (const [id, previous] of Object.entries(old.devices)) {
      devices[id] = {
        read: appendPoint(previous.read, at, null),
        write: appendPoint(previous.write, at, null),
      };
    }
  }
  const cpu = cpuMetrics(sample);
  const network = networkReading(sample);
  const energy = energyReading(sample);
  return {
    devices,
    energy: [...old.energy.slice(1 - HISTORY_LIMIT), { at, ...energy }],
    memory: [...old.memory.slice(1 - HISTORY_LIMIT), { at, ...memoryReading(sample) }],
    cores: appendCores(old.cores, at, sample),
    cpuUser: appendPoint(old.cpuUser, at, cpu.user),
    cpuSystem: appendPoint(old.cpuSystem, at, cpu.system),
    cpu: appendPoint(old.cpu, at, cpu.busy),
    receive: appendPoint(old.receive, at, network.receive),
    send: appendPoint(old.send, at, network.send),
    battery: appendPoint(old.battery, at, energy.charge),
    gpu: appendPoint(old.gpu, at, gpuReading(sample)),
  };
}
