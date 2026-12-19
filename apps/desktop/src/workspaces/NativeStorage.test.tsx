import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { NativeStorage } from './NativeStorage';
import { volumeKey, type MountedVolume } from '../features/volume-model';
import { controlTask, storageUsage } from '../gateway';
import type { UsageView } from '@explorer/contracts';
vi.mock('../gateway', () => ({
  storageUsage: vi.fn(),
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
    openDuplicates: vi.fn(),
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
