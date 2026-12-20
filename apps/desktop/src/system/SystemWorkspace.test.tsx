import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ApplicationsWorkspace, SystemMonitorWorkspace } from './SystemWorkspace';
import { systemInventory } from '../gateway';
vi.mock('../gateway', () => ({ systemInventory: vi.fn() }));

it('filters discovered apps, opens details and measures only the selected key', async () => {
  vi.mocked(systemInventory)
    .mockReset()
    .mockResolvedValueOnce({
      kind: 'applications',
      data: {
        supported: true,
        complete: true,
        applications: [
          { key: 'aa', name: 'Editor', scope: 'Local', location: '/Applications/Editor.app' },
          {
            key: 'bb',
            name: 'Photos',
            scope: 'System',
            location: '/System/Applications/Photos.app',
          },
        ],
      },
    })
    .mockResolvedValueOnce({
      kind: 'applicationSize',
      data: { logicalBytes: '12000', files: 2, complete: false },
    });
  render(<ApplicationsWorkspace />);
  await screen.findByText('Editor');
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'editor' } });
  expect(screen.queryByText('Photos')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Editor/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Measure bundle size' }));
  await screen.findByText(/Partial measurement/);
  expect(systemInventory).toHaveBeenLastCalledWith('applicationSize', 'aa');
  expect(screen.getByText('12 KB')).toBeVisible();
});
it('displays unavailable for unsupported application inventory rather than an empty installed list', async () => {
  vi.mocked(systemInventory)
    .mockReset()
    .mockResolvedValue({
      kind: 'applications',
      data: { supported: false, complete: false, applications: [] },
    });
  render(<ApplicationsWorkspace />);
  expect(await screen.findByText('Inventory unavailable on this platform')).toBeVisible();
});
it('displays native CPU and physical counters, and supports pausing sampling', async () => {
  vi.mocked(systemInventory)
    .mockReset()
    .mockResolvedValue({
      kind: 'resources',
      data: { cpuPercent: 23.5, memoryTotal: '16000000000', memoryWired: '1000000000' },
    });
  render(<SystemMonitorWorkspace />);
  expect(await screen.findByText('23.5%')).toBeVisible();
  expect(screen.getByText('16 GB')).toBeVisible();
  expect(screen.getByText('Wired pages')).toBeVisible();
  expect(screen.queryByText('Available memory')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
  expect(screen.getByText('Sampling paused')).toBeVisible();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Resume' })).toBeEnabled());
  expect(systemInventory).toHaveBeenCalledTimes(1);
});
