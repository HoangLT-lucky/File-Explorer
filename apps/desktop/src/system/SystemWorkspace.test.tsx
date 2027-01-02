import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ApplicationsWorkspace, SystemMonitorWorkspace } from './SystemWorkspace';
import { ProcessDetails } from './ProcessDetails';
import { selectProcess, updateProcess } from './process-model';
import { systemInventory } from '../gateway';
import { activityKey } from '../settings/activity-preferences';
afterEach(() => localStorage.removeItem(activityKey));
vi.mock('../gateway', () => ({
  systemInventory: vi.fn(),
  applicationIcon: vi.fn().mockRejectedValue(new Error('Unavailable')),
}));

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
            monitorOnlyReason: 'critical',
            instanceId: '1:1:0',
            name: 'Worker',
            cpuPercent: 102.3,
            residentBytes: '1000',
            readBytesPerSecond: '2000',
          },
          {
            pid: 2,
            monitorOnlyReason: 'identityUnknown',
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
  expect(
    screen.getByRole('article', { name: 'Physical RAM' }).querySelector('.monitor-value'),
  ).toHaveTextContent('16 GB');
  expect(
    within(screen.getByRole('list', { name: 'Independent memory counters' })).getByText(
      'Wired pages',
    ),
  ).toBeVisible();
  expect(screen.queryByText('Available memory')).not.toBeInTheDocument();
  const activity = screen.getByRole('region', { name: 'Process activity' });
  expect(await within(activity).findByText('102.3%')).toBeVisible();
  expect(within(activity).getByText('2 KB/s')).toBeVisible();
  fireEvent.click(within(activity).getByRole('button', { name: 'Inspect Worker, PID 1' }));
  const details = screen.getByRole('complementary', { name: 'Process details' });
  expect(within(details).getByText(/Monitor only · Critical process/)).toBeVisible();
  expect(within(details).getByText(/Unsaved work is unknown/)).toBeVisible();
  expect(within(details).queryByRole('button', { name: /quit|terminate/i })).toBeNull();
  fireEvent.click(within(details).getByRole('radio', { name: 'Resources' }));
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
          {
            pid: 3,
            monitorOnlyReason: 'identityUnknown',
            name: 'Photo helper',
            appKey: 'aa',
            cpuPercent: 1.5,
            residentBytes: '2000',
          },
          {
            pid: 4,
            monitorOnlyReason: 'identityUnknown',
            name: 'Other helper',
            appKey: 'bb',
            cpuPercent: 2,
          },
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

it('keeps one paused monitor session when focusing Processes and returning to Overview', async () => {
  vi.mocked(systemInventory)
    .mockReset()
    .mockResolvedValueOnce({ kind: 'resources', data: { cpuPercent: 17 } })
    .mockResolvedValueOnce({
      kind: 'processes',
      data: {
        supported: true,
        complete: true,
        unavailable: 0,
        processes: [{ pid: 22, monitorOnlyReason: 'identityUnknown', name: 'Renderer' }],
      },
    });
  const view = render(<SystemMonitorWorkspace />);
  const filter = await screen.findByRole('searchbox', { name: 'Filter processes' });
  fireEvent.change(filter, { target: { value: 'Render' } });
  fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
  view.rerender(<SystemMonitorWorkspace processesOnly />);
  expect(screen.queryByRole('heading', { name: 'CPU utilization' })).not.toBeInTheDocument();
  expect(screen.getByRole('searchbox', { name: 'Filter processes' })).toHaveValue('Render');
  expect(screen.getByText('Sampling paused')).toBeVisible();
  view.rerender(<SystemMonitorWorkspace />);
  expect(screen.getByText('17.0%')).toBeVisible();
  expect(systemInventory).toHaveBeenCalledTimes(2);
});

it('retries a busy application inventory after switching away from the monitor', async () => {
  vi.mocked(systemInventory)
    .mockReset()
    .mockRejectedValueOnce({ code: 'Busy' })
    .mockResolvedValueOnce({
      kind: 'applications',
      data: { supported: true, complete: true, applications: [] },
    });
  render(<ApplicationsWorkspace />);
  expect(await screen.findByText('0 discovered applications')).toBeVisible();
  expect(vi.mocked(systemInventory).mock.calls).toEqual([['applications'], ['applications']]);
});

it('stops pending inventory retries on departure', async () => {
  vi.useFakeTimers();
  try {
    vi.mocked(systemInventory).mockReset().mockRejectedValue({ code: 'Busy' });
    const view = render(<ApplicationsWorkspace />);
    await vi.advanceTimersByTimeAsync(0);
    view.unmount();
    await vi.advanceTimersByTimeAsync(5000);
    expect(systemInventory).toHaveBeenCalledOnce();
  } finally {
    vi.useRealTimers();
  }
});

it('does not start a process read when a native host sample returns after leaving the monitor', async () => {
  const pending = Promise.resolve({ kind: 'resources' as const, data: { cpuPercent: 24 } });
  vi.mocked(systemInventory).mockReset().mockReturnValueOnce(pending);
  const view = render(<SystemMonitorWorkspace processesOnly />);
  expect(systemInventory).toHaveBeenCalledWith('resources');
  view.unmount();
  await pending;
  expect(systemInventory).toHaveBeenCalledOnce();
});

it('reports the first failed process sample without implying a previous success', async () => {
  vi.mocked(systemInventory)
    .mockReset()
    .mockResolvedValueOnce({ kind: 'resources', data: { cpuPercent: 24 } })
    .mockRejectedValueOnce(new Error('internal details'));
  render(<SystemMonitorWorkspace processesOnly />);
  expect(await screen.findByText('Sample unavailable')).toBeVisible();
  expect(screen.getByRole('alert')).not.toHaveTextContent('internal details');
  expect(screen.queryByText('Waiting for process sample…')).not.toBeInTheDocument();
  expect(screen.queryByText('Last successful sample')).not.toBeInTheDocument();
});

it('withdraws the previous owner restriction after a gap or PID reuse', () => {
  const selected = selectProcess(
    {
      pid: 24,
      name: 'Worker',
      instanceId: '24:1:0',
      monitorOnlyReason: 'otherUser',
    },
    1,
  );
  const onClose = vi.fn();
  const view = render(<ProcessDetails selection={selected} onClose={onClose} />);
  expect(screen.getByText(/Monitor only · Owned by another user/)).toBeVisible();
  const gap = updateProcess(selected, 2)!;
  view.rerender(<ProcessDetails selection={gap} onClose={onClose} />);
  expect(screen.getByText(/Monitor only · No current sample/)).toBeVisible();
  const reused = updateProcess(gap, 3, {
    supported: true,
    complete: true,
    unavailable: 0,
    processes: [
      { pid: 24, name: 'Replacement', instanceId: '24:2:0', monitorOnlyReason: 'system' },
    ],
  })!;
  view.rerender(<ProcessDetails selection={reused} onClose={onClose} />);
  expect(screen.getByText(/PID has been reused/)).toBeVisible();
  expect(screen.getByText(/Monitor only · No current sample/)).toBeVisible();
  expect(
    screen.queryByText(/Owned by another user|System or privileged process|Replacement/),
  ).toBeNull();
});

it('keeps the CPU and thermal observations useful without process support', async () => {
  vi.mocked(systemInventory)
    .mockReset()
    .mockResolvedValueOnce({ kind: 'resources', data: { cpuPercent: 0, thermalState: 'serious' } })
    .mockResolvedValueOnce({
      kind: 'processes',
      data: { supported: false, complete: false, unavailable: 0, processes: [] },
    });
  render(<SystemMonitorWorkspace />);
  expect(
    await screen.findByText('Application activity is unavailable on this platform.'),
  ).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /View thermal state/ }));
  expect(screen.getByRole('article', { name: 'Thermal pressure' })).toHaveFocus();
  fireEvent.click(screen.getByRole('button', { name: /Review CPU/ }));
  expect(screen.getByRole('article', { name: 'Host CPU' })).toHaveFocus();
  expect(systemInventory).toHaveBeenCalledTimes(2);
});

