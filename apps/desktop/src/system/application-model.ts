import type { ChartPoint } from '@explorer/ui';
import type { ProcessInventory } from './ProcessTable';
import { appendPoint, numberValue } from './monitor-model';

export const fields = [
  'cpuPercent',
  'residentBytes',
  'readBytesPerSecond',
  'writeBytesPerSecond',
] as const;
export type Field = (typeof fields)[number];
export type Metric = { total: number | null; known: number };
export type AppObservation = { count: number; metrics: Record<Field, Metric> };
export type AppHistory = Record<Field, ChartPoint[]>;
export type ActivityState = {
  key?: string | undefined;
  inventory?: ProcessInventory | undefined;
  at?: number | undefined;
  groups: Map<string, AppObservation>;
  history: AppHistory;
};
const emptyMetrics = (): AppObservation['metrics'] => ({
  cpuPercent: { total: null, known: 0 },
  residentBytes: { total: null, known: 0 },
  readBytesPerSecond: { total: null, known: 0 },
  writeBytesPerSecond: { total: null, known: 0 },
});
const emptyHistory = (): AppHistory => ({
  cpuPercent: [],
  residentBytes: [],
  readBytesPerSecond: [],
  writeBytesPerSecond: [],
});
export const emptyActivity = (): ActivityState => ({ groups: new Map(), history: emptyHistory() });
export function addMetric(metric: Metric, raw: number | string | undefined | null) {
  const value = numberValue(raw);
  if (value == null) return;
  const sum = metric.known > 0 && metric.total == null ? Infinity : (metric.total ?? 0) + value;
  metric.total = Number.isFinite(sum) ? sum : null;
  metric.known++;
}
export function groupProcesses(inventory: ProcessInventory): Map<string, AppObservation> {
  const groups = new Map<string, AppObservation>();
  if (!inventory.supported) return groups;
  for (const p of inventory.processes) {
    if (!p.appKey) continue;
    const group = groups.get(p.appKey) ?? { count: 0, metrics: emptyMetrics() };
    group.count++;
    for (const field of fields) {
      addMetric(group.metrics[field], p[field]);
    }
    groups.set(p.appKey, group);
  }
  return groups;
}
function appendHistory(history: AppHistory, at: number, group?: AppObservation): AppHistory {
  // Partial metric samples remain gaps, not misleading full-app trend points.
  const point = (field: Field) =>
    group && group.metrics[field].known === group.count ? group.metrics[field].total : null;
  return {
    cpuPercent: appendPoint(history.cpuPercent, at, point('cpuPercent')),
    residentBytes: appendPoint(history.residentBytes, at, point('residentBytes')),
    readBytesPerSecond: appendPoint(history.readBytesPerSecond, at, point('readBytesPerSecond')),
    writeBytesPerSecond: appendPoint(history.writeBytesPerSecond, at, point('writeBytesPerSecond')),
  };
}
export function selectApp(state: ActivityState, key: string): ActivityState {
  if (key === state.key) return state;
  const history = emptyHistory();
  return {
    ...state,
    key,
    history: state.at != null ? appendHistory(history, state.at, state.groups.get(key)) : history,
  };
}
export function recordActivity(
  state: ActivityState,
  at: number,
  inventory: ProcessInventory,
): ActivityState {
  const groups = groupProcesses(inventory);
  return {
    ...state,
    inventory,
    at,
    groups,
    history: state.key ? appendHistory(state.history, at, groups.get(state.key)) : state.history,
  };
}
export function gapActivity(state: ActivityState, at: number): ActivityState {
  return state.key && state.at != null
    ? { ...state, history: appendHistory(state.history, at) }
    : state;
}
