import { expect, it } from 'vitest';
import {
  cellText,
  columns,
  defaultSort,
  emptyFilters,
  initialSort,
  processRows,
} from './process-columns';
import type { Process } from './process-model';

const rows: Process[] = [
  {
    pid: 22,
    name: 'Job 10',
    status: 'sleeping',
    owner: 'currentUser',
    monitorOnlyReason: 'protectionUnknown',
    residentBytes: '9007199254740992',
    cpuPercent: 0,
    threadCount: 6,
  },
  {
    pid: 18,
    name: 'Job 2',
    status: 'runnable',
    owner: 'otherUser',
    monitorOnlyReason: 'otherUser',
    appName: 'Image Studio',
    appKey: 'abcd',
    residentBytes: '9007199254740993',
    cpuPercent: 180,
    threadCount: 6,
  },
  { pid: 1, name: 'Job', monitorOnlyReason: 'identityUnknown' },
];
it('orders decimal counters without rounding and keeps unknowns last in both directions', () => {
  for (const [key, expected] of [
    ['residentBytes', [18, 22, 1]],
    ['cpuPercent', [18, 22, 1]],
    ['threadCount', [18, 22, 1]],
    ['name', [1, 18, 22]],
    ['pid', [1, 18, 22]],
    ['status', [18, 22, 1]],
  ] as const) {
    expect(processRows(rows, emptyFilters, initialSort(key)).map((row) => row.pid)).toEqual(
      expected,
    );
  }
  expect(
    processRows(rows, emptyFilters, { key: 'residentBytes', direction: 'ascending' }).map(
      (row) => row.pid,
    ),
  ).toEqual([22, 18, 1]);
  expect(
    processRows(rows, emptyFilters, { key: 'cpuPercent', direction: 'ascending' }).map(
      (row) => row.pid,
    ),
  ).toEqual([22, 18, 1]);
  expect(rows.map((row) => row.pid)).toEqual([22, 18, 1]);
});
it('combines app match, name, PID, safety and unknown status filters on the full sample', () => {
  expect(
    processRows(
      rows,
      { query: ' STUDIO ', linkedOnly: true, status: 'runnable', reason: 'otherUser' },
      defaultSort,
    ),
  ).toEqual([rows[1]]);
  expect(processRows(rows, { ...emptyFilters, status: 'unknown' }, defaultSort)).toEqual([rows[2]]);
  expect(
    processRows(rows, { ...emptyFilters, query: '22', reason: 'otherUser' }, defaultSort),
  ).toEqual([]);
  expect(processRows(rows, { ...emptyFilters, query: '22' }, defaultSort)).toEqual([rows[0]]);
});
it('keeps OS status independent of CPU and describes missing, zero and cumulative values', () => {
  const row = { ...rows[0]!, cpuTimeMs: '90061003', parentPid: 0, startedUnixMs: '1700000000000' };
  expect(cellText(row, 'cpuTimeMs')).toBe('25:01:01.003');
  expect(cellText(row, 'startedUnixMs')).toBe(new Date(1700000000000).toLocaleString());
  expect(cellText(row, 'parentPid')).toBe('0');
  expect(cellText(row, 'cpuPercent')).toBe('0.0%');
  expect(cellText(row, 'status')).toBe('Sleeping');
  expect(cellText(row, 'owner')).toBe('Current user');
  expect(cellText(row, 'monitorOnlyReason')).toBe('Protection status unknown');
  for (const [key] of columns) {
    if (!['name', 'pid', 'monitorOnlyReason'].includes(key))
      expect(cellText(rows[2]!, key)).toBe('—');
  }
});