it('withdraws failed readings independently and recovers on the next cycle', async () => {
  const host = {
    kind: 'resources' as const,
    data: { cpuPercent: 90, memoryPressure: 'warning' as const },
  };
  const processes = {
    kind: 'processes' as const,
    data: {
      supported: true,
      complete: false,
      unavailable: 1,
      processes: [
        {
          pid: 89,
          name: 'Editor',
          monitorOnlyReason: 'protectionUnknown' as const,
          appKey: 'ab',
          appName: 'Editor',
          cpuPercent: 12,
        },
        {
          pid: 90,
          name: 'Helper',
          monitorOnlyReason: 'protectionUnknown' as const,
          appKey: 'ab',
          appName: 'Editor',
        },
      ],
    },
  };
  vi.mocked(systemInventory)
    .mockReset()
    .mockResolvedValueOnce(host)
    .mockResolvedValueOnce(processes)
    .mockRejectedValueOnce({ code: 'Busy' })
    .mockResolvedValueOnce(processes)
    .mockResolvedValueOnce(host)
    .mockRejectedValueOnce({ code: 'Busy' })
    .mockResolvedValueOnce(host)
    .mockResolvedValueOnce(processes);
  render(<SystemMonitorWorkspace />);
  const notes = within(screen.getByRole('region', { name: 'Observations' }));
  const apps = within(screen.getByRole('region', { name: 'Top applications' }));
  const change = (value: string) =>
    fireEvent.change(screen.getByRole('combobox', { name: 'Sampling interval' }), {
      target: { value },
    });
  expect(await apps.findByText('Partial · 12.0%')).toBeVisible();
  change('5000');
  expect(await notes.findByText('Host observations could not be refreshed.')).toBeVisible();
  expect(notes.queryByRole('button')).toBeNull();
  expect(apps.getByText('Partial · 12.0%')).toBeVisible();
  change('10000');
  expect(await apps.findByText('Application activity could not be refreshed.')).toBeVisible();
  expect(apps.queryByRole('button')).toBeNull();
  expect(notes.getByRole('button', { name: /Review memory/ })).toBeVisible();
  change('3000');
  expect(await apps.findByText('Partial · 12.0%')).toBeVisible();
  expect(notes.queryByText(/at or above/)).toBeNull();
  expect(systemInventory).toHaveBeenCalledTimes(8);
});

