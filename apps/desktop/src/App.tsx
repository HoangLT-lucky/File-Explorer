import { activityControl, escapePanel, focusActivityTab } from './shell/activity-keys';
import { useMaintenance } from './hooks/useMaintenance';
import { deferred } from './deferred';
import { folderOptions } from './shell/folder-marks';
import type { Profile } from './shell/LocalProfile';
import { DesktopSettings } from './settings/DesktopSettings';
import './settings/settings.css';
import { activityViews, isActivityWorkspace, type ActivityWorkspace } from './shell/activity-views';
import { WorkspaceLinks } from './shell/WorkspaceLinks';
import { usePanelVisibility } from './shell/usePanelVisibility';
import { materialPlatform, useWindowMaterial } from './shell/material';
import './shell/flat.css';
import './shell/glass.css';
import './shell/mac-motion.css';
import './shell/mac-layout.css';
import './shell/mac-controls.css';
import './shell/mac-workspaces.css';
import './shell/mac-item-dialogs.css';
import './workspaces/mac-rankings.css';

import { displayPath } from './features/file-format';
import { SessionDirectory } from './shell/SessionDirectory';
import { LayoutControls } from './shell/LayoutControls';
import { layoutPresets, validLayouts, type WorkspaceLayout } from './shell/layouts';
import { PreviewDialog, PreviewPanel } from './preview/Preview';
import type { PreviewTarget } from './workspaces/NativeDirectory';
import { useStoredState } from './hooks/useStoredState';
import { parseBrowse } from '@explorer/contracts';
import { type NativeEntry, type DirectoryHandle } from './workspaces/NativeDirectory';

import './workspaces/workspace.css';
import './workspaces/native.css';
import { ShutdownDialog } from './shell/ShutdownDialog';
import { TaskManager } from './shell/TaskManager';
import { taskActive } from './shell/task-model';

import { NavigationSidebar } from './shell/NavigationSidebar';
import { DesktopTabs } from './shell/DesktopTabs';
import { AppearanceControls, SearchField, Notification, Icon, TabList } from '@explorer/ui';
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { shellEvents } from './gateway';
import { ShellController } from './shell/controller';
import { PanelHandle } from './shell/PanelHandle';
import { SplitPanes } from './shell/SplitPanes';
import { CommandMenu } from './shell/CommandMenu';
import { ErrorBoundary } from './ErrorBoundary';

