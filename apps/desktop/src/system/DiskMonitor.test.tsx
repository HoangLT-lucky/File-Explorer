import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { MountedVolume } from '../features/volume-model';
import { volumeKey } from '../features/volume-model';
import { DiskMonitor } from './DiskMonitor';
import { useDiskMonitor } from './useDiskMonitor';
import { diskSource, diskVolumes, type DiskInventory } from './disk-model';
import { appendHostSample, emptyHostHistory } from './monitor-model';
import type { HostSample } from './overview-model';

const mount: MountedVolume = {
  label: 'Photos',
  mount: { Unix: [47, 65] },
  mountIdentity: '1:1',
  kind: 'External',
  filesystem: 'apfs',
  capacityError: false,
  total: '1000000000',
  used: '250000000',
  available: '400000000',
};
const inventory: DiskInventory = {
  phase: 'ready',
  refresh: vi.fn(),
  volumes: { labels: ['Photos'], complete: true, unavailableCount: 0, volumes: [mount] },
};
const first = {
  id: 'one',
  name: 'disk0',
  capacityBytes: '3000000000',
  readBytesPerSecond: '0',
  writeBytesPerSecond: '2450000',
};

function Panel({ sample, drives = inventory }: { sample: HostSample; drives?: DiskInventory }) {
  const [selected, select] = useState<string>();
  const view = useDiskMonitor({
    sample,
    history: appendHostSample(emptyHostHistory, 1000, sample),
    selected,
    select,
    inventory: drives,
  });
  return <DiskMonitor view={view} />;
}

it('keeps distinct APFS mounts separate even when paths, labels or capacities match', () => {
  const other = { ...mount, mount: { Unix: [47, 66] }, mountIdentity: '2:2' };
  const volumes = diskVolumes({
    ...inventory.volumes!,
    volumes: [mount, mount, other, { ...other, mountIdentity: null }],
  });
  expect(volumes).toHaveLength(2);
  const selected = diskSource(volumeKey(mount), [first], volumes);
  expect(selected).toMatchObject({
    kind: 'volume',
    apfs: true,
    volume: { total: '1000000000' },
    capacity: { percentage: 25, available: '400000000' },
  });
  expect(diskSource(volumeKey(mount), [first], [other])).toEqual({ kind: 'missing' });
});

it('suppresses impossible capacity and never substitutes remaining bytes for available space', () => {
  const invalid = { ...mount, used: '1000000001' };
  const volumes = diskVolumes({ ...inventory.volumes!, volumes: [invalid] });
  expect(volumes[0]?.available).toBeNull();
  expect(diskSource(volumeKey(invalid), [], volumes)).toMatchObject({
    kind: 'volume',
    capacity: null,
  });
  expect(diskSource(volumeKey(mount), [], [{ ...mount, available: '1000000001' }])).toMatchObject({
    capacity: { percentage: 25, available: null },
  });
});

it('does not silently select a reconnected device with the same name', () => {
  const view = render(<Panel sample={{ diskDevices: [first] }} />);
  const selector = screen.getByRole('combobox');
  fireEvent.change(selector, { target: { value: first.id } });
  const newDisk = { ...first, id: 'new', writeBytesPerSecond: '9800000' };
  view.rerender(<Panel sample={{ diskDevices: [newDisk] }} />);
  expect(screen.getByRole('status')).toHaveTextContent('Selected source unavailable');
  expect(screen.queryByRole('img')).toBeNull();
  fireEvent.change(selector, { target: { value: 'new' } });
  expect(screen.getByRole('img', { name: /disk0 physical disk.*9.8 MB/ })).toBeVisible();
  expect(screen.getByText(/Peak read · 0 B/)).toBeVisible();
});

it('hides stale capacity during a refresh and after a same-path mount replacement', () => {
  const sample = { diskDevices: [first] };
  const view = render(<Panel sample={sample} />);
  fireEvent.change(screen.getByRole('combobox'), { target: { value: volumeKey(mount) } });
  expect(screen.getByText('400 MB')).toBeVisible();
  expect(screen.queryByRole('img')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Refresh volumes' }));
  expect(inventory.refresh).toHaveBeenCalledOnce();
  view.rerender(<Panel sample={sample} drives={{ ...inventory, phase: 'loading' }} />);
  expect(screen.queryByRole('progressbar')).toBeNull();
  expect(screen.getByRole('button', { name: 'Refresh volumes' })).toBeDisabled();
  view.rerender(
    <Panel
      sample={sample}
      drives={{
        ...inventory,
        volumes: { ...inventory.volumes!, volumes: [{ ...mount, mountIdentity: '1:99' }] },
      }}
    />,
  );
  expect(screen.getByRole('status')).toHaveTextContent('Selected source unavailable');
  expect(screen.queryByText('400 MB')).toBeNull();
  expect(screen.queryByRole('img')).toBeNull();
});

it('labels a Windows aggregate and preserves one unavailable direction', () => {
  const disk = {
    id: 'windows-all',
    name: 'All physical disks',
    aggregate: true,
    writeBytesPerSecond: '0',
  };
  render(<Panel sample={{ diskDevices: [disk] }} />);
  const panel = within(screen.getByRole('article', { name: 'Disk activity details' }));
  expect(panel.getByText('All physical disks combined')).toBeVisible();
  expect(panel.getByRole('img', { name: /Read: unavailable.*Write: .*latest 0 B/ })).toBeVisible();
  expect(panel.queryByText(/Whole device/)).toBeNull();
  expect(panel.queryByRole('progressbar')).toBeNull();
});
