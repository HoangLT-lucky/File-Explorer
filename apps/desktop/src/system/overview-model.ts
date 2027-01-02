import { thermalReading } from './hardware-model';
import type { SystemInventoryView } from '@explorer/contracts';
import { addMetric, type Metric } from './application-model';
import type { ProcessInventory } from './ProcessTable';
import type { HostHistory } from './monitor-model';

export type HostSample = Extract<SystemInventoryView, { kind: 'resources' }>['data'];
// Provider issue flags are metadata. False and zero are valid readings.
export function hasHostReadings(sample: HostSample) {
  return Object.entries(sample).some(
    ([key, value]) =>
      key !== 'gpuIssue' &&
      key !== 'thermalSupported' &&
      (Array.isArray(value) ? value.some((item) => item != null) : value != null),
  );
}

export type Ranking = 'cpuPercent' | 'residentBytes';
export type Observation = {
  metric: 'memory' | 'thermal' | 'cpu';
  evidence: string;
  elevated: boolean;
};

// Use only the latest uninterrupted run. A single spike is never a sustained trend.
export function observations(sample: HostSample, cpu: HostHistory['cpu'], intervalMs: number) {
  const result: Observation[] = [];
  const pressure = sample.memoryPressure;
  if (pressure) {
    result.push({
      metric: 'memory',
      evidence: 'Memory pressure · ' + pressure,
      elevated: pressure !== 'normal',
    });
  }
  const thermal = thermalReading(sample);
  if (thermal === 'serious' || thermal === 'critical') {
    result.push({
      metric: 'thermal',
      evidence: 'Thermal pressure · ' + (thermal === 'serious' ? 'high' : 'critical'),
      elevated: true,
    });
  }
  const readings: number[] = [];
  let newer: number | undefined;
  for (const { at, value } of cpu.slice(-10).reverse()) {
    if (value == null || !(value >= 0 && value <= 100) || !Number.isFinite(at)) break;
    if (newer != null && (newer <= at || newer - at > intervalMs * 2)) break;
    readings.push(value);
    newer = at;
  }
  if (readings.length) {
    const elevated = readings.length >= 3 && readings.slice(0, 3).every((v) => v >= 85);
    const peak = Math.max(...readings).toFixed(1) + '%';
    result.push({
      metric: 'cpu',
      evidence: elevated
        ? 'CPU at or above 85% for 3 samples'
        : readings.length === 1
          ? 'Host CPU · ' + peak + ' busy'
          : 'CPU peak · ' + peak + ' in ' + readings.length + ' samples',
      elevated,
    });
  }
  return result.sort((a, b) => Number(b.elevated) - Number(a.elevated));
}

type AppRank = { key: string; name: string; total: number; known: number; count: number };
function compareApplications(a: AppRank, b: AppRank) {
  return b.total - a.total || a.name.localeCompare(b.name) || a.key.localeCompare(b.key);
}

export function topApplications(inventory: ProcessInventory, field: Ranking) {
  const rows: AppRank[] = [];
  if (!inventory.supported) return rows;
  // Only aggregate the requested metric. Applications still records all four.
  const groups = new Map<string, Metric & { name: string; count: number }>();
  for (const p of inventory.processes) {
    if (!p.appKey) continue;
    let group = groups.get(p.appKey);
    if (!group) {
      group = { name: '', count: 0, total: null, known: 0 };
      groups.set(p.appKey, group);
    }
    if (p.appName) group.name = p.appName;
    group.count++;
    addMetric(group, p[field]);
  }
  for (const [key, { name, total, known, count }] of groups) {
    if (!name || total == null || (rows.length === 3 && total < rows[2]!.total)) continue;
    const row = { key, name, total, known, count };
    let index = rows.length;
    while (index > 0 && compareApplications(row, rows[index - 1]!) < 0) index--;
    if (index < 3) {
      if (rows.length === 3) rows.pop();
      rows.splice(index, 0, row);
    }
  }
  return rows;
}
