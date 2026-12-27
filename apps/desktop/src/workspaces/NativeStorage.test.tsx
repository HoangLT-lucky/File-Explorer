import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { NativeStorage } from './NativeStorage';
import { volumeKey, type MountedVolume } from '../features/volume-model';
import { controlTask, storageUsage } from '../gateway';
import type { UsageView } from '@explorer/contracts';
vi.mock('../gateway', () => ({
  storageUsage: vi.fn(),
  browseDirectory: vi.fn().mockResolvedValue({ snapshot: 's', path: { Unix: [47, 99] } }),
  releaseDirectory: vi.fn().mockResolvedValue(undefined),
  controlTask: vi.fn().mockResolvedValue(undefined),
  storageHistory: vi.fn().mockResolvedValue({ scans: [] }),
}));
const idle: UsageView = {
  nodes: [],
  files: '0',
  errors: '0',
  excluded: '0',
  finished: false,
  partial: false,
};
const a: MountedVolume = {
  label: 'Media',
  mount: { Unix: [47, 97] },
  mountIdentity: '1:20',
  kind: 'External',
  capacityError: false,
};
const b: MountedVolume = { ...a, mount: { Unix: [47, 98] }, mountIdentity: '2:20' };
const root = { Unix: [47, 99] };
it('uses explicit identity, keeps results tied to their root, and cancels only confirmed disconnection', async () => {
  const scan: UsageView = {
    ...idle,
    jobId: '12',
    state: 'Running',
    volumeIdentity: '1:20',
    nodes: [{ id: 0, name: 'a', path: a.mount, bytes: '0', parent: null }],
  };
  vi.mocked(storageUsage).mockResolvedValue(idle);
  const props = {
    root,
    volumes: ['Media'],
    volumeDetails: [a, b],
    volumePhase: 'ready',
    volumePartial: false,
    refreshVolumes: vi.fn(),
    queue: [],
    onRemove: vi.fn(),
    reveal: vi.fn(),
    add: vi.fn(),
    initialSection: 'Disk Analyzer',
    location: { label: 'Folder', path: root },
  };
  const { rerender } = render(<NativeStorage {...props} />);
  await waitFor(() => expect(storageUsage).toHaveBeenCalled());
  const select = screen.getByRole('combobox', { name: 'Disk analysis scope' });
  fireEvent.change(select, { target: { value: volumeKey(a) } });
  vi.mocked(storageUsage).mockResolvedValue(scan);
  fireEvent.click(screen.getByRole('button', { name: 'Analyze selected volume' }));
  await waitFor(() =>
    expect(storageUsage).toHaveBeenCalledWith(
      a.mount,
      expect.objectContaining({ expectedRootIdentity: '1:20' }),
    ),
  );
  await screen.findByText('Results: /a');
  fireEvent.change(select, { target: { value: volumeKey(b) } });
  expect(screen.getByText('Results: /a · Previous scan, not selected target')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Analyze selected volume' })).toBeDisabled();
  rerender(<NativeStorage {...props} volumeDetails={[b]} volumePartial />);
  expect(screen.getByText(/Volume identity cannot currently/)).toBeVisible();
  expect(controlTask).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Open in Explorer' })).toBeDisabled();
  rerender(<NativeStorage {...props} volumeDetails={[b]} />);
  await waitFor(() => expect(controlTask).toHaveBeenCalledWith('12', 'Cancel'));
  expect(screen.getByText(/Volume disconnected or replaced/)).toBeVisible();
  expect(controlTask).toHaveBeenCalledTimes(1);
});

it('changes capacity and analysis scope together without scanning or retargeting cleanup', async () => {
  vi.mocked(storageUsage).mockClear();
  vi.mocked(storageUsage).mockResolvedValue(idle);
  const volumeA = { ...a, label: 'Drive A', total: '1000', used: '400', available: '600' };
  const volumeB = { ...b, label: 'Drive B', total: '2000', used: '500', available: '1500' };
  render(
    <NativeStorage
      root={root}
      volumes={['Drive A', 'Drive B']}
      volumeDetails={[volumeA, volumeB]}
      volumePhase="ready"
      volumePartial={false}
      refreshVolumes={vi.fn()}
      queue={[]}
      onRemove={vi.fn()}
      reveal={vi.fn()}
      add={vi.fn()}
      location={{ label: 'Folder', path: root }}
    />,
  );
  await screen.findByText('No saved whole-volume scan');
  expect(screen.getByRole('progressbar', { name: 'Drive A storage utilization' })).toHaveAttribute(
    'value',
    '40',
  );
  expect(screen.queryByRole('combobox', { name: 'Folder to review' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Drive B.*\/b/ }));
  expect(screen.getByRole('progressbar', { name: 'Drive B storage utilization' })).toHaveAttribute(
    'value',
    '25',
  );
  expect(screen.getByRole('combobox', { name: 'Disk analysis scope' })).toHaveValue(
    volumeKey(volumeB),
  );
  expect(screen.getByRole('button', { name: 'Analyze selected volume' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Open Cleanup Review' }));
  const cleanup = screen.getByRole('combobox', { name: 'Folder to review' });
  expect(cleanup).toHaveValue('0');
  expect(cleanup).toHaveTextContent('Current · /c');
  expect(cleanup).not.toHaveTextContent('Drive B');
  const capacity = screen.getByRole('combobox', { name: 'Disk capacity' });
  expect(capacity).toHaveValue(volumeKey(volumeB));
  fireEvent.change(capacity, { target: { value: volumeKey(volumeA) } });
  expect(screen.getByRole('progressbar', { name: 'Disk space used' })).toHaveAttribute(
    'value',
    '40',
  );
  expect(cleanup).toHaveValue('0');
  expect(cleanup).toHaveTextContent('Current · /c');
  expect(screen.queryByRole('combobox', { name: 'Disk analysis scope' })).toBeNull();
  expect(vi.mocked(storageUsage).mock.calls.every(([path]) => path === null)).toBe(true);
});

it('keeps duplicate detection and its independent folder scope inside Storage navigation', async () => {
  vi.mocked(storageUsage).mockResolvedValue(idle);
  const props = {
    root,
    volumes: [],
    volumePhase: 'ready',
    volumePartial: false,
    refreshVolumes: vi.fn(),
    queue: [],
    onRemove: vi.fn(),
    reveal: vi.fn(),
    add: vi.fn(),
    location: { label: 'Folder', path: root },
  };
  const open = vi.fn();
  const { rerender } = render(
    <NativeStorage {...props} section="Storage Overview" onSectionChange={open} />,
  );
  expect(screen.queryByRole('combobox', { name: 'Storage view' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Open Duplicate Files' }));
  expect(open).toHaveBeenCalledWith('Duplicate Files');
  rerender(<NativeStorage {...props} section="Duplicate Files" />);
  expect(screen.getByRole('region', { name: 'Duplicate detection' })).toBeVisible();
  expect(screen.queryByRole('combobox', { name: 'Disk analysis scope' })).toBeNull();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Scan folder' })).toBeEnabled());
  rerender(<NativeStorage {...props} section="Large Files" />);
  expect(screen.getByRole('region', { name: 'Storage files' })).toBeVisible();
  expect(screen.getByRole('combobox', { name: 'Disk analysis scope' })).toBeVisible();
});
