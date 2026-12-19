import { describe, it, expect, vi, afterEach } from 'vitest';
import { ShellController, defaultWorkspace } from './controller';
import { restoreSession, tab } from './session';
import * as gateway from '../gateway';
vi.mock('../gateway', () => ({
  restoreShell: vi.fn().mockImplementation(async () => defaultWorkspace()),
  saveShell: vi.fn().mockResolvedValue(undefined),
  getStatus: vi.fn().mockResolvedValue({ profile: 'test' }),
  announceReady: vi.fn().mockResolvedValue(undefined),
  openWindow: vi.fn().mockResolvedValue(undefined),
  closeWindow: vi.fn().mockResolvedValue(undefined),
}));
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});
describe('Phase 23 recovery', () => {
  it('reports recovery without replaying or saving anything on startup', async () => {
    vi.mocked(gateway.announceReady).mockResolvedValueOnce({
      unclean: true,
      restoredBackup: true,
      cacheRepairs: 1,
      interrupted: 3,
    });
    const c = new ShellController();
    await c.start();
    expect(c.state.phase).toBe('ready');
    expect(c.state.notices.map((n) => n.message).join(' ')).toMatch(/backup.*thumbnails.*journal/);
    expect(gateway.saveShell).not.toHaveBeenCalled();
    c.dispose();
  });
});

describe('Phase 09 sessions', () => {
  it('preserves identities, history and view state through reordering, close others and reopening', () => {
    const c = new ShellController();
    c.navigate('/one');
    c.navigate('/two');
    const original = c.active.id;
    c.patchTab({ query: 'photos', split: 'horizontal', synchronized: true });
    c.updatePane(original, 0, {
      ...c.active.panes[0],
      scroll: 1600,
      selection: { anchor: 5, focus: 5, start: 5, end: 5, toggles: [8] },
    });
    c.duplicateTab();
    expect(c.active.id).not.toBe(original);
    expect(c.active.panes[0].scroll).toBe(1600);
    c.newTab();
    c.navigate('/three');
    c.reorderTab(0, 2);
    expect(c.active.panes[0].history.at(-1)?.label).toBe('/three');
    c.closeTab(0);
    c.workspace({ activeTab: 1 });
    expect(c.active.id).toBe(original);
    c.travel(-1);
    expect(c.state.workspace.tabs[1]).toBe('/one');
    c.closeOthers();
    expect(c.active.id).toBe(original);
    c.reopenTab();
    expect(c.active.panes[0].history.at(-1)?.label).toBe('/three');
    c.dispose();
  });
  it('restores a committed checkpoint after a renderer disappears, without shutdown', async () => {
    const c = new ShellController();
    await c.start();
    vi.useFakeTimers();
    c.navigate('/recovered');
    c.patchTab({ split: 'vertical', query: 'png', splitRatio: 65, activePane: 1 });
    c.updatePane(c.active.id, 1, {
      history: [{ label: '/other', path: { Unix: [47, 255] } }],
      cursor: 0,
      scroll: 900,
    });
    await vi.advanceTimersByTimeAsync(300);
    const saved = vi.mocked(gateway.saveShell).mock.calls.at(-1)![0];
    c.dispose();
    vi.mocked(gateway.restoreShell).mockResolvedValueOnce(saved);
    const restored = new ShellController();
    await restored.start();
    expect(restored.active.panes[1].history[0]?.path).toEqual({ Unix: [47, 255] });
    expect(restored.active.panes[1].scroll).toBe(900);
    expect(restored.state.query).toBe('png');
    expect(restored.active.splitRatio).toBe(65);
    expect(restored.active.activePane).toBe(1);
    restored.travel(-1);
    expect(restored.state.workspace.tabs[0]).toBe('Home');
    restored.dispose();
  });
  it('retains the source on window creation failure and transfers a complete snapshot on success', async () => {
    const c = new ShellController();
    c.navigate('/move');
    const id = c.active.id;
    vi.mocked(gateway.openWindow).mockRejectedValueOnce(Error('failure'));
    await c.newWindow(true);
    expect(c.active.id).toBe(id);
    await c.newWindow(true);
    expect(c.active.id).not.toBe(id);
    const target = vi.mocked(gateway.openWindow).mock.calls.at(-1)![0];
    expect(restoreSession(target.sessionData, target.tabs).tabs[0]?.id).toBe(id);
    c.dispose();
  });
  it('publishes consistent active tabs and filters to subscribers during bulk closes', () => {
    const c = new ShellController();
    c.subscribe(() => {
      expect(c.active).toBeDefined();
      expect(c.active.query).toBe(c.state.query);
      expect(c.state.workspace.tabs).toHaveLength(c.state.session.tabs.length);
    });
    c.search('first');
    c.newTab();
    c.search('second');
    c.closeOthers();
    c.reopenTab();
    expect(c.state.query).toBe('first');
    c.closeTab();
    expect(c.state.query).toBe('second');
    c.dispose();
  });
  it('bounds 256 inactive tab snapshots without opening directories', () => {
    const c = new ShellController();
    const start = performance.now();
    for (let i = 0; i < 300; i++) c.newTab();
    expect(c.state.session.tabs).toHaveLength(256);
    const json = JSON.stringify(c.state.session);
    expect(json.length).toBeLessThan(150_000);
    expect(restoreSession(json, c.state.workspace.tabs).tabs).toHaveLength(256);
    expect(performance.now() - start).toBeLessThan(2000);
    c.dispose();
  });
  it('keeps pane focus and split size independent across tabs and accepts legacy sessions', () => {
    const c = new ShellController();
    c.patchTab({ split: 'vertical', activePane: 1, splitRatio: 65 });
    const original = c.active.id;
    c.newTab();
    expect(c.active.splitRatio).toBeUndefined();
    c.patchTab({ split: 'horizontal', activePane: 0, splitRatio: 30 });
    c.workspace({ activeTab: 0 });
    expect(c.active.id).toBe(original);
    expect(c.active.activePane).toBe(1);
    expect(c.active.splitRatio).toBe(65);
    c.workspace({ activeTab: 1 });
    expect(c.active.splitRatio).toBe(30);
    const a = tab();
    const raw = { version: 1, tabs: [a], closed: [] };
    expect(restoreSession(JSON.stringify(raw), ['Home']).tabs[0]?.id).toBe(a.id);
    a.splitRatio = 100;
    expect(restoreSession(JSON.stringify(raw), ['Home']).tabs[0]?.id).not.toBe(a.id);
    c.dispose();
  });
  it('rejects malformed history, paths and duplicate identities', () => {
    const a = tab();
    const raw = { version: 1, tabs: [a], closed: [] };
    a.panes[0].cursor = 10;
    expect(restoreSession(JSON.stringify(raw), ['Home']).tabs[0]?.id).not.toBe(a.id);
    a.panes[0].cursor = 0;
    a.panes[0].history[0]!.path = { Unix: [999] };
    expect(restoreSession(JSON.stringify(raw), ['Home']).tabs[0]?.id).not.toBe(a.id);
    expect(restoreSession('{broken', ['Home']).tabs).toHaveLength(1);
  });
});