const DuplicateWorkspace = deferred(() =>
  import('./duplicates/DuplicateWorkspace').then((m) => m.DuplicateWorkspace),
);
const HistoryWorkspace = deferred(() =>
  import('./system/HistoryWorkspace').then((m) => m.HistoryWorkspace),
);
const DiagnosticsWorkspace = deferred(() =>
  import('./system/DiagnosticsWorkspace').then((m) => m.DiagnosticsWorkspace),
);
const StartupWorkspace = deferred(() =>
  import('./system/StartupWorkspace').then((m) => m.StartupWorkspace),
);
const ApplicationsWorkspace = deferred(() =>
  import('./system/SystemWorkspace').then((m) => m.ApplicationsWorkspace),
);
const SystemMonitorWorkspace = deferred(() =>
  import('./system/SystemWorkspace').then((m) => m.SystemMonitorWorkspace),
);
const SearchWorkspace = deferred(() =>
  import('./search/SearchWorkspace').then((m) => m.SearchWorkspace),
);
const NativeStorage = deferred(() =>
  import('./workspaces/NativeStorage').then((m) => m.NativeStorage),
);
const PreviewWorkspace = deferred(() =>
  import('./workspaces/PreviewWorkspace').then((m) => m.PreviewWorkspace),
);
const VirtualizationCheck = deferred(() =>
  import('./VirtualizationCheck').then((m) => m.VirtualizationCheck),
);
export function App() {
  const platform = materialPlatform(navigator.platform);
  const material = useWindowMaterial(platform);
  const directoryRef = useRef<DirectoryHandle>(null);
  const secondDirectoryRef = useRef<DirectoryHandle>(null);
  const syncing = useRef(false);
  const [controller] = useState(() => new ShellController());
  const state = useSyncExternalStore(controller.subscribe, controller.snapshot);
  useMaintenance(controller, state.phase === 'ready');
  const w = state.workspace;
  const active = controller.active;
  const location = w.tabs[w.activeTab] ?? 'Home';
  const [menu, setMenu] = useState<null | {
    kind: 'application' | 'context';
    x: number;
    y: number;
    anchor?: HTMLElement;
  }>(null);
  const [advancedQuery, setAdvancedQuery] = useState('');
  const [submitSearchOnOpen, setSubmitSearchOnOpen] = useState(false);
  const [workspace, changeWorkspace] = useState('Explorer');
  const [layouts, setLayouts] = useStoredState<Record<string, WorkspaceLayout>>(
    'explorer.layouts.v3',
    {},
    validLayouts,
  );
  const [contentMaximized, setContentMaximized] = useState(false);
  const panels = usePanelVisibility(
    w.sidebarWidth,
    w.previewWidth,
    w.sidebarOpen,
    w.previewOpen,
    contentMaximized,
  );
  const [profile, setProfile] = useStoredState<Profile>(
    'explorer.profile.v1',
    { name: '', avatar: 'nova' },
    (v): v is Profile =>
      !!v &&
      typeof v === 'object' &&
      'name' in v &&
      typeof v.name === 'string' &&
      v.name.length <= 40 &&
      'avatar' in v &&
      typeof v.avatar === 'string' &&
      ['nova', 'milo', 'iris', 'alex', 'sage', 'lee', 'initials'].includes(v.avatar),
  );
  const secondQuery = active.secondQuery ?? '';
  const setSecondQuery = (value: string) => controller.patchTab({ secondQuery: value });
  const [selectedCount, setSelectedCount] = useState(0);
  const browser = ['Explorer', 'Gallery'].includes(workspace);
  const [lastActivity, setLastActivity] = useStoredState<ActivityWorkspace>(
    'explorer.system-activity.v1',
    'System Monitor',
    isActivityWorkspace,
  );
  const activityView = activityViews.find((view) => view.workspace === workspace);
  const locationTabs = workspace !== 'Settings' && !activityView;
  const commandAvailable = (id: string) => {
    if (state.phase === 'closing' || state.quitReview) return false;
    if (
      [
        'duplicate-tab',
        'close-other-tabs',
        'reopen-tab',
        'move-window',
        'new-tab',
        'close-tab',
      ].includes(id)
    )
      return locationTabs;
    if (activityView && (id === 'search' || id === 'refresh')) return !!activityControl(id);
    if (id === 'preview') return browser;
    if (['back', 'forward', 'address'].includes(id)) return browser || workspace === 'Photography';
    if (id === 'search')
      return browser || ['Search', 'Photography', 'Settings'].includes(workspace);
    return true;
  };
  const allowCommand = useEffectEvent(commandAvailable);
  const viewingTasks = useEffectEvent(() => workspace === 'Activity');
  const dual = active.split !== 'none';
  const sourceIndex = dual && active.activePane === 1 ? 1 : 0;
  const second = browser && sourceIndex === 1;
  const activatePane = (index: 0 | 1) => {
    if (controller.active.activePane !== index) controller.patchTab({ activePane: index });
  };
  const currentPane = second ? secondDirectoryRef : directoryRef;
  // Each tab retains its active source pane when opening a tool or switching tabs.
  const source = active.panes[sourceIndex];
  const [marks, setMarks] = useStoredState<Record<string, string>>(
    'explorer.marks.v1',
    {},
    (v): v is Record<string, string> =>
      !!v &&
      typeof v === 'object' &&
      !Array.isArray(v) &&
      Object.keys(v).length <= 200 &&
      Object.values(v).every((mark) => typeof mark === 'string' && folderOptions.includes(mark)),
  );
  const currentLayout: WorkspaceLayout = {
    sidebarWidth: w.sidebarWidth,
    previewWidth: w.previewWidth,
    sidebarOpen: w.sidebarOpen,
    previewOpen: w.previewOpen,
    dual: active.split !== 'none',
    split: active.split,
    synchronized: active.synchronized,
  };
  const applyLayout = (layout: WorkspaceLayout, panelsOnly = false) => {
    if (!panelsOnly && layout.session)
      controller.restoreLayout(layout.session, layout.activeTab ?? 0);
    controller.workspace({
      ...(panelsOnly ? {} : { sidebarWidth: layout.sidebarWidth, sidebarOpen: layout.sidebarOpen }),
      previewWidth: layout.previewWidth,
      previewOpen: layout.previewOpen,
    });
    if (!panelsOnly) {
      const split = layout.split ?? (layout.dual ? 'vertical' : 'none');
      controller.patchTab({
        split,
        synchronized: layout.synchronized ?? false,
        ...(split === 'none' ? { activePane: 0 as const } : {}),
      });
    }
    setContentMaximized(false);
  };
  const setWorkspace = (name: string) => {
    const next = name === 'System Activity' ? lastActivity : name;
    if (isActivityWorkspace(next)) setLastActivity(next);
    panels.close();
    if (next === workspace) return;
    if (workspace === 'Photography' || next === 'Photography') activatePane(0);
    // Automatic workspace changes restore only panel chrome, not tab state.
    setLayouts((old) => ({ ...old, [workspace]: currentLayout }));
    if (layouts[next]) applyLayout(layouts[next], true);
    setContentMaximized(false);
    changeWorkspace(next);
  };
  const enterActivity = useEffectEvent(() => {
    if (controller.state.tasksOpen) controller.toggleTasks();
    setSubmitSearchOnOpen(false);
    setWorkspace('System Activity');
    focusActivityTab();
  });
  const [selected, setSelected] = useState<PreviewTarget>();
  const [quick, setQuick] = useState(false);
  const inspect = useCallback(
    (target: PreviewTarget | undefined, open = false) => {
      setSelected(target);
      if (!target || target.previewAllowed === false || open)
        setQuick(!!target && target.previewAllowed !== false && open);
    },
    [setQuick, setSelected],
  );
  const [queue, setQueue] = useStoredState<NativeEntry[]>(
    'explorer.review.v3',
    [],
    (value): value is NativeEntry[] => {
      if (!Array.isArray(value) || value.length > 500 || JSON.stringify(value).length > 4_000_000)
        return false;
      try {
        parseBrowse({
          snapshot: '0',
          location: '',
          path: { Unix: [47] },
          parent: null,
          entries: value,
          offset: 0,
          total: value.length,
          partial: false,
          errors: '0',
        });
        return true;
      } catch {
        return false;
      }
    },
  );
  const setDual = (value: boolean) =>
    controller.patchTab({ split: value ? 'vertical' : 'none', activePane: 0 });
  const synchronize = (index: 0 | 1, next: import('./features/explorer-model').Location) => {
    if (!dual || !browser || !active.synchronized || syncing.current) return;
    syncing.current = true;
    (index === 0 ? secondDirectoryRef : directoryRef).current?.navigate(next);
    syncing.current = false;
  };
  const [storageSection, setStorageSection] = useState('Storage Overview');
  const addToQueue = (entry: NativeEntry) => {
    if (
      queue.length >= 500 &&
      !queue.some((item) => JSON.stringify(item.path) === JSON.stringify(entry.path))
    ) {
      controller.notify(
        'The review queue is full. Remove an existing reference before adding another.',
      );
      return;
    }
    setQueue((old) =>
      old.some((item) => JSON.stringify(item.path) === JSON.stringify(entry.path))
        ? old
        : [...old, entry],
    );
    controller.notify('Added to review queue. No files moved or deleted.');
  };
  const [diagnostic, setDiagnostic] = useState(false);
  const [previewDesign, setPreviewDesign] = useState(false);
  const closeMenu = useCallback(() => setMenu(null), []);
  useEffect(
    () =>
      controller.bindNavigation(
        (side) => {
          setContentMaximized(false);
          if (side === 'sidebar' ? panels.small : panels.floatingPreview) {
            panels.toggle(side);
            return true;
          }
          return false;
        },
        (step) => {
          const pane = currentPane.current;
          if (!pane) return false;
          pane.travel(step);
          // An empty pane history must never fall through to the other pane's history.
          return true;
        },
        () => enterActivity(),
      ),
    [controller, panels, currentPane],
  );
  useEffect(() => {
    let disposed = false;
    let stop: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout>;
    void controller.start();
    void shellEvents((id) => {
      if (id.startsWith('update-')) {
        const messages: Record<string, string> = {
          'update-current': 'File Explorer is up to date.',
          'update-checking': 'Checking for updates…',
          'update-downloading': 'Downloading and verifying the update…',
          'update-ready':
            'Update verified. Quit normally to install it, then reopen File Explorer.',
          'update-error':
            'Could not retrieve or verify the update. Your installed version is unchanged.',
          'update-cancelled': 'Update cancelled.',
        };
        if (messages[id]) controller.notify(messages[id]);
        return;
      }
      if (id === 'volumes-changed') return void controller.refreshVolumes();
      if (id.startsWith('checkpoint-quit:'))
        return void controller.checkpointQuit(id.slice('checkpoint-quit:'.length));
      if (id.startsWith('quit-aborted:'))
        return controller.quitAborted(id.slice('quit-aborted:'.length));
      if (
        controller.state.phase === 'closing' ||
        controller.state.quitReview ||
        document.querySelector('dialog[open],[role="menu"]')
      )
        return;
      const pane = secondDirectoryRef.current?.focused()
        ? secondDirectoryRef.current
        : directoryRef.current;
      if (
        id === 'describe' ||
        id === 'open' ||
        id === 'reveal' ||
        id === 'native-preview' ||
        id === 'trash' ||
        id === 'rename'
      ) {
        pane?.command(id === 'native-preview' ? 'preview' : id);
        return;
      }
      if (allowCommand(id)) controller.commands.execute(id);
    }, controller.scheduleSave)
      .then((unlisten) => {
        if (disposed) unlisten();
        else stop = unlisten;
      })
      .catch(() => controller.notify('Native menu events are unavailable.'));
    let polling = false;
    const poll = async () => {
      if (disposed || document.hidden || polling) return;
      polling = true;
      await controller.poll();
      polling = false;
      if (!disposed && !document.hidden) {
        const current = controller.snapshot();
        const active = viewingTasks() || current.tasksOpen || current.jobs.some(taskActive);
        timer = setTimeout(() => void poll(), active ? 500 : 2000);
      }
    };
    const visibility = () => {
      clearTimeout(timer);
      if (!document.hidden) void poll();
    };
    document.addEventListener('visibilitychange', visibility);
    timer = setTimeout(() => void poll(), 500);
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const before = controller.snapshot().workspace;
      controller.commands.keydown(event, (id) => allowCommand(id));
      const after = controller.snapshot().workspace;
      if (before.sidebarOpen !== after.sidebarOpen || before.previewOpen !== after.previewOpen)
        setContentMaximized(false);
    };
    const online = () => controller.online(navigator.onLine);
    document.addEventListener('keydown', key);
    window.addEventListener('online', online);
    window.addEventListener('offline', online);
    return () => {
      disposed = true;
      stop?.();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', visibility);
      controller.dispose();
      document.removeEventListener('keydown', key);
      window.removeEventListener('online', online);
      window.removeEventListener('offline', online);
    };
  }, [controller]);
  useEffect(() => {
    const restore = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        !event.defaultPrevented &&
        !document.querySelector('dialog[open]')
      )
        setContentMaximized(false);
    };
    document.addEventListener('keydown', restore);
    return () => document.removeEventListener('keydown', restore);
  }, []);
  useEffect(() => {
    if ((workspace === 'Activity' || state.tasksOpen) && !document.hidden) void controller.poll();
  }, [controller, workspace, state.tasksOpen, state.phase]);
  const activeJobs = state.jobs.filter(taskActive);
  if (import.meta.env.DEV && previewDesign)
    return <PreviewWorkspace onExit={() => setPreviewDesign(false)} />;
  const openWorkspace = (name: string) => {
    setSubmitSearchOnOpen(false);
    setWorkspace(name);
    if (name === 'Storage' && workspace !== 'Storage') void controller.refreshVolumes();
  };
  const searchField = (right: boolean, paneActive: boolean, folder: string) => (
    <SearchField
      label="Global search"
      id={paneActive ? 'search' : undefined}
      type="search"
      aria-label="Global search"
      placeholder={
        workspace === 'Search'
          ? 'Search files and subfolders'
          : browser
            ? 'Search ' + (folder.split(/[\\/]/).filter(Boolean).at(-1) || folder)
            : 'Search current directory'
      }
      form={workspace === 'Search' ? 'file-search' : undefined}
      title={
        browser
          ? 'Search (⌘/Ctrl+F) · Enter to search this folder and subfolders'
          : 'Search files and subfolders'
      }
      maxLength={1024}
      value={workspace === 'Search' ? advancedQuery : right ? secondQuery : state.query}
      onChange={(e) =>
        workspace === 'Search'
          ? setAdvancedQuery(e.target.value)
          : right
            ? setSecondQuery(e.target.value)
            : controller.search(e.target.value)
      }
      onKeyDown={(e) => {
        if (!e.nativeEvent.isComposing && e.key === 'Enter' && workspace !== 'Search') {
          e.preventDefault();
          setAdvancedQuery(right ? secondQuery : state.query);
          setSubmitSearchOnOpen(true);
          setWorkspace('Search');
        }
      }}
    />
  );
  return (
    <div
      className="app-shell flat-shell"
      data-palette={material.mac ? material.palette : undefined}
      data-tint={material.mac && material.tint ? 'on' : undefined}
      data-material={material.applied}
      data-mac-motion={material.mac ? (material.reduceMotion ? 'reduced' : 'system') : undefined}
      data-material-preference={material.preference}
      data-platform={platform === 'windows' ? 'windows' : 'mac'}
      aria-busy={state.phase === 'closing'}
    >
      <div className="desktop-body">
        {!panels.sidebar && (
          <WorkspaceLinks
            current={workspace}
            open={openWorkspace}
            compact
            afterStorage={
              workspace === 'Storage' && (
                <button
                  className="sidebar-item"
                  aria-label="Open storage sections"
                  title="Open storage sections"
                  onClick={() => controller.commands.execute('sidebar')}
                >
                  <Icon name="list" />
                </button>
              )
            }
          />
        )}
        {panels.sidebar && (
          <>
            <div
              className="shell-sidebar-slot"
              data-floating={panels.small}
              style={{ width: w.sidebarWidth }}
            >
              <NavigationSidebar
                shell={{
                  profile,
                  current: workspace,
                  open: openWorkspace,
                  storageSection,
                  openStorage: (section) => {
                    setStorageSection(section);
                    openWorkspace('Storage');
                    if (panels.small) panels.close();
                  },
                }}
                location={activityView ? '' : location}
                driveInventory={state.volumes}
                drivePhase={state.volumePhase}
                activePath={activityView ? null : (source.history[source.cursor]?.path ?? null)}
                openDrive={(drive) => {
                  panels.close();
                  if (browser || workspace === 'Photography') {
                    if (currentPane.current) currentPane.current.navigate(drive);
                    else controller.navigate(drive.label, drive.path);
                  } else {
                    setWorkspace('Explorer');
                    activatePane(0);
                    controller.navigate(drive.label, drive.path);
                  }
                }}
                refreshDrives={() => void controller.refreshVolumes()}
                navigate={(name) => {
                  panels.close();
                  if (name === 'Activity') setWorkspace('Activity');
                  else if (name === 'Disk Usage' || name === 'Volumes') {
                    setWorkspace('Storage');
                    setStorageSection('Storage Overview');
                    void controller.refreshVolumes();
                  } else if (name === 'Review Queue') {
                    setWorkspace('Storage');
                    setStorageSection('Review Queue');
                  } else {
                    if (workspace !== 'Photography') setWorkspace('Explorer');
                    if (currentPane.current)
                      currentPane.current.navigate({
                        label: name === 'Movies' ? 'Videos' : name,
                        path: null,
                      });
                    else controller.navigate(name === 'Movies' ? 'Videos' : name);
                  }
                }}
              />
            </div>
            {!panels.small && (
              <PanelHandle
                label="Resize sidebar"
                width={w.sidebarWidth}
                min={140}
                max={360}
                change={(sidebarWidth) => controller.workspace({ sidebarWidth })}
              />
            )}
          </>
        )}
        <div className="shell-center">
          {' '}
          <header className="tab-strip">
            <button
              aria-haspopup="menu"
              aria-label="Application menu"
              title="Application menu"
              aria-expanded={menu?.kind === 'application'}
              onKeyDown={(e) => {
                if (e.key !== 'ArrowDown') return;
                e.preventDefault();
                const rect = e.currentTarget.getBoundingClientRect();
                setMenu({
                  kind: 'application',
                  x: rect.left,
                  y: rect.bottom,
                  anchor: e.currentTarget,
                });
              }}
              onClick={(e) => {
                e.currentTarget.focus();
                const rect = e.currentTarget.getBoundingClientRect();
                setMenu(
                  menu?.kind === 'application'
                    ? null
                    : {
                        kind: 'application',
                        x: rect.left,
                        y: rect.bottom,
                        anchor: e.currentTarget,
                      },
                );
              }}
            >
              <Icon name="menu" />
            </button>
            {locationTabs ? (
              <DesktopTabs
                windowTargets={state.windowTargets}
                onDiscoverWindows={() => controller.discoverWindows()}
                onMoveTarget={(target, i) => {
                  void controller.moveToWindow(target, i);
                }}
                tabs={w.tabs}
                sessions={state.session.tabs}
                marks={marks}
                active={w.activeTab}
                onSelect={(activeTab) => {
                  controller.workspace({ activeTab });
                }}
                onDuplicate={(i) => controller.duplicateTab(i)}
                onCloseOthers={(i) => controller.closeOthers(i)}
                onReopen={() => controller.reopenTab()}
                onMoveWindow={(i) => {
                  controller.workspace({ activeTab: i });
                  void controller.newWindow(true);
                }}
                onNew={() => controller.newTab()}
                onClose={(index) => {
                  controller.closeTab(index);
                }}
                onReorder={(from, to) => controller.reorderTab(from, to)}
              />
            ) : activityView ? (
              <div className="activity-tabs">
                <TabList
                  id="activity"
                  label="System Activity"
                  items={activityViews}
                  value={activityView.id}
                  panelId="content"
                  onChange={(id) => {
                    const next = activityViews.find((view) => view.id === id);
                    if (next) openWorkspace(next.workspace);
                  }}
                />
              </div>
            ) : (
              <div className="shell-workspace-title">{workspace}</div>
            )}
            {browser && (
              <div className="native-workspace-tools">
                <button
                  title="Dual pane"
                  aria-label="Dual pane"
                  aria-pressed={dual}
                  onClick={() => {
                    setDual(!dual);
                  }}
                >
                  <Icon name="split" />
                  <span>Dual pane</span>
                </button>
                {dual && (
                  <>
                    <select
                      aria-label="Split orientation"
                      value={active.split}
                      onChange={(e) =>
                        controller.patchTab({
                          split: e.target.value as 'horizontal' | 'vertical',
                        })
                      }
                    >
                      <option value="vertical">Side by side</option>
                      <option value="horizontal">Top and bottom</option>
                    </select>
                    <button
                      aria-label="Synchronize browsing"
                      title="Synchronize browsing"
                      aria-pressed={active.synchronized}
                      onClick={() => controller.patchTab({ synchronized: !active.synchronized })}
                    >
                      <Icon name="linked" />
                    </button>
                  </>
                )}
                <button
                  title="Analyze folder"
                  aria-label="Analyze folder"
                  onClick={() => {
                    setWorkspace('Storage');
                    setStorageSection('Disk Analyzer');
                  }}
                >
                  <Icon name="analyze" />
                  <span>Analyze folder</span>
                </button>
              </div>
            )}
            <button
              aria-label="Toggle sidebar"
              title="Toggle sidebar (⌘/Ctrl+B)"
              aria-keyshortcuts="Meta+B Control+B"
              aria-pressed={panels.sidebar}
              onClick={() => {
                controller.commands.execute('sidebar');
              }}
            >
              <Icon name="sidebar" />
            </button>
            {browser && (
              <button
                aria-label="Toggle preview"
                title="Toggle preview (⌘/Ctrl+Shift+P)"
                aria-keyshortcuts="Meta+Shift+P Control+Shift+P"
                aria-pressed={panels.preview}
                onClick={() => {
                  controller.commands.execute('preview');
                }}
              >
                <Icon name="inspector" />
                <span className="inspector-toggle-label">Inspector</span>
              </button>
            )}
            <button
              className="content-maximize"
              title={contentMaximized ? 'Restore panels' : 'Maximize content'}
              aria-label={contentMaximized ? 'Restore panels' : 'Maximize content'}
              aria-pressed={contentMaximized}
              onClick={() => setContentMaximized((v) => !v)}
            >
              <Icon name={contentMaximized ? 'restore' : 'expand'} />
            </button>
            <LayoutControls
              current={{ ...currentLayout, dual, session: state.session, activeTab: w.activeTab }}
              apply={applyLayout}
              workspace={workspace}
            />
          </header>
          {workspace !== 'Search' &&
            (!browser || state.phase !== 'ready') &&
            locationTabs &&
            !['Storage', 'Duplicates'].includes(workspace) && (
              <nav className="toolbar" aria-label="Navigation toolbar">
                <div className="navigation-cluster" role="group" aria-label="Folder navigation">
                  <button
                    aria-label="Back"
                    onClick={() => directoryRef.current?.travel(-1) || controller.travel(-1)}
                  >
                    <Icon name="back" />
                  </button>
                  <button
                    aria-label="Forward"
                    onClick={() => directoryRef.current?.travel(1) || controller.travel(1)}
                  >
                    <Icon name="forward" />
                  </button>
                  <button
                    aria-label="Home"
                    onClick={() =>
                      directoryRef.current
                        ? directoryRef.current.navigate({ label: 'Home', path: null })
                        : controller.navigate('Home')
                    }
                  >
                    <Icon name="home" />
                  </button>
                </div>
                <form
                  className="address"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const data = new FormData(e.currentTarget);
                    if (workspace !== 'Photography') setWorkspace('Explorer');
                    if (directoryRef.current)
                      directoryRef.current.navigate({
                        label: String(data.get('location')),
                        path: null,
                      });
                    else controller.navigate(String(data.get('location')));
                  }}
                >
                  <input
                    key={`${active.id}:${location}`}
                    id="address"
                    name="location"
                    aria-label="Address bar"
                    defaultValue={location}
                    maxLength={32767}
                  />
                </form>
                {searchField(false, true, location)}
              </nav>
            )}
          {!state.online && (
            <div className="banner" role="status">
              Offline · Local work remains available. Network volumes may be unreachable.
            </div>
          )}
          <div className="workspace">
            {' '}
            <main
              id="content"
              role={locationTabs || activityView ? 'tabpanel' : undefined}
              aria-labelledby={
                activityView
                  ? `activity-tab-${activityView.id}`
                  : locationTabs
                    ? `tab-${w.activeTab}`
                    : undefined
              }
              aria-label={!locationTabs && !activityView ? workspace : undefined}
              tabIndex={0}
              onContextMenu={(e) => {
                if (e.defaultPrevented || e.target !== e.currentTarget) return;
                e.preventDefault();
                e.currentTarget.focus();
                setMenu({ kind: 'context', x: e.clientX, y: e.clientY });
              }}
              onKeyDown={(e) => {
                if (
                  !e.defaultPrevented &&
                  e.target === e.currentTarget &&
                  (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10'))
                ) {
                  e.preventDefault();
                  const rect = e.currentTarget.getBoundingClientRect();
                  setMenu({ kind: 'context', x: rect.left + 12, y: rect.top + 12 });
                }
              }}
            >
              <ErrorBoundary>
                {state.phase !== 'ready' && !['Settings', 'Activity'].includes(workspace) ? (
                  <div
                    className="empty-state"
                    role={state.phase === 'unavailable' ? 'alert' : 'status'}
                  >
                    <h2>
                      {state.phase === 'loading' ? 'Restoring workspace…' : 'Desktop unavailable'}
                    </h2>
                    <p>
                      The desktop connection is unavailable. Open the native application to browse
                      your files.
                    </p>
                    <button
                      onClick={() => {
                        void controller.start();
                      }}
                    >
                      Check connection
                    </button>
                  </div>
                ) : workspace === 'Duplicates' ? (
                  <DuplicateWorkspace
                    key={JSON.stringify([active.id, source.history[source.cursor]])}
                    location={source.history[source.cursor]!}
                  />
                ) : workspace === 'Search' ? (
                  <SearchWorkspace
                    key={active.id}
                    location={source.history[source.cursor]!}
                    query={advancedQuery}
                    inventory={state.volumes}
                    refreshVolumes={() => void controller.refreshVolumes()}
                    submitOnOpen={submitSearchOnOpen}
                    consumeSubmit={() => setSubmitSearchOnOpen(false)}
                    edit={setAdvancedQuery}
                    open={(hit) => {
                      const previous = source;
                      const history = [
                        ...previous.history.slice(0, previous.cursor + 1),
                        { label: displayPath(hit.parent), path: hit.parent },
                      ].slice(-100);
                      if (sourceIndex === 1) setSecondQuery('');
                      else controller.search('');
                      controller.updatePane(active.id, sourceIndex, {
                        history,
                        cursor: history.length - 1,
                        scroll: 0,
                      });
                      setWorkspace('Explorer');
                    }}
                  />
                ) : workspace === 'Storage' ? (
                  <NativeStorage
                    section={storageSection}
                    onSectionChange={setStorageSection}
                    location={source.history[source.cursor]!}
                    root={source.history[source.cursor]!.path ?? undefined}
                    volumes={state.volumes?.labels ?? []}
                    managed={state.volumes?.managed}
                    volumeDetails={state.volumes?.volumes}
                    volumePhase={state.volumePhase}
                    volumePartial={
                      !!state.volumes &&
                      (!state.volumes.complete || state.volumes.unavailableCount > 0)
                    }
                    refreshVolumes={() => {
                      void controller.refreshVolumes();
                    }}
                    queue={queue}
                    onRemove={(id) => setQueue((old) => old.filter((entry) => entry.id !== id))}
                    add={addToQueue}
                    reveal={(path) => {
                      setWorkspace('Explorer');
                      const current = controller.active;
                      const previous = current.panes[sourceIndex];
                      const history = [
                        ...previous.history.slice(0, previous.cursor + 1),
                        { label: displayPath(path), path },
                      ].slice(-100);
                      controller.updatePane(current.id, sourceIndex, {
                        history,
                        cursor: history.length - 1,
                        scroll: 0,
                      });
                    }}
                  />
                ) : workspace === 'Settings' ? (
                  <DesktopSettings
                    profile={profile}
                    changeProfile={setProfile}
                    material={material}
                    layout={{
                      ...(layouts.Explorer ?? currentLayout),
                      sidebarWidth: w.sidebarWidth,
                      sidebarOpen: w.sidebarOpen,
                    }}
                    updatePanels={(patch) => {
                      setContentMaximized(false);
                      controller.workspace(patch);
                      setLayouts((old) => ({
                        ...old,
                        Explorer: { ...(old.Explorer ?? currentLayout), ...patch },
                        Gallery: { ...(old.Gallery ?? currentLayout), ...patch },
                      }));
                    }}
                    restoreLayout={() => {
                      const preset = layoutPresets['General browsing']!;
                      applyLayout(preset);
                      setLayouts((old) => ({ ...old, Explorer: preset, Gallery: preset }));
                    }}
                    commands={controller.commands.list()}
                    platform={platform}
                    openActivity={() => setWorkspace('Activity')}
                    developerTools={
                      import.meta.env.DEV ? (
                        <>
                          <button onClick={() => setPreviewDesign(true)}>
                            Open synthetic design preview
                          </button>
                          <button onClick={() => setDiagnostic(!diagnostic)}>
                            Rendering diagnostic
                          </button>
                          {diagnostic && <VirtualizationCheck />}
                        </>
                      ) : undefined
                    }
                  />
                ) : workspace === 'History' ? (
                  <HistoryWorkspace />
                ) : workspace === 'Diagnostics' ? (
                  <DiagnosticsWorkspace />
                ) : workspace === 'Startup Items' ? (
                  <StartupWorkspace />
                ) : workspace === 'Applications' ? (
                  <ApplicationsWorkspace />
                ) : workspace === 'System Monitor' || workspace === 'Processes' ? (
                  <SystemMonitorWorkspace
                    processesOnly={workspace === 'Processes'}
                    inventory={{
                      volumes: state.volumes ?? undefined,
                      phase: state.volumePhase,
                      spaceHistory: state.spaceHistory,
                      refresh: () => void controller.refreshVolumes(),
                    }}
                  />
                ) : workspace === 'Activity' ? (
                  <section className="activity-workspace">
                    <TaskManager controller={controller} />
                  </section>
                ) : (
                  <>
                    <SplitPanes
                      split={browser ? active.split : 'none'}
                      ratio={active.splitRatio ?? 50}
                      resize={(splitRatio) => controller.patchTab({ splitRatio })}
                      first={
                        <SessionDirectory
                          controller={controller}
                          tabId={active.id}
                          paneIndex={0}
                          savedState={active.panes[0]}
                          onNavigate={(next) => synchronize(0, next)}
                          key={`${active.id}:${workspace}`}
                          paneActive={!second}
                          splitPane={browser && dual}
                          activate={() => activatePane(0)}
                          marks={marks}
                          searchField={searchField(false, !second, location)}
                          navigationRef={directoryRef}
                          location={location}
                          query={state.query}
                          gallery={workspace === 'Gallery'}
                          photography={workspace === 'Photography'}
                          onSelectionCount={setSelectedCount}
                          onInspect={inspect}
                          onQueue={addToQueue}
                        />
                      }
                      second={
                        browser && dual ? (
                          <SessionDirectory
                            controller={controller}
                            tabId={active.id}
                            paneIndex={1}
                            savedState={active.panes[1]}
                            paneActive={second}
                            splitPane
                            activate={() => activatePane(1)}
                            marks={marks}
                            searchField={searchField(
                              true,
                              second,
                              active.panes[1].history[active.panes[1].cursor]?.label ?? 'folder',
                            )}
                            navigationRef={secondDirectoryRef}
                            onNavigate={(next) => synchronize(1, next)}
                            key={`second:${active.id}`}
                            location={location}
                            query={secondQuery}
                            gallery={workspace === 'Gallery'}
                            onSelectionCount={setSelectedCount}
                            onInspect={inspect}
                            onQueue={addToQueue}
                          />
                        ) : undefined
                      }
                    />
                  </>
                )}
              </ErrorBoundary>
            </main>
            {panels.preview && ['Explorer', 'Gallery'].includes(workspace) && (
              <>
                {!panels.floatingPreview && (
                  <PanelHandle
                    label="Resize preview"
                    width={w.previewWidth}
                    min={180}
                    max={400}
                    reverse
                    change={(previewWidth) => controller.workspace({ previewWidth })}
                  />
                )}
                <aside
                  className="preview"
                  data-floating={panels.floatingPreview}
                  aria-label="Preview and properties"
                  style={{ width: w.previewWidth }}
                >
                  <div className="inspector-title">
                    <h2>Inspector</h2>
                    <button
                      aria-label="Close inspector"
                      title="Close inspector"
                      onClick={() =>
                        panels.floatingPreview
                          ? panels.close()
                          : controller.commands.execute('preview')
                      }
                    >
                      <Icon name="close" />
                    </button>
                  </div>
                  {selectedCount > 1 ? (
                    <div className="empty-state">
                      <Icon name="duplicate" />
                      <p>{selectedCount.toLocaleString()} items selected</p>
                      <small>
                        File operations apply to the selection. System actions apply to the focused
                        item.
                      </small>
                      {selected && <p>{selected.entry.name}</p>}
                    </div>
                  ) : selected ? (
                    !quick && (
                      <>
                        <PreviewPanel
                          mark={marks[JSON.stringify(selected.entry.path)] ?? ''}
                          target={selected}
                          open={() => setQuick(true)}
                          queue={() => addToQueue(selected.entry)}
                          {...(selected.systemAllowed
                            ? { system: () => currentPane.current?.command('describe') }
                            : {})}
                        />
                        {selected.entry.kind === 'Directory' && (
                          <label className="folder-symbol">
                            Folder icon
                            <select
                              aria-label="Folder icon"
                              value={marks[JSON.stringify(selected.entry.path)] ?? 'plain'}
                              onChange={(event) => {
                                const value = event.target.value,
                                  key = JSON.stringify(selected.entry.path);
                                setMarks((old) => {
                                  const next = { ...old };
                                  delete next[key];
                                  if (value !== 'plain') next[key] = value;
                                  return Object.fromEntries(Object.entries(next).slice(-200));
                                });
                              }}
                            >
                              {folderOptions.map((value) => (
                                <option key={value} value={value}>
                                  {value === 'plain'
                                    ? 'Plain folder'
                                    : value[0]!.toUpperCase() + value.slice(1)}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                      </>
                    )
                  ) : (
                    <div className="empty-state">
                      <Icon name="inspector" />
                      <p>{selectedCount ? 'Preview unavailable' : 'No item selected'}</p>
                      <small>
                        {selectedCount
                          ? 'This item cannot be previewed locally.'
                          : 'Select a file to inspect its properties.'}
                      </small>
                    </div>
                  )}
                </aside>
              </>
            )}
          </div>
        </div>
      </div>{' '}
      {quick &&
        selected &&
        selected.previewAllowed !== false &&
        ['Explorer', 'Gallery'].includes(workspace) && (
          <PreviewDialog target={selected} close={() => setQuick(false)} />
        )}
      {state.tasksOpen && (
        <section
          id="task-panel"
          className="task-panel"
          aria-label="Background tasks"
          onKeyDown={(event) =>
            escapePanel(event, () => {
              controller.toggleTasks();
              document.getElementById('task-panel-toggle')?.focus();
            })
          }
        >
          <TaskManager
            controller={controller}
            openAll={() => {
              controller.toggleTasks();
              setWorkspace('Activity');
              focusActivityTab();
            }}
          />
        </section>
      )}
      {(state.quitReview || state.phase === 'closing') && (
        <ShutdownDialog controller={controller} />
      )}
      <footer className="status-bar">
        <AppearanceControls />
        <span role="status">
          {state.phase === 'ready'
            ? 'Desktop connected'
            : state.phase === 'loading'
              ? 'Connecting…'
              : state.phase === 'closing'
                ? 'Closing…'
                : 'Desktop unavailable'}{' '}
          · {w.tabs.length} tab{w.tabs.length === 1 ? '' : 's'}
        </span>
        <button
          id="task-panel-toggle"
          aria-controls={state.tasksOpen ? 'task-panel' : undefined}
          aria-expanded={state.tasksOpen}
          onClick={(event) => {
            controller.toggleTasks();
            if (!state.tasksOpen && event.detail === 0)
              requestAnimationFrame(() =>
                document
                  .querySelector<HTMLElement>('#task-panel .task-panel-heading button:last-child')
                  ?.focus(),
              );
          }}
        >
          {state.phase === 'unavailable' || state.taskPhase === 'unavailable'
            ? 'Background tasks · Unavailable'
            : state.taskPhase === 'loading'
              ? 'Background tasks · Checking…'
              : activeJobs.length
                ? `◌ ${activeJobs.length} background task(s)`
                : 'Background tasks · Idle'}
        </button>
      </footer>
      <div className="notifications" aria-label="Notifications">
        {state.notices.map((n) => (
          <Notification key={n.id} onDismiss={() => controller.dismiss(n.id)}>
            {n.message}
          </Notification>
        ))}
      </div>
      {menu && (
        <CommandMenu
          commands={controller.commands
            .list()
            .filter((command) => commandAvailable(command.id))
            .concat(
              menu.kind === 'application'
                ? [
                    {
                      id: 'open-settings',
                      label: 'Open Settings',
                      run: () => setWorkspace('Settings'),
                    },
                  ]
                : [],
            )}
          close={closeMenu}
          position={menu}
          anchor={menu.anchor ?? null}
        />
      )}
    </div>
  );
}