it('ignores in-flight samples across a hidden interval and waits for a new cycle', async () => {
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  const late = Promise.resolve({
    kind: 'resources' as const,
    data: { memoryPressure: 'critical' as const },
  });
  vi.mocked(systemInventory)
    .mockReset()
    .mockReturnValueOnce(late)
    .mockResolvedValueOnce({ kind: 'resources', data: { memoryPressure: 'normal' } })
    .mockResolvedValueOnce({
      kind: 'processes',
      data: { supported: false, complete: false, unavailable: 0, processes: [] },
    });
  render(<SystemMonitorWorkspace />);
  visibility.mockReturnValue('hidden');
  fireEvent(document, new Event('visibilitychange'));
  visibility.mockReturnValue('visible');
  fireEvent(document, new Event('visibilitychange'));
  await late;
  expect(systemInventory).toHaveBeenCalledOnce();
  expect(screen.getByText('Waiting for fresh readings…')).toBeVisible();
  expect(screen.queryByText(/Memory pressure · critical/)).toBeNull();
  fireEvent.change(screen.getByRole('combobox', { name: 'Sampling interval' }), {
    target: { value: '5000' },
  });
  expect(await screen.findByText('Memory pressure · normal')).toBeVisible();
  expect(systemInventory).toHaveBeenCalledTimes(3);
});

