import { render, screen, fireEvent, within } from '@testing-library/react';
import { vi, it, expect } from 'vitest';
import { VolumeOverview } from './VolumeOverview';
import type { MountedVolume } from '../features/volume-model';
vi.mock('../gateway', () => ({ storageHistory: vi.fn().mockResolvedValue({ scans: [] }) }));
const mount = (path: string) => ({ Unix: [...new TextEncoder().encode(path)] });
const drive: MountedVolume = {
  label: 'Main',
  mount: mount('/'),
  mountIdentity: '1:2',
  kind: 'Internal',
  filesystem: 'APFS',
  capacityError: false,
  total: '1000',
  used: '400',
  available: '500',
};
const other: MountedVolume = {
  ...drive,
  label: 'External',
  mount: mount('/Volumes/External'),
  mountIdentity: '2:2',
  kind: 'External',
  total: '2000',
  used: '1000',
  available: '1000',
};
const technical: MountedVolume = {
  ...drive,
  label: 'VM',
  mount: mount('/System/Volumes/VM'),
  mountIdentity: '3:2',
};
it('renders exactly one capacity chart and discloses system paths without summing capacities', async () => {
  const onSelect = vi.fn();
  const props = {
    volumes: [drive, other, technical],
    labels: ['Main', 'External', 'VM'],
    revision: '0',
    inventoryReady: true,
    selected: undefined,
    onSelect,
    reveal: vi.fn(),
  };
  const { rerender } = render(<VolumeOverview {...props} />);
  await screen.findByText('No saved whole-volume scan');
  expect(screen.getAllByRole('progressbar')).toHaveLength(1);
  expect(screen.getByRole('progressbar', { name: 'Main storage utilization' })).toHaveAttribute(
    'value',
    '40',
  );
  const chart = within(screen.getByRole('region', { name: 'Volume capacity' }));
  expect(chart.getByText('500 B')).toBeVisible();
  expect(chart.getByText(/600 B remaining/)).toBeVisible();
  expect(screen.getByText(/Capacity preview only/)).toBeVisible();
  expect(
    within(screen.getByRole('button', { name: /External.*Volumes/ })).getByText('50% used'),
  ).toBeVisible();
  expect(
    within(screen.getByRole('button', { name: /External.*Volumes/ })).getByText('1 KB available'),
  ).toBeVisible();
  const disclosure = screen.getByText('Technical mounts (1)');
  expect(disclosure.closest('details')).not.toHaveAttribute('open');
  fireEvent.click(disclosure);
  expect(disclosure.closest('details')).toHaveAttribute('open');
  fireEvent.click(screen.getByRole('button', { name: /External.*Volumes/ }));
  expect(onSelect).toHaveBeenCalledWith(other);
  rerender(<VolumeOverview {...props} selected={other} />);
  expect(screen.getByRole('progressbar', { name: 'External storage utilization' })).toHaveAttribute(
    'value',
    '50',
  );
  expect(screen.getAllByRole('progressbar')).toHaveLength(1);
  expect(screen.getByRole('button', { name: /External.*Volumes/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Open volume' }));
  expect(props.reveal).toHaveBeenCalledWith(other.mount);
  rerender(<VolumeOverview {...props} selected={other} volumes={[drive, technical]} />);
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Open volume' })).toBeDisabled();
  expect(chart.getByText('External')).toBeVisible();
  rerender(<VolumeOverview {...props} selected={drive} inventoryReady={false} />);
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Open volume' })).toBeDisabled();
  expect(
    within(screen.getByRole('button', { name: /Main/ })).getByText('Capacity unavailable'),
  ).toBeVisible();
});
