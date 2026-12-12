import { act, render, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { directoryChanged, volumesChanged } from './monitoring';
import { NativeDirectory } from './workspaces/NativeDirectory';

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
