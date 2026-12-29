import { it, expect } from 'vitest';
import { closings, contributors, type Scan } from './storage-growth';

function scan(date: string, name: string, bytes: string): Scan {
  const at = Date.parse(date + 'T12:00:00Z') / 1000;
  return {
    id: date,
    startedAt: at - 1,
    finishedAt: at,
    bytes,
    categories: [{ name, bytes, files: '1' }],
    root: { Unix: [47] },
    label: '/',
    state: 'Completed',
    excluded: '0',
    partial: false,
    files: '1',
  };
}
const scans = ['2025-12-28', '2025-12-29', '2026-01-01', '2026-03-01'].map((date) =>
  scan(date, 'Video', '1'),
);
const ids = scans.map((s) => s.id);
it('closes UTC weeks across years and skips unobserved months', () => {
  expect(closings(scans, ids, 'Weekly').map((p) => p.date)).toEqual([ids[0], ids[2], ids[3]]);
  expect(closings(scans, ids, 'Monthly').map((p) => p.date)).toEqual(ids.slice(1));
  expect(closings(scans, ['missing', ...ids], 'Daily')).toEqual([]);
});
it('keeps byte precision and accounts for new and removed categories', () => {
  const a = scan('2026-01-01', 'Video', '9007199254740993');
  const b = scan('2026-01-02', 'Video', '9007199254740994');
  expect(contributors(a, b)).toEqual([{ name: 'Video', delta: 1n }]);
  expect(contributors(a, scan('2026-01-03', 'Photos', '2'))).toEqual([
    { name: 'Photos', delta: 2n },
    { name: 'Video', delta: -9007199254740993n },
  ]);
  expect(contributors(a, { ...b, categories: [] })).toBeUndefined();
});
