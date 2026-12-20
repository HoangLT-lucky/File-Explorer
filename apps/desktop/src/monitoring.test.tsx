import { act, render, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { directoryChanged, volumesChanged } from './monitoring';
import { NativeDirectory } from './workspaces/NativeDirectory';

// Selection forwarding is tested here independently of the virtualized canvas layout.
vi.mock('./features/FileCanvas', () => ({
  FileCanvas: ({
    count,
    getFile,
    select,
  }: {
    count: number;
    getFile: (index: number) => { name: string };
    select: (index: number) => void;
  }) =>
    Array.from({ length: count }, (_, index) => (
      <button key={index} onClick={() => select(index)}>
        {getFile(index).name}
      </button>
    )),
}));

it('refreshes matching panes, ignores malformed and stale batches, and releases watches', async () => {
  let count = 0;
  const client = {
    browseDirectory: vi.fn(async () => ({
      snapshot: String(++count),
      location: '/fixture',
      path: { Unix: [47] },
      parent: null,
      total: 0,
      entries: [],
      partial: false,
      offset: 0,
      errors: '0',
    })),
    loadVolumes: vi.fn(async () => ({
      volumes: [],
      labels: [],
      complete: true,
      unavailableCount: 0,
    })),
    releaseDirectory: vi.fn(async (_id: string) => {}),
  };
  const noop = () => {};
  const view = render(
    <NativeDirectory
      location="Home"
      query="photo"
      gallery={false}
      client={client}
      onRoot={noop}
      onInspect={noop}
      onQueue={noop}
    />,
  );
  await view.findByText('No matching files');
  act(() => {
    directoryChanged(['2']);
    directoryChanged(['1', 'invalid']);
    volumesChanged();
  });
  await waitFor(() => expect(client.loadVolumes).toHaveBeenCalledTimes(2));
  expect(client.releaseDirectory).not.toHaveBeenCalled();
  act(() => {
    directoryChanged(['1', '1']);
    directoryChanged(['1']);
  });
  await waitFor(() => expect(client.browseDirectory).toHaveBeenCalledTimes(2));
  expect(client.releaseDirectory).toHaveBeenCalledWith('1');
  act(() => directoryChanged(['1']));
  view.unmount();
  expect(client.releaseDirectory).toHaveBeenCalledWith('2');
  expect(client.releaseDirectory).toHaveBeenCalledTimes(2);
});

it('shows a disconnected share and opens a fresh snapshot on reconnection', async () => {
  let connected = true;
  let id = 0;
  const client = {
    browseDirectory: vi.fn(async () => {
      if (!connected)
        throw { code: 'StorageUnavailable', message: 'Reconnect the share.', retryable: false };
      return {
        snapshot: String(++id),
        location: '/Volumes/share',
        path: { Unix: [47, 65] },
        total: 0,
        entries: [],
        partial: false,
        offset: 0,
        errors: '0',
      };
    }),
    loadVolumes: vi.fn(async () => ({
      labels: [],
      complete: connected,
      unavailableCount: connected ? 0 : 1,
    })),
    releaseDirectory: vi.fn(async (_id: string) => {}),
  };
  const noop = () => {};
  const view = render(
    <NativeDirectory
      location="/Volumes/share"
      query=""
      gallery={false}
      client={client}
      onRoot={noop}
      onInspect={noop}
      onQueue={noop}
    />,
  );
  await view.findByText('This folder is empty');
  connected = false;
  act(() => directoryChanged(['1']));
  await view.findByText('Reconnect the share.');
  expect(client.releaseDirectory).toHaveBeenCalledWith('1');
  connected = true;
  act(() => volumesChanged());
  await view.findByText('This folder is empty');
  expect(id).toBe(2);
  view.unmount();
});

it('lets navigation leave a stalled share and discards its late page', async () => {
  const result = (snapshot: string) => ({
    snapshot,
    location: '/local',
    path: { Unix: [47] },
    total: 0,
    entries: [],
    offset: 0,
    partial: false,
    errors: '0',
  });
  let finish!: (page: ReturnType<typeof result>) => void;
  const late = new Promise<ReturnType<typeof result>>((resolve) => {
    finish = resolve;
  });
  const client = {
    browseDirectory: vi.fn(async () => result('2')).mockReturnValueOnce(late),
    loadVolumes: vi.fn(async () => ({ labels: [], complete: true, unavailableCount: 0 })),
    releaseDirectory: vi.fn(async (_id: string) => {}),
  };
  const noop = () => {};
  const view = render(
    <NativeDirectory
      location="/share"
      query=""
      gallery={false}
      client={client}
      onRoot={noop}
      onInspect={noop}
      onQueue={noop}
    />,
  );
  await waitFor(() => expect(client.browseDirectory).toHaveBeenCalledTimes(1));
  act(() => view.getByRole('button', { name: 'Home' }).click());
  await view.findByText('This folder is empty');
  await act(async () => {
    finish(result('1'));
    await late;
  });
  expect(client.releaseDirectory).toHaveBeenCalledWith('1');
  expect(client.releaseDirectory).not.toHaveBeenCalledWith('2');
  view.unmount();
});

it('inspects online-only selections without permitting a content preview or system action', async () => {
  const entry = {
    id: '1',
    name: 'Offline.ARW',
    kind: 'File' as const,
    availability: 'CloudOnly' as const,
    path: { Unix: [47, 65] },
    bytes: '1024',
  };
  const client = {
    browseDirectory: vi.fn(async () => ({
      snapshot: '1',
      location: '/fixture',
      path: { Unix: [47] },
      total: 1,
      entries: [entry],
      partial: false,
      offset: 0,
      errors: '0',
    })),
    loadVolumes: vi.fn(async () => ({ labels: [], complete: true, unavailableCount: 0 })),
    releaseDirectory: vi.fn(async (_id: string) => {}),
  };
  const inspect = vi.fn();
  const view = render(
    <NativeDirectory
      location="Home"
      query=""
      gallery={false}
      client={client}
      onRoot={() => {}}
      onInspect={inspect}
      onQueue={() => {}}
    />,
  );
  const file = await view.findByText('Offline.ARW');
  act(() => file.click());
  await waitFor(() =>
    expect(inspect).toHaveBeenLastCalledWith(
      expect.objectContaining({
        entry,
        snapshot: '1',
        previewAllowed: false,
        systemAllowed: false,
      }),
    ),
  );
});