it('never normalizes a process reading against a different cycle after host failure', async () => {
  const inventory = {
    kind: 'processes' as const,
    data: {
      supported: true,
      complete: true,
      unavailable: 0,
      processes: [
        {
          pid: 42,
          monitorOnlyReason: 'protectionUnknown' as const,
          name: 'Worker',
          cpuPercent: 160,
        },
      ],
    },
  };
  vi.mocked(systemInventory)
    .mockReset()
    .mockResolvedValueOnce({ kind: 'resources', data: { corePercent: [0, 0] } })
    .mockResolvedValueOnce(inventory)
    .mockRejectedValueOnce({ code: 'Busy' })
    .mockResolvedValueOnce(inventory)
    .mockResolvedValueOnce({ kind: 'resources', data: { corePercent: [0, 0, 0, 0] } })
    .mockResolvedValueOnce(inventory);
  render(<SystemMonitorWorkspace />);
  const rank = screen.getByRole('combobox', { name: 'Rank processes by' });
  const bars = () => within(screen.getByRole('list', { name: 'Top observed processes' }));
  await screen.findByRole('list', { name: 'Top observed processes' });
  expect(bars().getByText('160.0%')).toBeVisible();
  fireEvent.change(rank, { target: { value: 'hostShare' } });
  expect(bars().getByText('80.0%')).toBeVisible();
  const change = (value: string) =>
    fireEvent.change(screen.getByRole('combobox', { name: 'Sampling interval' }), {
      target: { value },
    });
  change('5000');
  expect(await screen.findByText(/A current logical CPU count/)).toBeVisible();
  expect(screen.queryByRole('list', { name: 'Top observed processes' })).toBeNull();
  change('10000');
  await screen.findByRole('list', { name: 'Top observed processes' });
  expect(bars().getByText('40.0%')).toBeVisible();
});

