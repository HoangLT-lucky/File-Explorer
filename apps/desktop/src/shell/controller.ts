import { activityIssue } from './activity-issue';
import { activityControl, focusActivityTab } from './activity-keys';
import { recordSpace, type SpaceHistory } from '../features/space-history';
import { taskNotificationsEnabled } from '../settings/activity-preferences';
import {
  applyTaskPage,
  taskNotice,
  taskActions,
  type TaskAction,
  type TaskPhase,
} from './task-model';
import { WindowBus } from './window-bus';
import { SessionSerializer } from './session-serializer';
import type { ShellState, TaskManagerStatus, BrowsePage } from '@explorer/contracts';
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
  private checkpoint: string | undefined;
  private latestAttempt = 0n;
  private beforeClose: 'ready' | 'unavailable' = 'ready';
  private noticeId = 0;
  private volumeRefreshPending = false;
  state = {
    workspace: defaultWorkspace(),
    session: { version: 1, tabs: [tab()], closed: [] } as Session,
    phase: 'loading' as 'loading' | 'ready' | 'unavailable' | 'closing',
    quitReview: null as { token: string | null; waiting: boolean } | null,
    online: navigator.onLine,
    notices: [] as Notice[],
    jobs: [] as TaskManagerStatus['jobs'],
    taskPhase: 'loading' as TaskPhase,
    taskIssue: '',
    pendingTasks: new Map<string, TaskAction>(),
    volumes: null as import('@explorer/contracts').ShellVolumes | null,
    spaceHistory: new Map() as SpaceHistory,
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
  private focusActivity: (() => void) | undefined;
  private travelDirectory: ((step: number) => boolean) | undefined;
  bindNavigation(
    drawer: (side: 'sidebar' | 'preview') => boolean,
    travel: (step: number) => boolean,
    focusActivity: () => void,
  ) {
    this.focusActivity = focusActivity;
    this.toggleDrawer = drawer;
    this.travelDirectory = travel;
    return () => {
      this.focusActivity = undefined;
      this.toggleDrawer = undefined;
      this.travelDirectory = undefined;
    };
  }
  constructor() {
    for (const command of [
      {
        id: 'system-activity',
        label: 'Focus System Activity',
        shortcut: 'Mod+Shift+a',
        run: () => this.focusActivity?.(),
      },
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
        run: () => (activityControl('search') ?? document.getElementById('search'))?.focus(),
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
        label: 'Refresh or check connection',
        shortcut: 'Mod+r',
        run: () => {
          if (!document.querySelector('.activity-tabs')) return void this.start();
          const previous = document.activeElement;
          activityControl('refresh')?.click();
          if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
          requestAnimationFrame(() => {
            if (document.activeElement === document.body) focusActivityTab();
          });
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
    this.jobSequence = '0';
    this.taskRead = undefined;
    this.update({
      phase: 'loading',
      taskPhase: 'loading',
      taskIssue: '',
      jobs: [],
      pendingTasks: new Map(),
    });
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
      void this.refreshVolumes();
      const status = await gateway.getStatus();
      if (status.profile === 'activity-smoke') {
        const { probeActivity } = await import('../diagnostics/activity-probe');
        await probeActivity(this);
        await gateway.announceReady();
      } else if (status.profile === 'perf-activity') {
        const { measureActivity } = await import('../diagnostics/performance');
        await measureActivity(this);
      } else if (status.profile === 'perf-launch' || status.profile === 'perf-audit') {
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
            `${recovery.interrupted} unfinished file operation${recovery.interrupted === 1 ? '' : 's'}. Open File operations to review the journal before retrying.`,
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
  private beginClose() {
    if (this.state.phase !== 'closing')
      this.beforeClose = this.state.phase === 'ready' ? 'ready' : 'unavailable';
    clearTimeout(this.saveTimer);
    this.saveTimer = undefined;
    this.update({ phase: 'closing', quitReview: null });
  }
  async checkpointQuit(attempt: string) {
    // The initiating window can receive both the IPC reply and the broadcast.
    if (!/^[1-9]\d{0,19}$/.test(attempt) || BigInt(attempt) <= this.latestAttempt) return;
    this.latestAttempt = BigInt(attempt);
    this.checkpoint = attempt;
    const loading = this.state.phase === 'loading';
    if (!loading) this.beginClose();
    let saved = !loading;
    try {
      if (!loading && this.beforeClose === 'ready') await this.save();
    } catch {
      saved = false;
    }
    if (this.checkpoint !== attempt) return;
    try {
      await gateway.quitReady(attempt, saved);
    } catch {
      saved = false;
    }
    if (!saved) this.quitAborted(attempt);
  }
  quitAborted(attempt: string) {
    if (this.checkpoint !== attempt) return;
    this.checkpoint = undefined;
    if (this.state.phase === 'closing') this.update({ phase: this.beforeClose });
    this.notify(
      'Quit stopped. Check for new tasks and make sure every window can save before retrying.',
    );
  }
  shutdown() {
    return this.requestClose(false);
  }
  closeWindow() {
    return this.requestClose(true);
  }
  private async requestClose(windowOnly: boolean, token?: string) {
    if (this.state.phase === 'closing' || this.state.phase === 'loading' || this.state.quitReview)
      return;
    this.beginClose();
    try {
      if (this.beforeClose === 'ready') await this.save();
      if (this.checkpoint) return;
      const reply = windowOnly ? await gateway.closeWindow() : await gateway.quitShell(token);
      if (reply.kind === 'checkpoint') return this.checkpointQuit(reply.attempt);
      if (reply.kind !== 'closing' && !this.checkpoint)
        this.update({
          phase: this.beforeClose,
          quitReview: { token: reply.kind === 'review' ? reply.token : null, waiting: false },
        });
    } catch {
      if (this.checkpoint) return;
      this.update({ phase: this.beforeClose });
      this.notify('Could not save and close. Please retry.');
    }
  }
  continueWorking() {
    const review = this.state.quitReview;
    this.update({ quitReview: null });
    if (review?.token) void gateway.dismissQuit(review.token).catch(() => {});
  }
  cancelAndQuit() {
    const token = this.state.quitReview?.token;
    if (!token) return;
    this.update({ quitReview: null });
    return this.requestClose(false, token);
  }
  waitForTasks() {
    const review = this.state.quitReview;
    if (review) this.update({ quitReview: { ...review, waiting: true } });
  }
  async checkWait() {
    const review = this.state.quitReview;
    if (!review?.waiting) return;
    try {
      const idle = await gateway.quitIdle();
      if (!idle || review !== this.state.quitReview) return;
      this.update({ quitReview: null });
      await this.requestClose(review.token === null);
    } catch {
      if (review !== this.state.quitReview) return;
      this.continueWorking();
      this.notify('Could not check running tasks. The window will stay open.');
    }
  }
  dispose() {
    if (this.state.quitReview) this.continueWorking();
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
        if (!this.volumeRefreshPending)
          this.update({
            volumes,
            volumePhase: 'ready',
            spaceHistory: recordSpace(this.state.spaceHistory, volumes, Date.now()),
          });
      } catch {
        if (!this.volumeRefreshPending)
          this.update({ volumePhase: 'unavailable', spaceHistory: new Map() });
      }
    } while (this.volumeRefreshPending);
  }
  navigate(location: string, path: BrowsePage['path'] | null = null) {
    if (location === 'Volumes') void this.refreshVolumes();
    location = location.trim();
    if (!location || location.length > 32768) return;
    const p = this.active.panes[0];
    const history = [...p.history.slice(0, p.cursor + 1), { label: location, path }].slice(-100);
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
  private taskRead: Promise<void> | undefined;
  poll() {
    if (this.state.phase !== 'ready') return Promise.resolve();
    if (this.taskRead) return this.taskRead;
    const generation = this.generation;
    this.taskRead = this.readTasks(generation).finally(() => {
      if (this.generation === generation) this.taskRead = undefined;
    });
    return this.taskRead;
  }
  private async readTasks(generation: number) {
    try {
      const cursor = this.jobSequence;
      const page = await gateway.taskStatus(cursor);
      if (generation !== this.generation || this.state.phase !== 'ready') return;
      const jobs = applyTaskPage(this.state.jobs, cursor, page);
      const notice =
        this.state.taskPhase === 'ready' &&
        this.state.notices.length < 4 &&
        page.events.length &&
        taskNotificationsEnabled()
          ? taskNotice(this.state.jobs, page)
          : undefined;
      this.jobSequence = page.latestSequence;
      if (
        this.state.taskPhase !== 'ready' ||
        (jobs !== this.state.jobs && (jobs.length || this.state.jobs.length))
      )
        this.update({ jobs, taskPhase: 'ready', taskIssue: '' });
      if (notice) this.notify(notice);
    } catch (error) {
      if (generation !== this.generation || this.state.phase !== 'ready') return;
      this.jobSequence = '0';
      const taskIssue = activityIssue(error);
      if (this.state.taskPhase !== 'unavailable' || this.state.taskIssue !== taskIssue)
        this.update({ taskPhase: 'unavailable', taskIssue });
    }
  }
  // A timer read started before the command may not include its result.
  private async refreshAfterCommand(generation: number) {
    await this.taskRead;
    if (generation === this.generation) await this.poll();
  }
  async simulate() {
    const generation = this.generation;
    try {
      await gateway.simulateJob();
      this.notify('Background simulation started.');
      await this.refreshAfterCommand(generation);
    } catch {
      this.notify('Could not start a background simulation.');
    }
  }
  async controlTask(id: string, action: TaskAction) {
    const job = this.state.jobs.find((row) => row.id === id);
    if (
      !job ||
      this.state.phase !== 'ready' ||
      this.state.taskPhase !== 'ready' ||
      this.state.pendingTasks.has(id) ||
      !taskActions(job).includes(action)
    )
      return;
    const generation = this.generation;
    this.update({ pendingTasks: new Map(this.state.pendingTasks).set(id, action) });
    try {
      await gateway.controlTask(id, action);
    } catch {
      if (generation === this.generation)
        this.notify(
          'Could not ' + action.toLowerCase() + ' task #' + id + '. Check its current status.',
        );
    } finally {
      await this.refreshAfterCommand(generation);
      if (generation === this.generation) {
        const pendingTasks = new Map(this.state.pendingTasks);
        pendingTasks.delete(id);
        this.update({ pendingTasks });
      }
    }
  }
}
