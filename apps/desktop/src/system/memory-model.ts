import type { HostSample } from './overview-model';

// Each observation has its own scale check. Queue, backing and cache counts overlap.
export const memoryCounters = [
  ['memoryAvailable', 'Available memory'],
  ['memoryActive', 'Active pages'],
  ['memoryFree', 'Free pages'],
  ['memoryInactive', 'Inactive pages'],
  ['memoryWired', 'Wired pages'],
  ['memoryCompressed', 'Compressed physical pages'],
  ['memoryFileBacked', 'File-backed pages'],
  ['memoryPurgeable', 'Purgeable pages'],
  ['memorySystemCache', 'System cache'],
] as const;

export type Counter = (typeof memoryCounters)[number][0];
export const pressureLabels = { normal: 'Normal', warning: 'Warning', critical: 'Critical' };

function bytes(value: string | null | undefined, limit: number | null = null) {
  if (value == null || !/^\d+$/.test(value)) return null;
  const n = Number(value);
  return Number.isSafeInteger(n) && (limit == null || n <= limit) ? n : null;
}

export function memoryReading(sample?: HostSample) {
  const total = bytes(sample?.memoryTotal) || null;
  const capacity = bytes(sample?.swapTotal);
  const counters = {} as Record<Counter, number | null>;
  for (const [id] of memoryCounters) counters[id] = bytes(sample?.[id], total);
  return {
    ...counters,
    gap: !sample,
    total,
    capacity,
    swap: bytes(sample?.swapUsed, capacity),
    pressure: sample?.memoryPressure ?? null,
  };
}

export type MemoryPoint = ReturnType<typeof memoryReading> & { at: number };

export function memorySeries(history: MemoryPoint[], field: Counter | 'swap') {
  return history.map((row) => ({ at: row.at, value: row[field] }));
}