it('discards app samples interrupted by hiding and resumes without overlapping reads', async () => {
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const sample = (cpuPercent: number) => ({
    kind: 'processes' as const,
    data: {
      supported: true,
      complete: true,
      unavailable: 0,
      processes: [
        {
          name: 'Worker',
          appKey: 'aa',
          pid: 42,
          monitorOnlyReason: 'identityUnknown' as const,
          cpuPercent,
        },
      ],
    },
  });
  let finish!: (result: ReturnType<typeof sample>) => void;
  const pending = new Promise<ReturnType<typeof sample>>((resolve) => {
    finish = resolve;
  });
  vi.mocked(systemInventory)
    .mockReset()
    .mockResolvedValueOnce({
      kind: 'applications',
      data: {
        supported: true,
        complete: true,
        applications: [
          { key: 'aa', name: 'Studio', scope: 'Local', location: '/Applications/Studio.app' },
        ],
      },
    })
    .mockReturnValueOnce(pending)
    .mockResolvedValueOnce(sample(21));
  try {
    render(<ApplicationsWorkspace />);
    fireEvent.click(await screen.findByRole('button', { name: /Studio/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Start live' }));
    await waitFor(() => expect(systemInventory).toHaveBeenCalledTimes(2));
    hidden.mockReturnValue(true);
    fireEvent(document, new Event('visibilitychange'));
    hidden.mockReturnValue(false);
    fireEvent(document, new Event('visibilitychange'));
    expect(systemInventory).toHaveBeenCalledTimes(2);
    finish(sample(99));
    expect(
      await screen.findByRole('img', { name: /Application CPU history.*21.0%/ }),
    ).toBeVisible();
    expect(screen.getByRole('img', { name: /Application CPU history/ })).not.toHaveAccessibleName(
      /99.0%/,
    );
    expect(systemInventory).toHaveBeenCalledTimes(3);
    fireEvent.click(screen.getByRole('button', { name: 'Pause live' }));
  } finally {
    hidden.mockRestore();
  }
});

it('pages one expanded group at a time without selecting an app or resampling', async () => {
  vi.mocked(systemInventory)
    .mockReset()
    .mockResolvedValueOnce({
      kind: 'applications',
      data: {
        supported: true,
        complete: true,
        applications: [
          { name: 'Alpha', key: 'aa', scope: 'Local', location: '/Applications/Alpha.app' },
          { name: 'Beta', key: 'bb', scope: 'Local', location: '/Applications/Beta.app' },
        ],
      },
    })
    .mockResolvedValueOnce({
      kind: 'processes',
      data: {
        supported: true,
        complete: true,
        unavailable: 0,
        processes: Array.from({ length: 2048 }, (_, i) => ({
          pid: i + 1,
          name: 'Worker',
          appKey: i === 2047 ? 'bb' : 'aa',
          monitorOnlyReason: 'identityUnknown' as const,
        })),
      },
    });
  render(<ApplicationsWorkspace />);
  await screen.findByText('Alpha');
  fireEvent.click(screen.getByRole('button', { name: 'Check activity' }));
  const toggle = await screen.findByRole('button', { name: 'Matched processes for Alpha' });
  fireEvent.click(toggle);
  const group = within(screen.getByRole('region', { name: 'Processes in Alpha' }));
  expect(group.getAllByRole('row')).toHaveLength(41);
  expect(group.queryByText('PID 41')).toBeNull();
  fireEvent.click(group.getByRole('button', { name: /Next/ }));
  expect(group.getByText('PID 41')).toBeVisible();
  expect(group.queryByText('PID 1')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Matched processes for Beta' }));
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('region', { name: 'Processes in Alpha' })).toBeNull();
  expect(screen.getByText('PID 2048')).toBeVisible();
  expect(screen.getByText('Select an application')).toBeVisible();
  expect(vi.mocked(systemInventory).mock.calls).toEqual([['applications'], ['processes']]);
});

it('serializes manual samples across pause and interval changes and rejects a stale reveal', async () => {
  const host = { kind: 'resources' as const, data: { cpuPercent: 20 } };
  const processes = {
    kind: 'processes' as const,
    data: {
      supported: true,
      complete: true,
      unavailable: 0,
      processes: [
        {
          pid: 42,
          instanceId: '42:1',
          name: 'Editor',
          appKey: 'ab'.repeat(40),
          appName: 'Editor',
          monitorOnlyReason: 'critical' as const,
        },
      ],
    },
  };
  let release!: (sample: typeof host) => void;
  const pending = new Promise<typeof host>((resolve) => {
    release = resolve;
  });
  const calls = vi
    .mocked(systemInventory)
    .mockReset()
    .mockResolvedValueOnce(host)
    .mockResolvedValueOnce(processes)
    .mockReturnValueOnce(pending)
    .mockResolvedValueOnce(host)
    .mockResolvedValueOnce(processes)
    .mockRejectedValueOnce(Error('/private/app'));
  render(<SystemMonitorWorkspace processesOnly />);
  const row = await screen.findByRole('button', { name: /Inspect Editor/ });
  const button = (name: string) => screen.getByRole('button', { name });
  fireEvent.click(button('Pause'));
  fireEvent.click(button('Sample now'));
  expect(button('Sample now')).toBeDisabled();
  fireEvent.change(screen.getByRole('combobox', { name: 'Sampling interval' }), {
    target: { value: '5000' },
  });
  fireEvent.click(button('Sample now'));
  expect(calls).toHaveBeenCalledTimes(3);
  release(host);
  await waitFor(() => expect(button('Sample now')).toBeEnabled());
  fireEvent.click(button('Sample now'));
  await waitFor(() => expect(calls).toHaveBeenCalledTimes(5));
  expect(button('Resume')).toBeVisible();
  fireEvent.contextMenu(row);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Reveal application' }));
  expect(calls).toHaveBeenLastCalledWith('revealApplication', 'ab'.repeat(40));
  expect(await screen.findByText(/Could not reveal the application/)).toBeVisible();
  expect(screen.queryByText(/private\/app/)).toBeNull();
});

it.each([false, true])(
  'bounds hidden host sampling and excludes process lists with opt-in %s',
  async (background) => {
    vi.useFakeTimers();
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    try {
      localStorage.setItem(
        activityKey,
        JSON.stringify({ intervalMs: 3000, background, notifications: false }),
      );
      vi.mocked(systemInventory)
        .mockReset()
        .mockImplementation(async (...[action]) =>
          action === 'processes'
            ? {
                kind: 'processes',
                data: { supported: false, complete: false, unavailable: 0, processes: [] },
              }
            : { kind: 'resources', data: { cpuPercent: 10 } },
        );
      const panel = render(<SystemMonitorWorkspace />);
      const advance = async (ms: number) =>
        act(async () => {
          await vi.advanceTimersByTimeAsync(ms);
        });
      await advance(9999);
      expect(systemInventory).not.toHaveBeenCalled();
      await advance(20001);
      expect(systemInventory).toHaveBeenCalledTimes(background ? 3 : 0);
      expect(
        vi.mocked(systemInventory).mock.calls.every(([action]) => action === 'resources'),
      ).toBe(true);
      visibility.mockReturnValue('visible');
      fireEvent(document, new Event('visibilitychange'));
      await advance(background ? 0 : 3000);
      expect(systemInventory).toHaveBeenLastCalledWith('processes');
      fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
      const count = vi.mocked(systemInventory).mock.calls.length;
      visibility.mockReturnValue('hidden');
      fireEvent(document, new Event('visibilitychange'));
      await advance(30000);
      expect(systemInventory).toHaveBeenCalledTimes(count);
      panel.unmount();
      await advance(30000);
      expect(systemInventory).toHaveBeenCalledTimes(count);
    } finally {
      visibility.mockRestore();
      vi.useRealTimers();
    }
  },
);

it('keeps empty host readings distinct from a successful sample and preserves a valid process sample', async () => {
  vi.mocked(systemInventory)
    .mockReset()
    .mockResolvedValueOnce({
      kind: 'resources',
      data: { gpuIssue: 'unsupported', thermalSupported: false },
    })
    .mockResolvedValueOnce({
      kind: 'processes',
      data: { supported: true, complete: true, processes: [], unavailable: 0 },
    });
  render(<SystemMonitorWorkspace />);
  await screen.findByText('No processes were reported.');
  expect(screen.getByRole('alert')).toHaveTextContent('System readings unavailable.');
  expect(screen.queryByText('Live sampling')).toBeNull();
  expect(screen.queryByText('Last successful sample')).toBeNull();
});

it('clears stale application authority during retry and ignores a mismatched response', async () => {
  const gateway = vi
    .mocked(systemInventory)
    .mockReset()
    .mockResolvedValueOnce({
      kind: 'applications',
      data: {
        supported: true,
        complete: true,
        applications: [
          { key: 'aa', name: 'Editor', scope: 'Local', location: '/Applications/Editor.app' },
        ],
      },
    })
    .mockResolvedValueOnce({ kind: 'resources', data: {} })
    .mockResolvedValueOnce({
      kind: 'applications',
      data: { supported: true, complete: false, applications: [] },
    });
  render(<ApplicationsWorkspace />);
  fireEvent.click(await screen.findByRole('button', { name: /Editor/ }));
  expect(screen.getByText('Measure bundle size')).toBeEnabled();
  fireEvent.click(screen.getByText('Refresh'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Application inventory unavailable.');
  expect(screen.queryByText('Measure bundle size')).toBeNull();
  expect(screen.queryByText('No applications found.')).toBeNull();
  fireEvent.click(screen.getByText('Refresh'));
  await screen.findByText('Application inventory incomplete.');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(gateway).toHaveBeenCalledTimes(3);
});
