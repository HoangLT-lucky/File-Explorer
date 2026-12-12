import { expect, it, vi } from 'vitest';
vi.mock('@tauri-apps/api/core', () => ({ isTauri: () => true, invoke: vi.fn() }));
import { invoke } from '@tauri-apps/api/core';
import { browseDirectory, releaseDirectory } from './gateway';
it('sends cancellation using the exact in-flight request identity and releases snapshots', async () => {
  const calls = vi.mocked(invoke);
  let finish: (value: unknown) => void = () => {};
  calls.mockImplementation((command) =>
    command === 'browse_directory'
      ? new Promise((resolve) => {
          finish = resolve;
        })
      : Promise.resolve(undefined),
  );
  const abort = new AbortController();
  const result = browseDirectory(
    {
      location: 'Home',
      path: null,
      snapshot: null,
      offset: 0,
      query: '',
      sort: 'name',
      descending: false,
    },
    abort.signal,
  );
  const request = (calls.mock.calls[0]![1] as { request: { version: number; requestId: string } })
    .request;
  abort.abort();
  expect(calls).toHaveBeenCalledWith('cancel_browse', {
    request: { version: 1, requestId: request.requestId },
  });
  finish({
    snapshot: '42',
    location: '/',
    path: { Unix: [47] },
    parent: null,
    offset: 0,
    total: 0,
    partial: false,
    errors: '0',
    entries: [],
  });
  await result;
  await releaseDirectory('42');
  expect(calls).toHaveBeenCalledWith('release_browse', {
    request: { version: 1, requestId: '42' },
  });
});
