import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
    .mockResolvedValueOnce({
      kind: 'resources',
      data: { cpuPercent: 23.5, memoryTotal: '16000000000', memoryWired: '1000000000' },
    })
    .mockResolvedValueOnce({
      kind: 'processes',
      data: {
        supported: true,
        complete: false,
        unavailable: 2,
        processes: [
          {
            pid: 1,
            instanceId: '1:1:0',
            name: 'Worker',
            cpuPercent: 102.3,
            residentBytes: '1000',
            readBytesPerSecond: '2000',
          },
          {
            pid: 2,
            name: 'Editor helper',
            appKey: 'aa',
            appName: 'Editor',
            residentBytes: '4000',
            cpuPercent: null,
          },
        ],
      },
    });
  render(<SystemMonitorWorkspace />);
  expect(await screen.findByText('23.5%')).toBeVisible();
  expect(screen.getByText('16 GB')).toBeVisible();
  expect(screen.getByText('Wired pages')).toBeVisible();
  expect(screen.queryByText('Available memory')).not.toBeInTheDocument();
  const activity = screen.getByRole('region', { name: 'Process activity' });
  expect(await within(activity).findByText('102.3%')).toBeVisible();
  expect(within(activity).getByText('2 KB/s')).toBeVisible();
  fireEvent.click(within(activity).getByRole('button', { name: 'Inspect Worker, PID 1' }));
  const details = screen.getByRole('complementary', { name: 'Process details' });
  expect(
    within(details).getByRole('img', { name: /Selected process CPU history.*102.3%/ }),
  ).toBeVisible();
  expect(
    within(details).getByRole('img', { name: /Selected process I\/O history.*Write: unavailable/ }),
  ).toBeVisible();
  fireEvent.click(within(details).getByRole('button', { name: 'Close process details' }));
  expect(screen.queryByRole('complementary', { name: 'Process details' })).not.toBeInTheDocument();
  expect(screen.getByRole('img', { name: /CPU utilization history/ })).toBeVisible();
  expect(
    screen.getByRole('img', { name: /Observed process disk throughput history/ }),
  ).toBeVisible();
  fireEvent.change(screen.getByRole('combobox', { name: 'Rank processes by' }), {
    target: { value: 'residentBytes' },
  });
  expect(
    within(screen.getByRole('list', { name: 'Top observed processes' })).getByText('Editor helper'),
  ).toBeVisible();
  expect(screen.getByText(/2 inaccessible or exited/)).toBeVisible();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Matched apps only' }));
  expect(within(activity).queryByText('Worker')).not.toBeInTheDocument();
  expect(within(activity).getByText('Editor helper')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
  expect(screen.getByText('Sampling paused')).toBeVisible();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Resume' })).toBeEnabled());
  expect(systemInventory).toHaveBeenCalledTimes(2);
});

it('shows only processes matched to selected applications and labels OS-managed locations', async () => {
  vi.mocked(systemInventory)
    .mockReset()
    .mockResolvedValueOnce({
      kind: 'applications',
      data: {
        supported: true,
        complete: true,
        applications: [
          {
            key: 'aa',
            name: 'Photos',
            scope: 'System',
            location: '/System/Applications/Photos.app',
          },
        ],
      },
    })
    .mockResolvedValueOnce({
      kind: 'processes',
      data: {
        supported: true,
        complete: false,
        unavailable: 1,
        processes: [
          { pid: 3, name: 'Photo helper', appKey: 'aa', cpuPercent: 1.5, residentBytes: '2000' },
          { pid: 4, name: 'Other helper', appKey: 'bb', cpuPercent: 2 },
        ],
      },
    });
  render(<ApplicationsWorkspace />);
  fireEvent.click(await screen.findByRole('button', { name: /Photos/ }));
  expect(screen.getByText('System · OS-managed location')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Check activity' }));
  expect(await screen.findByRole('img', { name: /Application CPU history.*1.5%/ })).toBeVisible();
  fireEvent.click(screen.getByRole('radio', { name: 'Processes' }));
  expect(await screen.findByText('Photo helper')).toBeVisible();
  expect(screen.queryByText('Other helper')).not.toBeInTheDocument();
  expect(
    within(screen.getByRole('table', { name: 'Application processes' })).getByText('1.5%'),
  ).toBeVisible();
  fireEvent.click(screen.getByRole('radio', { name: 'Details' }));
  expect(screen.getByRole('button', { name: 'Measure bundle size' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Close application details' }));
  expect(screen.getByText('Select an application')).toBeVisible();
});

it('pages applications without a nested scroll list and resets the page on filter', async () => {
  vi.mocked(systemInventory)
    .mockReset()
    .mockResolvedValue({
      kind: 'applications',
      data: {
        supported: true,
        complete: true,
        applications: Array.from({ length: 26 }, (_, i) => ({
          key: String(i),
          name: 'App ' + String(i + 1).padStart(2, '0'),
          scope: 'Local',
          location: '/Applications/App' + i + '.app',
        })),
      },
    });
  render(<ApplicationsWorkspace />);
  expect(await screen.findByText('1–12 of 26')).toBeVisible();
  expect(screen.queryByText('App 13')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByText('13–24 of 26')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByText('25–26 of 26')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
  expect(screen.getByText('13–24 of 26')).toBeVisible();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'App 01' } });
  expect(screen.getByText('1–1 of 1')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
});
