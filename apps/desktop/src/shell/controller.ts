import type { ShellState, TaskManagerStatus } from '@explorer/contracts';
import * as gateway from '../gateway';
import { CommandRegistry } from './commands';
export const defaultWorkspace = (): ShellState => ({
  version: 1,
  tabs: ['Home'],
  activeTab: 0,
  sidebarWidth: 200,
  previewWidth: 260,
  sidebarOpen: true,
  previewOpen: true,
  width: 1100,
  height: 760,
  x: null,
  y: null,
  maximized: false,
});
type Notice = { id: number; message: string };
export class ShellController {
  commands = new CommandRegistry();
  private listeners = new Set<() => void>();
  private saveTimer?: ReturnType<typeof setTimeout>;
  private serialSave: Promise<void> = Promise.resolve();
  private history: Record<number, { entries: string[]; index: number }> = {};
  private generation = 0;
  private noticeId = 0;
  state = {
    workspace: defaultWorkspace(),
    phase: 'loading' as 'loading' | 'ready' | 'unavailable' | 'closing',
    online: navigator.onLine,
    notices: [] as Notice[],
    jobs: [] as TaskManagerStatus['jobs'],
    volumes: null as import('@explorer/contracts').ShellVolumes | null,
    volumePhase: 'idle' as 'idle' | 'loading' | 'ready' | 'unavailable',
    query: '',
    tasksOpen: false,
  };
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  snapshot = () => this.state;
  private update(patch: Partial<typeof this.state>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((fn) => fn());
  }
  constructor() {
    for (const command of [
      { id: 'new-tab', label: 'New tab', shortcut: 'Mod+t', run: () => this.newTab() },
      { id: 'close-tab', label: 'Close tab', shortcut: 'Mod+w', run: () => this.closeTab() },
      {
        id: 'sidebar',
        label: 'Toggle sidebar',
        shortcut: 'Mod+b',
        run: () => this.workspace({ sidebarOpen: !this.state.workspace.sidebarOpen }),
      },
      {
        id: 'preview',
        label: 'Toggle preview',
        shortcut: 'Mod+Shift+p',
        run: () => this.workspace({ previewOpen: !this.state.workspace.previewOpen }),
      },
      {
        id: 'address',
        label: 'Focus address',
        shortcut: 'Mod+l',
        run: () => document.getElementById('address')?.focus(),
      },
      {
        id: 'search',
        label: 'Global search',
        shortcut: 'Mod+f',
        run: () => document.getElementById('search')?.focus(),
      },
      { id: 'back', label: 'Back', shortcut: 'Alt+arrowleft', run: () => this.travel(-1) },
      { id: 'forward', label: 'Forward', shortcut: 'Alt+arrowright', run: () => this.travel(1) },
      {
        id: 'refresh',
        label: 'Reconnect',
        shortcut: 'Mod+r',
        run: () => {
          void this.start();
        },
      },
      {
        id: 'simulate',
        label: 'Simulate background job',
        run: () => {
          void this.simulate();
        },
      },
      {
        id: 'quit',
        label: 'Quit File Explorer',
        shortcut: 'Mod+q',
        run: () => {
          void this.shutdown();
        },
      },
    ])
      this.commands.register(command);
  }
  async start() {
    if (this.state.phase === 'ready') {
      try {
        await gateway.getStatus();
        this.notify('Desktop connection is healthy.');
      } catch {
        this.notify('Desktop connection is unavailable. Please retry.');
      }
      return;
    }
    const generation = ++this.generation;
    this.update({ phase: 'loading' });
    try {
      const workspace = await gateway.restoreShell();
      if (generation !== this.generation) return;
      this.history = {};
      this.update({ workspace, phase: 'ready' });
      if (workspace.tabs[workspace.activeTab] === 'Volumes') void this.refreshVolumes();
      const status = await gateway.getStatus();
      if (status.profile === 'smoke') {
        const { probeShell } = await import('./probe');
        await probeShell(this);
      }
      await gateway.announceReady();
    } catch {
      if (generation === this.generation) this.update({ phase: 'unavailable' });
    }
  }
  workspace(patch: Partial<ShellState>) {
    if (this.state.phase === 'closing') return;
    this.update({ workspace: { ...this.state.workspace, ...patch } });
    this.scheduleSave();
  }
  scheduleSave = () => {
    clearTimeout(this.saveTimer);
    if (this.state.phase === 'ready')
      this.saveTimer = setTimeout(() => {
        void this.save().catch(() => this.notify('Workspace could not be saved.'));
      }, 250);
  };
  private save() {
    const state = this.state.workspace;
    this.serialSave = this.serialSave.catch(() => {}).then(() => gateway.saveShell(state));
    return this.serialSave;
  }
  async shutdown() {
    if (this.state.phase === 'closing') return;
    const ready = this.state.phase === 'ready';
    this.update({ phase: 'closing' });
    clearTimeout(this.saveTimer);
    try {
      if (ready) await this.save();
      await gateway.quitShell();
    } catch {
      this.update({ phase: ready ? 'ready' : 'unavailable' });
      this.notify('Could not save and close. Please retry.');
    }
  }
  dispose() {
    ++this.generation;
    clearTimeout(this.saveTimer);
  }
  notify(message: string) {
    if (this.state.notices.some((n) => n.message === message)) return;
    this.update({ notices: [...this.state.notices.slice(-3), { id: ++this.noticeId, message }] });
  }
  dismiss(id: number) {
    this.update({ notices: this.state.notices.filter((n) => n.id !== id) });
  }
  online(online: boolean) {
    this.update({ online });
  }
  search(query: string) {
    this.update({ query });
  }
  toggleTasks() {
    this.update({ tasksOpen: !this.state.tasksOpen });
  }
  newTab() {
    const w = this.state.workspace;
    if (w.tabs.length >= 32) return this.notify('The 32 tab limit has been reached.');
    this.workspace({ tabs: [...w.tabs, 'Home'], activeTab: w.tabs.length });
  }
  closeTab() {
    const w = this.state.workspace;
    this.history = {};
    this.workspace({
      tabs: w.tabs.length === 1 ? ['Home'] : w.tabs.filter((_, i) => i !== w.activeTab),
      activeTab: Math.max(0, w.activeTab - 1),
    });
  }
  reorderTab(from: number, to: number) {
    const w = this.state.workspace;
    if (
      !Number.isInteger(from) ||
      !Number.isInteger(to) ||
      from < 0 ||
      to < 0 ||
      from >= w.tabs.length ||
      to >= w.tabs.length ||
      from === to
    )
      return;
    const indices = w.tabs.map((_, i) => i);
    const moved = indices.splice(from, 1)[0]!;
    indices.splice(to, 0, moved);
    const history: typeof this.history = {};
    indices.forEach((old, i) => {
      if (this.history[old]) history[i] = this.history[old];
    });
    this.history = history;
    this.workspace({
      tabs: indices.map((i) => w.tabs[i]!),
      activeTab: indices.indexOf(w.activeTab),
    });
  }
  async refreshVolumes() {
    if (this.state.volumePhase === 'loading') return;
    this.update({ volumePhase: 'loading' });
    try {
      const volumes = await gateway.loadVolumes();
      this.update({ volumes, volumePhase: 'ready' });
    } catch {
      this.update({ volumePhase: 'unavailable' });
    }
  }
  navigate(location: string) {
    if (location === 'Volumes') void this.refreshVolumes();
    location = location.trim();
    if (!location || location.length > 4096) return;
    const w = this.state.workspace;
    const h = this.history[w.activeTab] ?? { entries: [w.tabs[w.activeTab]!], index: 0 };
    h.entries = [...h.entries.slice(0, h.index + 1), location].slice(-100);
    h.index = h.entries.length - 1;
    this.history[w.activeTab] = h;
    this.workspace({ tabs: w.tabs.map((t, i) => (i === w.activeTab ? location : t)) });
  }
  travel(delta: number) {
    const w = this.state.workspace;
    const h = this.history[w.activeTab];
    if (!h || h.index + delta < 0 || h.index + delta >= h.entries.length) return;
    h.index += delta;
    this.workspace({ tabs: w.tabs.map((t, i) => (i === w.activeTab ? h.entries[h.index]! : t)) });
  }
  async poll() {
    if (this.state.phase !== 'ready') return;
    try {
      const status = await gateway.taskStatus();
      this.update({ jobs: status.jobs });
    } catch {
      this.notify('Background task status is unavailable.');
    }
  }
  async simulate() {
    try {
      await gateway.simulateJob();
      this.notify('Background simulation started.');
      await this.poll();
    } catch {
      this.notify('Could not start a background simulation.');
    }
  }
  async cancel(id: string) {
    try {
      await gateway.controlTask(id, 'Cancel');
      await this.poll();
    } catch {
      this.notify('Task control is unavailable.');
    }
  }
}
