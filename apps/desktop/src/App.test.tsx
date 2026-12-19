import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { App } from './App';
import * as gateway from './gateway';
import { defaultWorkspace, ShellController } from './shell/controller';
import { tab } from './shell/session';
vi.mock('./gateway', () => ({
  releaseDirectory: vi.fn().mockResolvedValue(undefined),
  storageHistory: vi.fn().mockResolvedValue({ scans: [] }),
  storageFiles: vi
    .fn()
    .mockResolvedValue({ jobId: '2', items: [], offset: 0, total: 0, partial: false }),
  browseDirectory: vi.fn().mockRejectedValue(new Error('unavailable')),
  storageUsage: vi.fn().mockResolvedValue({
    nodes: [],
    files: '0',
    errors: '0',
    excluded: '0',
    partial: false,
    finished: false,
  }),
  loadVolumes: vi
    .fn()
    .mockResolvedValue({ labels: ['Local disk'], complete: false, unavailableCount: 1 }),
  getStatus: vi.fn().mockResolvedValue({ profile: 'development' }),
  restoreShell: vi.fn(),
  saveShell: vi.fn().mockResolvedValue(undefined),
  announceReady: vi.fn().mockResolvedValue(undefined),
  shellEvents: vi.fn().mockResolvedValue(() => {}),
  taskStatus: vi.fn().mockResolvedValue({
    jobs: [],
    events: [],
    version: 1,
    latestSequence: '0',
    resyncRequired: true,
  }),
  simulateJob: vi.fn().mockResolvedValue(undefined),
  controlTask: vi.fn().mockResolvedValue(undefined),
  quitShell: vi.fn().mockResolvedValue(undefined),
}));
beforeEach(() => {
  vi.mocked(gateway.restoreShell).mockResolvedValue(defaultWorkspace());
});
describe('desktop shell', () => {
  it('shows native volume results and partial availability with retry', async () => {
    render(<App />);
    await screen.findByText('Desktop connected', { exact: false });
    fireEvent.click(screen.getByRole('button', { name: 'Volumes' }));
    expect(await screen.findByText('Local disk')).toBeVisible();
    expect(screen.getByText('Some volumes are unavailable', { exact: false })).toBeVisible();
    vi.mocked(gateway.loadVolumes).mockRejectedValueOnce(new Error('private'));
    fireEvent.click(screen.getByRole('button', { name: 'Refresh volumes' }));
    expect(await screen.findByText('Volumes unavailable')).toBeVisible();
  });

  it('restores the shell, tabs, panels and keyboard commands', async () => {
    render(<App />);
    await screen.findByText('Desktop connected', { exact: false });
    expect(screen.getByRole('complementary', { name: 'Preview and properties' })).toBeVisible();
    fireEvent.keyDown(document, { key: 't', ctrlKey: true });
    expect(screen.getAllByRole('tab')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Toggle sidebar' }));
    expect(
      screen.queryByRole('complementary', { name: 'Navigation sidebar' }),
    ).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('separator', { name: 'Resize preview' }), {
      key: 'ArrowLeft',
    });
    expect(screen.getByRole('separator', { name: 'Resize preview' })).toHaveAttribute(
      'aria-valuenow',
      '270',
    );
    expect(gateway.announceReady).toHaveBeenCalled();
  });
  it('recovers from unavailable startup without revealing private errors', async () => {
    vi.mocked(gateway.restoreShell).mockRejectedValueOnce(new Error('/secret/path'));
    render(<App />);
    expect(await screen.findByRole('alert')).not.toHaveTextContent('/secret');
    fireEvent.click(screen.getByRole('button', { name: 'Check connection' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    fireEvent(window, new Event('offline'));
  });
  it('navigates history independently and bounds tabs', () => {
    const c = new ShellController();
    c.navigate('Recent');
    c.newTab();
    c.navigate('Volumes');
    c.travel(-1);
    expect(c.state.workspace.tabs).toEqual(['Recent', 'Home']);
    for (let i = 0; i < 260; i++) c.newTab();
    expect(c.state.workspace.tabs).toHaveLength(256);
    c.dispose();
  });
  it('waits for durable save before quit and keeps window open on failure', async () => {
    const c = new ShellController();
    await c.start();
    vi.mocked(gateway.saveShell).mockRejectedValueOnce(new Error('disk unavailable'));
    const calls = vi.mocked(gateway.quitShell).mock.calls.length;
    await c.shutdown();
    expect(gateway.quitShell).toHaveBeenCalledTimes(calls);
    expect(c.state.phase).toBe('ready');
    await c.shutdown();
    expect(gateway.quitShell).toHaveBeenCalledTimes(calls + 1);
    c.dispose();
  });
  it('opens context commands with keyboard and restores focus on Escape', async () => {
    render(<App />);
    await screen.findByText('Desktop connected', { exact: false });
    const main = screen.getByRole('tabpanel');
    main.focus();
    fireEvent.keyDown(main, { key: 'F10', shiftKey: true });
    expect(screen.getByRole('menu')).toBeVisible();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(main).toHaveFocus();
  });
});

it('reorders shell tabs without losing the active tab or its history', () => {
  const controller = new ShellController();
  controller.navigate('Documents');
  controller.newTab();
  controller.navigate('Pictures');
  controller.reorderTab(1, 0);
  expect(controller.state.workspace.tabs).toEqual(['Pictures', 'Documents']);
  expect(controller.state.workspace.activeTab).toBe(0);
  controller.travel(-1);
  expect(controller.state.workspace.tabs).toEqual(['Home', 'Documents']);
  controller.dispose();
});

it('applies task deltas, ignores unchanged polls and replaces jobs after a cursor gap', async () => {
  const shell = new ShellController();
  shell.state.phase = 'ready';
  const job = {
    id: '1',
    completed: '0',
    attempt: 1,
    kind: 'DirectoryScan',
    priority: 'Interactive',
    pauseSupported: false,
    state: 'Running',
  } as const;
  const full = { jobs: [job], events: [], version: 1, latestSequence: '4', resyncRequired: true };
  const poll = vi.mocked(gateway.taskStatus);
  poll
    .mockResolvedValueOnce(full)
    .mockResolvedValueOnce({ ...full, jobs: [], resyncRequired: false })
    .mockResolvedValueOnce({
      ...full,
      jobs: [],
      resyncRequired: false,
      latestSequence: '6',
      events: [
        { sequence: '5', job: { ...job, id: '2' }, removed: false },
        { sequence: '6', job, removed: true },
      ],
    })
    .mockResolvedValueOnce({ ...full, jobs: [], latestSequence: '2000' });
  await shell.poll();
  expect(poll).toHaveBeenLastCalledWith('0');
  const saved = shell.state;
  await shell.poll();
  expect(poll).toHaveBeenLastCalledWith('4');
  expect(shell.state).toBe(saved);
  await shell.poll();
  expect(shell.state.jobs.map((item) => item.id)).toEqual(['2']);
  await shell.poll();
  expect(poll).toHaveBeenLastCalledWith('6');
  expect(shell.state.jobs).toEqual([]);
});

it('persists material preference separately from reduced transparency', async () => {
  localStorage.setItem('explorer.material.v1', JSON.stringify('solid'));
  const { container, unmount } = render(<App />);
  await screen.findByText('Desktop connected', { exact: false });
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  const choice = screen.getByLabelText('Window style');
  expect(choice).toHaveValue('solid');
  fireEvent.change(choice, { target: { value: 'frosted' } });
  const shell = container.querySelector('.app-shell');
  expect(shell).toHaveAttribute('data-material-preference', 'frosted');
  fireEvent.click(screen.getByLabelText('Reduce transparency'));
  expect(shell).toHaveAttribute('data-material', 'solid');
  expect(shell).toHaveAttribute('data-material-preference', 'frosted');
  expect(JSON.parse(localStorage.getItem('explorer.material.v1')!)).toBe('frosted');
  expect(JSON.parse(localStorage.getItem('explorer.reduce-transparency.v1')!)).toBe(true);
  unmount();
  render(<App />);
  await screen.findByText('Desktop connected', { exact: false });
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  expect(screen.getByLabelText('Window style')).toHaveValue('frosted');
  expect(screen.getByLabelText('Reduce transparency')).toBeChecked();
  localStorage.removeItem('explorer.material.v1');
  localStorage.removeItem('explorer.reduce-transparency.v1');
});

it('keeps a split layout while visiting settings and restores the independent tab context', async () => {
  render(<App />);
  await screen.findByText('Desktop connected', { exact: false });
  fireEvent.click(screen.getByRole('button', { name: 'Dual pane' }));
  const handle = screen.getByRole('separator', { name: 'Resize split panes' });
  fireEvent.keyDown(handle, { key: 'ArrowRight' });
  expect(handle).toHaveAttribute('aria-valuenow', '55');
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  expect(screen.queryByRole('tablist', { name: 'Locations' })).not.toBeInTheDocument();
  expect(screen.queryByRole('navigation', { name: 'Navigation toolbar' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Toggle preview' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Explorer' }));
  expect(screen.getByRole('separator', { name: 'Resize split panes' })).toHaveAttribute(
    'aria-valuenow',
    '55',
  );
});

it('uses the active tab native pane path for a storage scan, not a stale preview root', async () => {
  const first = tab('Primary');
  first.split = 'vertical';
  first.activePane = 1;
  first.panes[0].history[0] = { label: 'Primary', path: { Unix: [47, 97] } };
  first.panes[1].history[0] = { label: 'Secondary', path: { Unix: [47, 98] } };
  const other = tab('Other');
  other.panes[0].history[0] = { label: 'Other', path: { Unix: [47, 99] } };
  vi.mocked(gateway.restoreShell).mockResolvedValueOnce({
    ...defaultWorkspace(),
    tabs: ['Primary', 'Other'],
    sessionData: JSON.stringify({ version: 1, tabs: [first, other], closed: [] }),
  });
  render(<App />);
  await screen.findByText('Desktop connected', { exact: false });
  fireEvent.click(screen.getByRole('button', { name: 'Analyze folder' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Analyze current folder' }));
  expect(gateway.storageUsage).toHaveBeenCalledWith({ Unix: [47, 98] }, expect.anything());
  fireEvent.click(screen.getByRole('tab', { name: 'Other' }));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Analyze current folder' })).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Analyze current folder' }));
  expect(gateway.storageUsage).toHaveBeenCalledWith({ Unix: [47, 99] }, expect.anything());
});
