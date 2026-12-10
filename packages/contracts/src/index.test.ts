import { describe, expect, it } from 'vitest';
import { parseStatus, errorMessage } from './index';
describe('generated runtime contracts', () => {
  it('rejects malformed and unexpected properties', () => {
    expect(() => parseStatus({ version: '1' })).toThrow();
    expect(() =>
      parseStatus({
        version: 1,
        requestId: 'a',
        appVersion: '0.1',
        profile: 'production',
        queueCapacity: 128,
        workerCount: 4,
        secret: true,
      }),
    ).toThrow();
  });
  it('does not disclose arbitrary rejection details', () => {
    expect(errorMessage({ message: '/private/path' })).not.toContain('/private/path');
    expect(errorMessage({ code: 'Busy', message: 'Try again shortly.', retryable: true })).toBe(
      'Try again shortly.',
    );
  });
});

import { parseTaskManager } from './index';
it('validates task manager lifecycle events and preserves large identifiers', () => {
  const job = {
    id: '18446744073709551615',
    kind: 'Hash',
    priority: 'Interactive',
    state: 'Running',
    completed: '9007199254740993',
    total: null,
    attempt: 1,
    error: null,
    pauseSupported: true,
  };
  const payload = {
    version: 1,
    latestSequence: '5',
    resyncRequired: false,
    jobs: [],
    events: [{ sequence: '5', job, removed: false }],
  };
  expect(parseTaskManager(payload).events[0]?.job.id).toBe(job.id);
  expect(() =>
    parseTaskManager({
      ...payload,
      events: [{ sequence: '5', job: { ...job, state: 'Invented' }, removed: false }],
    }),
  ).toThrow();
  expect(() => parseTaskManager({ ...payload, jobs: [{ ...job, id: 123 }] })).toThrow();
});
