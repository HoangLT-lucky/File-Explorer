import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { ShellVolumes } from '@explorer/contracts';
import { SidebarDrives } from './SidebarDrives';
const unix = (path: string) => ({ Unix: Array.from(new TextEncoder().encode(path)) });
const first = {
  label: 'Media',
  mount: unix('/Volumes/Media'),
  mountIdentity: '1:1',
  kind: 'External',
  capacityError: false,
};
const second = { ...first, mount: unix('/Volumes/Other'), mountIdentity: '1:2' };
const system = {
  ...first,
  label: 'System data',
  mount: unix('/System/Volumes/Data'),
  mountIdentity: '1:3',
  kind: 'Internal',
};
const inventory: ShellVolumes = {
  labels: ['Media'],
  complete: false,
  unavailableCount: 1,
  volumes: [first, second, first, system],
};

it('lists distinct native mounts, keeps technical mounts reachable and opens the lossless path', () => {
  const open = vi.fn();
  const refresh = vi.fn();
  render(
    <SidebarDrives
      inventory={inventory}
      phase="ready"
      activePath={second.mount}
      open={open}
      refresh={refresh}
    />,
  );
  const one = screen.getByRole('button', { name: 'Media · /Volumes/Media' });
  const two = screen.getByRole('button', { name: 'Media · /Volumes/Other' });
  expect(two).toHaveAttribute('aria-current', 'page');
  expect(one).not.toHaveAttribute('aria-current');
  fireEvent.click(one);
  expect(open).toHaveBeenCalledExactlyOnceWith({ label: 'Media', path: first.mount });
  fireEvent.click(screen.getByText('System mounts (1)'));
  expect(screen.getByRole('button', { name: 'System data' })).toBeVisible();
  expect(screen.getByText(/Partial drive list/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Refresh drives' }));
  expect(refresh).toHaveBeenCalledOnce();
});

it('prevents stale mount navigation when refresh fails', () => {
  const open = vi.fn();
  render(
    <SidebarDrives
      inventory={inventory}
      phase="unavailable"
      activePath={null}
      open={open}
      refresh={() => {}}
    />,
  );
  const button = screen.getByRole('button', { name: 'Media · /Volumes/Media' });
  expect(button).toBeDisabled();
  fireEvent.click(button);
  expect(open).not.toHaveBeenCalled();
  expect(screen.getByText('Drives unavailable')).toBeVisible();
});
