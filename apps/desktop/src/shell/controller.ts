import { WindowBus } from './window-bus';
import { SessionSerializer } from './session-serializer';
import type { ShellState, TaskManagerStatus } from '@explorer/contracts';
import * as gateway from '../gateway';
import { pane, tab, restoreSession, type Session, type PaneState, type TabState } from './session';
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
  private saveTimer: ReturnType<typeof setTimeout> | undefined;
  private serializer = new SessionSerializer();
  private saving: Promise<void> | undefined;
  private pendingSave: { workspace: ShellState; session: Session } | undefined;

  private bus: WindowBus | undefined;
  private moving = new Set<string>();
  private generation = 0;
  private noticeId = 0;
  private volumeRefreshPending = false;
  state = {
    workspace: defaultWorkspace(),
    session: { version: 1, tabs: [tab()], closed: [] } as Session,
    phase: 'loading' as 'loading' | 'ready' | 'unavailable' | 'closing',
    online: navigator.onLine,
    notices: [] as Notice[],
    jobs: [] as TaskManagerStatus['jobs'],
    volumes: null as import('@explorer/contracts').ShellVolumes | null,
    volumePhase: 'idle' as 'idle' | 'loading' | 'ready' | 'unavailable',
    query: '',
    tasksOpen: false,
    windowTargets: [] as { id: string; name: string }[],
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
  private toggleDrawer: ((side: 'sidebar' | 'preview') => boolean) | undefined;
  private travelDirectory: ((step: number) => boolean) | undefined;
  bindNavigation(
    drawer: (side: 'sidebar' | 'preview') => boolean,
    travel: (step: number) => boolean,
  ) {
    this.toggleDrawer = drawer;
    this.travelDirectory = travel;
    return () => {
      this.toggleDrawer = undefined;
      this.travelDirectory = undefined;
    };
  }
  constructor() {
    for (const command of [
      { id: 'duplicate-tab', label: 'Duplicate tab', run: () => this.duplicateTab() },
      { id: 'close-other-tabs', label: 'Close other tabs', run: () => this.closeOthers() },
      {
        id: 'reopen-tab',
        label: 'Reopen closed tab',
        shortcut: 'Mod+Shift+t',
        run: () => this.reopenTab(),
      },
      {
        id: 'new-window',
        label: 'New window',
        shortcut: 'Mod+n',
        run: () => {
          void this.newWindow();
        },
      },
      {
        id: 'move-window',
        label: 'Move tab to new window',
        run: () => {
          void this.newWindow(true);
        },
      },
      {
        id: 'close-window',
        label: 'Close window',
        shortcut: 'Mod+Shift+w',
        run: () => {
          void this.closeWindow();
        },
      },
      { id: 'new-tab', label: 'New tab', shortcut: 'Mod+t', run: () => this.newTab() },
      { id: 'close-tab', label: 'Close tab', shortcut: 'Mod+w', run: () => this.closeTab() },
      {
        id: 'sidebar',
        label: 'Toggle sidebar',
        shortcut: 'Mod+b',
        run: () =>
          this.toggleDrawer?.('sidebar') ||
          this.workspace({ sidebarOpen: !this.state.workspace.sidebarOpen }),
      },
      {
        id: 'preview',
        label: 'Toggle preview',
        shortcut: 'Mod+Shift+p',
        run: () =>
          this.toggleDrawer?.('preview') ||
          this.workspace({ previewOpen: !this.state.workspace.previewOpen }),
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
      {
        id: 'back',
        label: 'Back',
        shortcut: 'Alt+arrowleft',
        run: () => this.travelDirectory?.(-1) || this.travel(-1),
      },
      {
        id: 'forward',
        label: 'Forward',
        shortcut: 'Alt+arrowright',
        run: () => this.travelDirectory?.(1) || this.travel(1),
      },
      {
        id: 'refresh',
        label: 'Reconnect',
        shortcut: 'Mod+r',
        run: () => {
          void this.start();
        },
      },
      ...(import.meta.env.DEV
        ? [
            {
              id: 'simulate',
              label: 'Simulate background job',
              run: () => {
                void this.simulate();
              },
            },
          ]
        : []),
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
      const session = restoreSession(workspace.sessionData, workspace.tabs);
      this.update({
        workspace,
        session,
        query: session.tabs[workspace.activeTab]!.query,
        phase: 'ready',
      });
      if (typeof window.BroadcastChannel !== 'undefined' && !this.bus) {
        this.bus = new WindowBus(
          () => this.state.workspace.tabs[this.state.workspace.activeTab] ?? 'File Explorer',
          (windowTargets) => this.update({ windowTargets }),
          (incoming) => this.receiveTab(incoming),
        );
      }
      if (workspace.tabs[workspace.activeTab] === 'Volumes') void this.refreshVolumes();
      const status = await gateway.getStatus();
      if (status.profile === 'perf-launch' || status.profile === 'perf-audit') {
        const { measureDesktop } = await import('../diagnostics/performance');
        await measureDesktop(workspace.tabs[0]!, status.profile === 'perf-audit', this);
      } else if (status.profile === 'smoke') {
        const { probeShell } = await import('./probe');
        await gateway.announceReady(await probeShell(this));
      } else {
        const recovery = await gateway.announceReady();
        if (generation !== this.generation || !recovery) return;
        if (recovery.restoredBackup)
          this.notify(
            'Restored the last verified backup. Recent changes may be missing. The damaged database was preserved.',
          );
        else if (recovery.unclean)
          this.notify('File Explorer closed unexpectedly. The last saved workspace was reopened.');
        if (recovery.cacheRepairs > 0)
          this.notify('Damaged cached thumbnails will be regenerated as needed.');
        if (recovery.interrupted === null)
          this.notify(
            'Could not check the file operation journal. Verify storage and permissions.',
          );
        else if (recovery.interrupted > 0)
          this.notify(
            'Unfinished file operations detected. Open File operations and check the journal before retrying.',
          );
      }
    } catch {
      if (generation === this.generation) this.update({ phase: 'unavailable' });
    }
  }
  workspace(patch: Partial<ShellState>) {
    if (this.state.phase === 'closing') return;
    this.update({
      workspace: { ...this.state.workspace, ...patch },
      ...(patch.activeTab !== undefined
        ? { query: this.state.session.tabs[patch.activeTab]?.query ?? '' }
        : {}),
    });
    this.scheduleSave();
  }
  scheduleSave = () => {
    if (this.saveTimer) return;
    if (this.state.phase === 'ready')
      this.saveTimer = setTimeout(() => {
        this.saveTimer = undefined;
        void this.save().catch(() => this.notify('Workspace could not be saved.'));
      }, 250);
  };
  private save() {
    this.pendingSave = { workspace: this.state.workspace, session: this.state.session };
    if (!this.saving) {
      this.saving = (async () => {
        while (this.pendingSave) {
          const next = this.pendingSave;
          this.pendingSave = undefined;
          const sessionData = await this.serializer.serialize(next.session);
          await gateway.saveShell({ ...next.workspace, sessionData });
        }
      })().finally(() => {
        this.saving = undefined;
      });
    }
    return this.saving;
  }
  async checkpointQuit() {
    clearTimeout(this.saveTimer);
    this.saveTimer = undefined;
    this.update({ phase: 'closing' });
    try {
      await this.save();
      await gateway.quitReady();
    } catch {
      this.update({ phase: 'ready' });
      this.notify('Quit paused: a window could not save its session. Retry Quit.');
    }
  }
  async shutdown() {
    if (this.state.phase === 'closing') return;
    const ready = this.state.phase === 'ready';
    this.update({ phase: 'closing' });
    clearTimeout(this.saveTimer);
    this.saveTimer = undefined;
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
    this.bus?.dispose();
    this.bus = undefined;
    clearTimeout(this.saveTimer);
    this.saveTimer = undefined;
    void this.saving?.finally(() => this.serializer.dispose()).catch(() => {});
    if (!this.saving) this.serializer.dispose();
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
    this.patchTab({ query });
  }
  toggleTasks() {
    this.update({ tasksOpen: !this.state.tasksOpen });
  }
  get active() {
    return this.state.session.tabs[this.state.workspace.activeTab]!;
  }
  patchTab(patch: Partial<TabState>) {
    const tabs = this.state.session.tabs.map((t) =>
      t.id === this.active.id ? { ...t, ...patch } : t,
    );
    this.update({
      session: { ...this.state.session, tabs },
      query: patch.query ?? this.state.query,
    });
    this.scheduleSave();
  }
  updatePane(id: string, index: 0 | 1, value: PaneState) {
    const { session, workspace } = this.state;
    const active = session.tabs[workspace.activeTab];
    if (!active || active.id !== id || this.state.phase === 'closing') return;
    const panes: TabState['panes'] = [...active.panes];
    panes[index] = value;
    const tabs = session.tabs.slice();
    tabs[workspace.activeTab] = { ...active, panes };
    const label = panes[0].history[panes[0].cursor]!.label;
    let next = workspace;
    if (workspace.tabs[workspace.activeTab] !== label) {
      next = { ...workspace, tabs: workspace.tabs.slice() };
      next.tabs[workspace.activeTab] = label;
    }
    this.update({ session: { ...session, tabs }, workspace: next });
    this.scheduleSave();
  }
  private replaceTabs(tabs: TabState[], activeTab: number, closed = this.state.session.closed) {
    if (this.state.phase === 'closing') return;
    this.update({
      session: { ...this.state.session, tabs, closed },
      query: tabs[activeTab]!.query,
      workspace: {
        ...this.state.workspace,
        tabs: tabs.map((t) => t.panes[0].history[t.panes[0].cursor]!.label),
        activeTab,
      },
    });
    this.scheduleSave();
  }
  restoreLayout(session: Session, activeTab: number) {
    const copy = structuredClone(session);
    // Re-key so mounted panes adopt the restored snapshots.
    copy.tabs.forEach((t) => {
      t.id = crypto.randomUUID();
    });
    this.replaceTabs(copy.tabs, activeTab, copy.closed);
  }
  newTab() {
    if (this.state.session.tabs.length >= 256)
      return this.notify('The 256 tab limit has been reached.');
    this.replaceTabs([...this.state.session.tabs, tab()], this.state.session.tabs.length);
  }
  duplicateTab(index = this.state.workspace.activeTab) {
    if (this.state.session.tabs.length >= 256) return;
    const copy = structuredClone(this.state.session.tabs[index]!);
    copy.id = crypto.randomUUID();
    this.replaceTabs([...this.state.session.tabs, copy], this.state.session.tabs.length);
  }
  closeTab(index = this.state.workspace.activeTab) {
    const old = this.state.session.tabs;
    const removed = old[index];
    if (!removed) return;
    const activeId = this.active.id;
    const tabs = old.filter((_, i) => i !== index);
    if (!tabs.length) tabs.push(tab());
    const active = tabs.findIndex((t) => t.id === activeId);
    this.replaceTabs(
      tabs,
      active >= 0 ? active : Math.min(index, tabs.length - 1),
      [...this.state.session.closed, removed].slice(-20),
    );
  }
  closeOthers(index = this.state.workspace.activeTab) {
    const tabs = this.state.session.tabs;
    this.replaceTabs(
      [tabs[index]!],
      0,
      [...this.state.session.closed, ...tabs.filter((_, i) => i !== index)].slice(-20),
    );
  }
  reopenTab() {
    if (this.state.session.tabs.length >= 256) return;
    const closed = [...this.state.session.closed];
    const restored = closed.pop();

    if (restored)
      this.replaceTabs(
        [...this.state.session.tabs, { ...restored, id: crypto.randomUUID() }],
        this.state.session.tabs.length,
        closed,
      );
  }
  reorderTab(from: number, to: number) {
    const tabs = [...this.state.session.tabs];
    if (![from, to].every((i) => Number.isInteger(i) && i >= 0 && i < tabs.length)) return;
    const activeId = this.active.id;
    tabs.splice(to, 0, tabs.splice(from, 1)[0]!);
    this.replaceTabs(
      tabs,
      tabs.findIndex((t) => t.id === activeId),
    );
  }
  discoverWindows() {
    this.bus?.discover();
  }
  private async receiveTab(incoming: TabState) {
    if (this.state.phase !== 'ready' || this.state.session.tabs.length >= 256) return false;
    const restored = restoreSession(JSON.stringify({ version: 1, tabs: [incoming], closed: [] }), [
      'Home',
    ]);
    if (restored.tabs[0]?.id !== incoming.id) return false;
    if (!this.state.session.tabs.some((t) => t.id === incoming.id))
      this.replaceTabs(
        [...this.state.session.tabs, restored.tabs[0]],
        this.state.session.tabs.length,
      );
    try {
      await this.save();
      return true;
    } catch {
      this.notify('Incoming tab could not be saved. The source tab has been retained.');
      return false;
    }
  }
  async moveToWindow(target: string, index = this.state.workspace.activeTab) {
    const source = this.state.session.tabs[index];
    if (!source || !this.bus || this.moving.has(source.id)) return;
    this.moving.add(source.id);
    try {
      if (await this.bus.transfer(target, source)) {
        const index = this.state.session.tabs.findIndex((t) => t.id === source.id);
        if (index >= 0) this.closeTab(index);
        await this.save();
      } else
        this.notify(
          'The other window did not confirm a saved tab. The source tab has been retained.',
        );
    } catch {
      this.notify('The tab transfer could not be saved.');
    } finally {
      this.moving.delete(source.id);
    }
  }
  async newWindow(move = false) {
    const source = this.active.id;
    const tabs = [move ? structuredClone(this.active) : tab()];
    try {
      await gateway.openWindow({
        ...defaultWorkspace(),
        tabs: [tabs[0]!.panes[0].history[tabs[0]!.panes[0].cursor]!.label],
        sessionData: JSON.stringify({ version: 1, tabs, closed: [] }),
      });
      if (move) {
        const index = this.state.session.tabs.findIndex((t) => t.id === source);
        if (index >= 0) this.closeTab(index);
      }
    } catch {
      this.notify('The new window could not be opened. Your tab remains here.');
    }
  }
  async closeWindow() {
    const phase = this.state.phase;
    if (phase === 'closing') return;
    clearTimeout(this.saveTimer);
    this.saveTimer = undefined;
    this.update({ phase: 'closing' });
    try {
      if (phase === 'ready') await this.save();
      await gateway.closeWindow();
    } catch {
      this.update({ phase });
      this.notify('The window could not be saved and closed.');
    }
  }
  async refreshVolumes() {
    if (this.state.volumePhase === 'loading') {
      this.volumeRefreshPending = true;
      return;
    }
    this.update({ volumePhase: 'loading' });
    do {
      this.volumeRefreshPending = false;
      try {
        const volumes = await gateway.loadVolumes();
        if (!this.volumeRefreshPending) this.update({ volumes, volumePhase: 'ready' });
      } catch {
        if (!this.volumeRefreshPending) this.update({ volumePhase: 'unavailable' });
      }
    } while (this.volumeRefreshPending);
  }
  navigate(location: string) {
    if (location === 'Volumes') void this.refreshVolumes();
    location = location.trim();
    if (!location || location.length > 32768) return;
    const p = this.active.panes[0];
    const history = [...p.history.slice(0, p.cursor + 1), { label: location, path: null }].slice(
      -100,
    );
    this.updatePane(this.active.id, 0, {
      ...pane(location),
      history,
      cursor: history.length - 1,
      ...(p.preferences ? { preferences: p.preferences } : {}),
    });
  }
  travel(delta: number) {
    const p = this.active.panes[0];
    const cursor = p.cursor + delta;
    if (!p.history[cursor]) return;
    this.updatePane(this.active.id, 0, { ...p, cursor });
  }
  private jobSequence = '0';
  async poll() {
    if (this.state.phase !== 'ready') return;
    try {
      const cursor = this.jobSequence;
      const status = await gateway.taskStatus(cursor);
      // A control action may have polled while the timer request was in flight.
      if (cursor !== this.jobSequence || this.state.phase !== 'ready') return;
      this.jobSequence = status.latestSequence;
      if (status.resyncRequired) {
        if (status.jobs.length || this.state.jobs.length) this.update({ jobs: status.jobs });
      } else if (status.events.length) {
        const jobs = new Map(this.state.jobs.map((job) => [job.id, job]));
        for (const { job, removed } of status.events) {
          if (removed) jobs.delete(job.id);
          else jobs.set(job.id, job);
        }
        this.update({ jobs: [...jobs.values()] });
      }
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
