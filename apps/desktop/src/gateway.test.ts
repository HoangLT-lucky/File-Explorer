import { expect, it, vi } from 'vitest';
vi.mock('@tauri-apps/api/core', () => ({ isTauri: () => true, invoke: vi.fn() }));
import { invoke } from '@tauri-apps/api/core';
import { applicationIcon, browseDirectory, releaseDirectory, systemInventory } from './gateway';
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

it('requests application artwork by key and rejects non-PNG, oversized and non-binary replies', async () => {
  const calls = vi.mocked(invoke);
  const oversized = new Uint8Array(512 * 1024 + 1);
  oversized.set([137, 80, 78, 71, 13, 10, 26, 10]);
  for (const reply of [
    'file:///tmp/test.png',
    new ArrayBuffer(0),
    new ArrayBuffer(10),
    oversized.buffer,
  ]) {
    calls.mockResolvedValueOnce(reply);
    await expect(applicationIcon('abcd')).rejects.toThrow('Invalid application icon');
    expect(calls).toHaveBeenLastCalledWith('application_icon', {
      request: { version: 1, requestId: expect.any(String), appKey: 'abcd' },
    });
  }
});

it('keeps the inventory wire format and rejects responses for another operation', async () => {
  const calls = vi.mocked(invoke);
  const read = {
    kind: 'processes',
    data: { supported: false, complete: false, unavailable: 0, processes: [] },
  };
  const size = {
    kind: 'applicationSize',
    data: { logicalBytes: '18446744073709551615', files: 1, complete: false },
  };
  calls.mockResolvedValueOnce(read).mockResolvedValueOnce(size).mockResolvedValueOnce(read);
  await expect(systemInventory('processes')).resolves.toEqual(read);
  expect(calls).toHaveBeenLastCalledWith('system_inventory', {
    request: { version: 1, requestId: expect.any(String), action: 'processes', appKey: null },
  });
  await expect(systemInventory('applicationSize', 'aa')).resolves.toEqual(size);
  expect(calls).toHaveBeenLastCalledWith('system_inventory', {
    request: { version: 1, requestId: expect.any(String), action: 'applicationSize', appKey: 'aa' },
  });
  await expect(systemInventory('resources')).rejects.toThrow(
    'Unexpected system inventory response',
  );
});

it('rejects missing or fabricated monitor restrictions and private process fields', async () => {
  const row = { pid: 51, name: 'Worker' };
  for (const fields of [
    {},
    { monitorOnlyReason: 'allowed' },
    { monitorOnlyReason: 'system', owner: 501 },
    { monitorOnlyReason: 'otherUser', imageId: 'private' },
  ]) {
    vi.mocked(invoke).mockResolvedValueOnce({
      kind: 'processes',
      data: { supported: true, complete: true, unavailable: 0, processes: [{ ...row, ...fields }] },
    });
    await expect(systemInventory('processes')).rejects.toThrow();
  }
});

it('sends only a file lookup key and rejects path disclosures and oversized results', async () => {
  const fileKey = 'ab'.repeat(16);
  const entry = { name: 'image.raw', descriptor: 7, logicalBytes: '0' };
  const response = (files: unknown[]) => ({
    kind: 'processFiles',
    data: { status: 'ready', complete: true, files },
  });
  const calls = vi.mocked(invoke);
  calls.mockResolvedValueOnce(response([entry]));
  await expect(systemInventory('processFiles', fileKey)).resolves.toEqual(response([entry]));
  expect(calls).toHaveBeenLastCalledWith('system_inventory', {
    request: { version: 1, requestId: expect.any(String), action: 'processFiles', fileKey },
  });
  for (const entries of [
    [{ ...entry, path: '/private/file' }],
    [{ ...entry, name: '/private/file' }],
    [{ ...entry, name: 'a\\b' }],
    [{ ...entry, name: '\u202etxt' }],
    [{ ...entry, name: 'private\nvalue' }],
    Array(65).fill(entry),
  ]) {
    calls.mockResolvedValueOnce(response(entries));
    await expect(systemInventory('processFiles', fileKey)).rejects.toThrow();
  }
});

it('rejects malformed shutdown replies and separates status checks from cancellation', async () => {
  const { quitIdle, quitShell } = await import('./gateway');
  const calls = vi.mocked(invoke);
  calls.mockResolvedValueOnce({ kind: 'closing' });
  await expect(quitIdle()).rejects.toThrow();
  expect(calls).toHaveBeenLastCalledWith('shell_quit', {
    request: expect.any(Object),
    checkOnly: true,
  });
  calls.mockResolvedValueOnce({ kind: 'review', token: '-1' });
  await expect(quitShell()).rejects.toThrow();
  calls.mockResolvedValueOnce({ kind: 'checkpoint', attempt: '3' });
  expect(await quitShell('2')).toEqual({ kind: 'checkpoint', attempt: '3' });
  expect(calls).toHaveBeenLastCalledWith('shell_quit', {
    request: expect.any(Object),
    cancelToken: '2',
  });
});
