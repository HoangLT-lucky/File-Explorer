import { expect, it } from 'vitest';
import type { TaskManagerStatus } from '@explorer/contracts';
import { applyTaskPage, taskNotice, taskActions, taskProgress, type Task } from './task-model';

const row: Task = {
  id: '1',
  state: 'Running',
  priority: 'Background',
  kind: 'DiskUsage',
  completed: '0',
  attempt: 1,
  pauseSupported: true,
};
const full: TaskManagerStatus = {
  jobs: [row],
  events: [],
  version: 1,
  latestSequence: '5',
  resyncRequired: true,
};

it('keeps 64-bit counts exact and does not round an incomplete job to 100 percent', () => {
  const total = '18446744073709551615';
  const completed = '18446744073709551614';
  const progress = taskProgress({ ...row, completed, total });
  expect(progress.text).toContain(BigInt(completed).toLocaleString());
  expect(progress.text).toContain(BigInt(total).toLocaleString());
  expect(progress.value).toBe(99.9);
  expect(taskProgress({ ...row, completed: total, total }).value).toBe(100);
  expect(taskProgress({ ...row, completed: '1', total }).text).toContain('<0.1%');
  expect(taskProgress({ ...row, completed: '1' })).toEqual({
    text: '1 entry checked',
    value: undefined,
  });
  expect(taskProgress({ ...row, total: '0' })).toEqual({ text: '0 entries', value: undefined });
});

it('exposes only supported scheduler transitions', () => {
  for (const state of ['Waiting', 'RetryWaiting', 'Running', 'Queued'] as const) {
    expect(taskActions({ ...row, state })).toEqual(['Pause', 'Cancel']);
    expect(taskActions({ ...row, state, pauseSupported: false })).toEqual(['Cancel']);
  }
  expect(taskActions({ ...row, state: 'PauseRequested' })).toEqual(['Cancel']);
  expect(taskActions({ ...row, state: 'Paused' })).toEqual(['Resume', 'Cancel']);
  for (const state of ['Failed', 'Succeeded', 'Cancelled', 'Cancelling'] as const)
    expect(taskActions({ ...row, state })).toEqual([]);
});

it('rejects invalid counters, unsafe labels and oversized pages before applying any rows', () => {
  const bad: Partial<Task>[] = [
    { id: '0' },
    { id: '01' },
    { completed: '-1' },
    { total: '18446744073709551616' },
    { completed: '5', total: '4' },
    { sourceName: '/private/path' },
    { destinationName: 'C:\\folder' },
    { sourceName: 'a\u202eb' },
    { sourceName: 'x'.repeat(193) },
  ];
  for (const change of bad)
    expect(() => applyTaskPage([], '0', { ...full, jobs: [{ ...row, ...change }] })).toThrow();
  expect(() => applyTaskPage([], '0', { ...full, jobs: [row, row] })).toThrow();
  expect(() =>
    applyTaskPage([], '0', {
      ...full,
      jobs: Array.from({ length: 513 }, (_, i) => ({ ...row, id: String(i + 1) })),
    }),
  ).toThrow();
});

it('applies ordered events across the safe integer boundary and rejects a missing event atomically', () => {
  const cursor = '9007199254740992';
  const current = [row];
  const next = { ...row, id: '2', sourceName: 'Work' };
  const page = {
    ...full,
    resyncRequired: false,
    latestSequence: '9007199254740994',
    jobs: [],
    events: [
      { job: next, sequence: '9007199254740993', removed: false },
      { job: row, sequence: '9007199254740994', removed: true },
    ],
  };
  expect(applyTaskPage(current, cursor, page)).toEqual([next]);
  expect(() => applyTaskPage(current, cursor, { ...page, events: page.events.slice(1) })).toThrow();
  expect(() =>
    applyTaskPage(current, cursor, { ...page, events: [...page.events].reverse() }),
  ).toThrow();
  expect(current).toEqual([row]);
});

it('summarizes new terminal events once without replaying snapshots or exposing paths', () => {
  const done: Task = { ...row, state: 'Succeeded', sourceName: 'Private' };
  const delta = (jobs: Task[]): TaskManagerStatus => ({
    ...full,
    jobs: [],
    resyncRequired: false,
    events: jobs.map((job, i) => ({ sequence: String(i + 1), job, removed: false })),
  });
  expect(taskNotice([], full)).toBeUndefined();
  expect(taskNotice([row], delta([row]))).toBeUndefined();
  expect(taskNotice([done], delta([done]))).toBeUndefined();
  expect(taskNotice([row], delta([{ ...done, kind: 'Thumbnail' }]))).toBeUndefined();
  expect(taskNotice([row], delta([done, done]))).toBe('Scan storage #1 · Succeeded');
  const failed: Task = { ...done, id: '2', state: 'Failed' };
  expect(taskNotice([row], delta([done, failed]))).toBe(
    '2 tasks finished · 1 failed. See Task Activity for details.',
  );
});
