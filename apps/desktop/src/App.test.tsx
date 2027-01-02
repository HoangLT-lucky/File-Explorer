import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { App } from './App';
import * as gateway from './gateway';
import { defaultWorkspace, ShellController } from './shell/controller';
import { tab } from './shell/session';
vi.mock('./gateway', () => ({
  systemInventory: vi.fn().mockResolvedValue({ kind: 'activityRetention', data: 500 }),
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
  quitShell: vi.fn().mockResolvedValue({ kind: 'checkpoint', attempt: '1' }),
  closeWindow: vi.fn(),
  quitIdle: vi.fn(),
  dismissQuit: vi.fn().mockResolvedValue(undefined),
  quitReady: vi.fn().mockResolvedValue(undefined),
}));
beforeEach(() => {
  vi.mocked(gateway.restoreShell).mockResolvedValue(defaultWorkspace());
});
describe('desktop shell', () => {
  it('routes the native System Activity menu command to the selected tab', async () => {
    render(<App />);
    await screen.findByText('Desktop connected', { exact: false });
    const command = vi.mocked(gateway.shellEvents).mock.calls.at(-1)![0];
    act(() => command('system-activity'));
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Overview' })).toHaveFocus());
    fireEvent.click(screen.getByRole('tab', { name: 'Applications' }));
    act(() => command('system-activity'));
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Applications' })).toHaveFocus());
  });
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
  await waitFor(() => expect(screen.getByLabelText('History retention')).toHaveValue('500'));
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

it('searches real settings, persists new pane defaults and applies them to browse requests', async () => {
  localStorage.removeItem('explorer.folder-defaults.v1');
  render(<App />);
  await screen.findByText('Desktop connected', { exact: false });
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  const search = screen.getByRole('searchbox', { name: 'Search settings' });
  fireEvent.change(search, { target: { value: 'hidden files' } });
  expect(screen.getByLabelText('Show hidden files')).toBeVisible();
  expect(screen.queryByLabelText('Window style')).not.toBeInTheDocument();
  fireEvent.click(screen.getByLabelText('Show hidden files'));
  fireEvent.change(screen.getByLabelText('Default sort'), { target: { value: 'size' } });
  expect(JSON.parse(localStorage.getItem('explorer.folder-defaults.v1')!)).toMatchObject({
    hidden: true,
    sort: 'size',
  });
  fireEvent.change(search, { target: { value: 'no-such-setting' } });
  expect(screen.getByText('No matching settings')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Show all settings' }));
  expect(screen.getByLabelText('Window style')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Explorer' }));
  fireEvent.click(screen.getByRole('button', { name: 'New tab' }));
  await waitFor(() =>
    expect(gateway.browseDirectory).toHaveBeenCalledWith(
      expect.objectContaining({ includeHidden: true, sort: 'size' }),
      expect.anything(),
    ),
  );
  localStorage.removeItem('explorer.folder-defaults.v1');
});

it('shares disk-analysis preferences with the real storage workspace and resets only the chosen category', async () => {
  localStorage.removeItem('storage:conservative');
  localStorage.removeItem('storage:excluded');
  localStorage.setItem('explorer.photos.size', '250');
  const first = tab('Fixture');
  first.panes[0].history[0] = { label: 'Fixture', path: { Unix: [47, 97] } };
  vi.mocked(gateway.restoreShell).mockResolvedValueOnce({
    ...defaultWorkspace(),
    tabs: ['Fixture'],
    sessionData: JSON.stringify({ version: 1, tabs: [first], closed: [] }),
  });
  render(<App />);
  await screen.findByText('Desktop connected', { exact: false });
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search settings' }), {
    target: { value: 'conservative' },
  });
  fireEvent.click(screen.getByLabelText('Conservative disk analysis'));
  fireEvent.change(screen.getByLabelText('Additional names to skip'), {
    target: { value: 'tmp/cache' },
  });
  expect(screen.getByText('Invalid exclusion names.', { exact: false })).toBeVisible();
  fireEvent.change(screen.getByLabelText('Additional names to skip'), {
    target: { value: 'node_modules\n.cache' },
  });
  expect(localStorage.getItem('storage:conservative')).toBe('true');
  expect(localStorage.getItem('storage:excluded')).toBe('node_modules\n.cache');
  fireEvent.click(screen.getByRole('button', { name: 'Explorer' }));
  fireEvent.click(screen.getByRole('button', { name: 'Analyze folder' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Analyze current folder' }));
  expect(gateway.storageUsage).toHaveBeenCalledWith(
    { Unix: [47, 97] },
    expect.objectContaining({ conservative: true, exclusions: ['node_modules', '.cache'] }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search settings' }), {
    target: { value: 'conservative' },
  });
  const dialog = document.querySelector('dialog.ui-dialog') as HTMLDialogElement;
  // jsdom lacks native modal methods; native focus/keyboard behavior is tested separately.
  dialog.showModal = () => {
    dialog.setAttribute('open', '');
  };
  dialog.close = () => {
    dialog.removeAttribute('open');
  };
  fireEvent.click(screen.getByRole('button', { name: 'Reset Storage & cleanup' }));
  expect(screen.getByRole('dialog', { name: 'Restore defaults?' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Restore defaults' }));
  expect(localStorage.getItem('storage:conservative')).toBe('false');
  expect(localStorage.getItem('storage:excluded')).toBe('');
  expect(localStorage.getItem('explorer.photos.size')).toBe('250');
  localStorage.removeItem('explorer.photos.size');
});

it('remembers the inspector setting when leaving and revisiting file workspaces', async () => {
  render(<App />);
  await screen.findByText('Desktop connected', { exact: false });
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search settings' }), {
    target: { value: 'inspector width' },
  });
  const inspector = screen.getByLabelText('Show inspector in file workspaces');
  expect(inspector).toBeChecked();
  fireEvent.click(inspector);
  fireEvent.click(screen.getByRole('button', { name: 'Explorer' }));
  expect(screen.getByRole('button', { name: 'Toggle preview' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search settings' }), {
    target: { value: 'inspector width' },
  });
  expect(screen.getByLabelText('Show inspector in file workspaces')).not.toBeChecked();
  localStorage.removeItem('explorer.layouts.v3');
});

it('keeps workspace links in a left rail and exposes contextual application commands', async () => {
  localStorage.setItem('explorer.top-menu.v1', '"always"');
  localStorage.removeItem('explorer.layouts.v3');
  vi.mocked(gateway.restoreShell).mockResolvedValue({ ...defaultWorkspace(), sidebarOpen: false });
  render(<App />);
  try {
    await screen.findByText('Desktop connected', { exact: false });
    const nav = screen.getByRole('navigation', { name: 'Workspaces' });
    expect(nav).toHaveClass('workspace-rail');
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.queryByLabelText('Top menu visibility')).toBeNull();
    const appMenu = screen.getByRole('button', { name: 'Application menu' });
    fireEvent.click(appMenu);
    expect(screen.queryByRole('menuitem', { name: /Toggle preview/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Show top menu' })).toBeNull();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Explorer' }));
    fireEvent.click(appMenu);
    expect(screen.getByRole('menuitem', { name: /Toggle preview/ })).toBeVisible();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Toggle sidebar' }));
    expect(screen.getByRole('complementary', { name: 'Navigation sidebar' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Storage' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Large Files' }));
    expect(await screen.findByRole('heading', { name: 'Large Files' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Large Files' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.queryByRole('combobox', { name: 'Storage view' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Toggle sidebar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open storage sections' }));
    expect(screen.getByRole('button', { name: 'Large Files' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Cleanup Review' }));
    expect(screen.getByRole('region', { name: 'Cleanup review' })).toBeVisible();
    expect(screen.queryByRole('combobox', { name: 'Disk analysis scope' })).toBeNull();
  } finally {
    localStorage.removeItem('explorer.top-menu.v1');
    localStorage.removeItem('explorer.layouts.v3');
  }
});

it('navigates a native mounted path in Photography even when the original folder failed', async () => {
  const mount = { Unix: [47, 109] };
  vi.mocked(gateway.loadVolumes).mockResolvedValueOnce({
    labels: ['Photo disk'],
    complete: true,
    unavailableCount: 0,
    volumes: [
      { label: 'Photo disk', mount, mountIdentity: '9:7', kind: 'External', capacityError: false },
    ],
  });
  render(<App />);
  await screen.findByText('Desktop connected', { exact: false });
  // The application and directory both load inventory; supply a fresh result to the photo pane.
  vi.mocked(gateway.loadVolumes).mockResolvedValueOnce({
    labels: ['Photo disk'],
    complete: true,
    unavailableCount: 0,
    volumes: [
      { label: 'Photo disk', mount, mountIdentity: '9:7', kind: 'External', capacityError: false },
    ],
  });
  fireEvent.click(screen.getByRole('button', { name: 'Photography' }));
  const select = await screen.findByRole('combobox', { name: 'Mounted drives' });
  await waitFor(() => expect(select).toBeEnabled());
  const option = screen.getByRole('option', { name: /Photo disk/ });
  fireEvent.change(select, { target: { value: (option as HTMLOptionElement).value } });
  await waitFor(() =>
    expect(gateway.browseDirectory).toHaveBeenCalledWith(
      expect.objectContaining({ path: mount }),
      expect.anything(),
    ),
  );
  expect(screen.getByRole('button', { name: 'Photography' })).toHaveAttribute(
    'aria-current',
    'page',
  );
});

it('keeps Gallery view separate from Explorer and remembers grid thumbnail size', async () => {
  localStorage.removeItem('explorer.gallery-view.v1');
  localStorage.removeItem('explorer.grid-thumbnail-size.v1');
  render(<App />);
  await screen.findByText('Desktop connected', { exact: false });
  const view = () => screen.getByRole('combobox', { name: 'View mode' });
  fireEvent.change(view(), { target: { value: 'grid' } });
  fireEvent.change(screen.getByRole('slider', { name: 'Explorer thumbnail size' }), {
    target: { value: '240' },
  });
  expect(localStorage.getItem('explorer.grid-thumbnail-size.v1')).toBe('240');
  fireEvent.click(screen.getByRole('button', { name: 'Gallery' }));
  expect(view()).toHaveValue('gallery');
  fireEvent.change(view(), { target: { value: 'details' } });
  fireEvent.click(screen.getByRole('button', { name: 'Explorer' }));
  expect(view()).toHaveValue('grid');
  expect(screen.getByRole('slider', { name: 'Explorer thumbnail size' })).toHaveValue('240');
  localStorage.removeItem('explorer.gallery-view.v1');
  localStorage.removeItem('explorer.grid-thumbnail-size.v1');
});

it('preserves global sidebar visibility and width across workspace switches', async () => {
  localStorage.setItem(
    'explorer.layouts.v3',
    JSON.stringify({
      Gallery: {
        sidebarWidth: 140,
        previewWidth: 260,
        sidebarOpen: false,
        previewOpen: false,
        dual: false,
      },
    }),
  );
  render(<App />);
  await screen.findByText('Desktop connected', { exact: false });
  expect(screen.getByRole('complementary', { name: 'Navigation sidebar' })).toBeVisible();
  const width = screen
    .getByRole('separator', { name: 'Resize sidebar' })
    .getAttribute('aria-valuenow');
  fireEvent.click(screen.getByRole('button', { name: 'Gallery' }));
  expect(screen.getByRole('complementary', { name: 'Navigation sidebar' })).toBeVisible();
  expect(screen.getByRole('separator', { name: 'Resize sidebar' })).toHaveAttribute(
    'aria-valuenow',
    width,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Toggle sidebar' }));
  fireEvent.click(screen.getByRole('button', { name: 'Explorer' }));
  expect(screen.getByRole('navigation', { name: 'Workspaces' })).toHaveClass('workspace-rail');
  localStorage.removeItem('explorer.layouts.v3');
});

it('opens a sidebar drive from Storage with the original native path', async () => {
  const mount = { Unix: [47, 86, 111, 108, 117, 109, 101, 115, 47, 255] };
  const loader = vi.mocked(gateway.loadVolumes);
  loader.mockResolvedValue({
    labels: ['External SSD'],
    complete: true,
    unavailableCount: 0,
    volumes: [
      {
        label: 'External SSD',
        mount,
        mountIdentity: '3:7',
        kind: 'External',
        capacityError: false,
      },
    ],
  });
  try {
    render(<App />);
    await screen.findByText('Desktop connected', { exact: false });
    fireEvent.click(screen.getByRole('button', { name: 'Storage' }));
    const drives = await screen.findByRole('group', { name: 'Mounted drives' });
    const button = Array.from(drives.querySelectorAll('button')).find(
      (item) => item.getAttribute('aria-label') === 'External SSD',
    )!;
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() =>
      expect(gateway.browseDirectory).toHaveBeenCalledWith(
        expect.objectContaining({ path: mount }),
        expect.anything(),
      ),
    );
    expect(screen.getByRole('button', { name: 'Explorer' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  } finally {
    loader.mockResolvedValue({ labels: ['Local disk'], complete: false, unavailableCount: 1 });
  }
});

describe('shutdown protection', () => {
  it('discards a late idle reply after Continue working', async () => {
    const c = new ShellController();
    await c.start();
    vi.mocked(gateway.quitShell).mockResolvedValueOnce({ kind: 'review', token: '41' });
    await c.shutdown();
    c.waitForTasks();
    let resolveIdle!: (idle: boolean) => void;
    vi.mocked(gateway.quitIdle).mockReturnValueOnce(
      new Promise<boolean>((resolve) => {
        resolveIdle = resolve;
      }),
    );
    const wait = c.checkWait();
    const count = vi.mocked(gateway.quitShell).mock.calls.length;
    c.continueWorking();
    resolveIdle(true);
    await wait;
    expect(c.state.phase).toBe('ready');
    expect(c.state.quitReview).toBeNull();
    expect(gateway.dismissQuit).toHaveBeenCalledWith('41');
    expect(gateway.quitShell).toHaveBeenCalledTimes(count);
    c.dispose();
  });

  it('waits on a secondary close and keeps it open when the host is unavailable', async () => {
    const c = new ShellController();
    await c.start();
    vi.mocked(gateway.closeWindow).mockResolvedValueOnce({ kind: 'windowBusy' });
    await c.closeWindow();
    const count = vi.mocked(gateway.quitShell).mock.calls.length;
    await c.cancelAndQuit();
    c.waitForTasks();
    vi.mocked(gateway.quitIdle).mockRejectedValueOnce(new Error('private'));
    await c.checkWait();
    expect(c.state.phase).toBe('ready');
    expect(c.state.quitReview).toBeNull();
    expect(gateway.quitShell).toHaveBeenCalledTimes(count);
    expect(c.state.notices.at(-1)?.message).toContain('stay open');
    c.dispose();
  });

  it('routes last-window cancellation through a single checkpoint and ignores stale aborts', async () => {
    const c = new ShellController();
    await c.start();
    vi.mocked(gateway.closeWindow).mockResolvedValueOnce({ kind: 'review', token: '49' });
    vi.mocked(gateway.quitShell).mockResolvedValueOnce({ kind: 'checkpoint', attempt: '50' });
    await c.closeWindow();
    await c.cancelAndQuit();
    expect(gateway.quitShell).toHaveBeenLastCalledWith('49');
    expect(gateway.quitReady).toHaveBeenLastCalledWith('50', true);
    const count = vi.mocked(gateway.quitReady).mock.calls.length;
    await c.checkpointQuit('50');
    c.quitAborted('48');
    expect(c.state.phase).toBe('closing');
    expect(gateway.quitReady).toHaveBeenCalledTimes(count);
    c.quitAborted('50');
    expect(c.state.phase).toBe('ready');
    c.dispose();
  });

  it('reports a failed checkpoint without a successful acknowledgement', async () => {
    const c = new ShellController();
    await c.start();
    vi.mocked(gateway.saveShell).mockRejectedValueOnce(new Error('private'));
    await c.checkpointQuit('56');
    expect(gateway.quitReady).toHaveBeenLastCalledWith('56', false);
    expect(c.state.phase).toBe('ready');
    expect(c.state.notices.at(-1)?.message).not.toContain('private');
    c.dispose();
  });

  it('shows the journal count on restart without replaying operations', async () => {
    const c = new ShellController();
    vi.mocked(gateway.announceReady).mockResolvedValueOnce({
      unclean: true,
      interrupted: 2,
      restoredBackup: false,
      cacheRepairs: 0,
    });
    await c.start();
    expect(c.state.notices.map((n) => n.message)).toEqual([
      expect.stringContaining('closed unexpectedly'),
      expect.stringContaining('2 unfinished file operations'),
    ]);
    c.dispose();
  });
});
