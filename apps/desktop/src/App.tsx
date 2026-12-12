import { SessionDirectory } from './shell/SessionDirectory';
import { LayoutControls } from './shell/LayoutControls';
import { layoutPresets, validLayouts, type WorkspaceLayout } from './shell/layouts';
import { formatBytes } from './features/file-format';
import { useStoredState } from './hooks/useStoredState';
import { parseBrowse } from '@explorer/contracts';
import { type NativeEntry, type DirectoryHandle } from './workspaces/NativeDirectory';
import { NativeStorage } from './workspaces/NativeStorage';
import type { BrowsePage } from '@explorer/contracts';
import './workspaces/workspace.css';
import './workspaces/native.css';
import { PreviewWorkspace } from './workspaces/PreviewWorkspace';
import { NavigationSidebar } from './shell/NavigationSidebar';
import { DesktopTabs } from './shell/DesktopTabs';
import { AppearanceControls, SearchField, Notification, Icon } from '@explorer/ui';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { shellEvents } from './gateway';
import { ShellController } from './shell/controller';
import { PanelHandle } from './shell/PanelHandle';
import { CommandMenu } from './shell/CommandMenu';
import { ErrorBoundary } from './ErrorBoundary';
import { VirtualizationCheck } from './VirtualizationCheck';
export function App() {
  const directoryRef = useRef<DirectoryHandle>(null);
  const secondDirectoryRef = useRef<DirectoryHandle>(null);
  const syncing = useRef(false);
  const [controller] = useState(() => new ShellController());
  const state = useSyncExternalStore(controller.subscribe, controller.snapshot);
  const w = state.workspace;
  const active = controller.active;
  const location = w.tabs[w.activeTab] ?? 'Home';
  const [menu, setMenu] = useState<null | { x: number; y: number } | 'application'>(null);
  const [workspace, changeWorkspace] = useState('Explorer');
  const [layouts, setLayouts] = useStoredState<Record<string, WorkspaceLayout>>(
    'explorer.layouts.v3',
    {},
    validLayouts,
  );
  const [contentMaximized, setContentMaximized] = useState(false);
  const currentLayout: WorkspaceLayout = {
    sidebarWidth: w.sidebarWidth,
    previewWidth: w.previewWidth,
    sidebarOpen: w.sidebarOpen,
    previewOpen: w.previewOpen,
    dual: active.split !== 'none',
    split: active.split,
    synchronized: active.synchronized,
  };
  const applyLayout = (layout: WorkspaceLayout) => {
    if (layout.session) controller.restoreLayout(layout.session, layout.activeTab ?? 0);
    controller.workspace({
      sidebarWidth: layout.sidebarWidth,
      previewWidth: layout.previewWidth,
      sidebarOpen: layout.sidebarOpen,
      previewOpen: layout.previewOpen,
    });
    controller.patchTab({
      split: layout.split ?? (layout.dual ? 'vertical' : 'none'),
      synchronized: layout.synchronized ?? false,
    });
    setContentMaximized(false);
  };
  const setWorkspace = (next: string) => {
    if (next === workspace) return;
    setLayouts((old) => ({
      ...old,
      [workspace]: {
        ...currentLayout,
        dual,
      },
    }));
    if (layouts[next]) applyLayout(layouts[next]);
    else setDual(false);
    setContentMaximized(false);
    changeWorkspace(next);
  };
  const [selected, setSelected] = useState<NativeEntry>();
  const [root, setRoot] = useState<BrowsePage['path']>();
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
  const dual = active.split !== 'none';
  const setDual = (value: boolean) => controller.patchTab({ split: value ? 'vertical' : 'none' });
  const synchronize = (index: 0 | 1, next: import('./features/explorer-model').Location) => {
    if (!active.synchronized || syncing.current) return;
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
  useEffect(() => {
    let disposed = false;
    let stop: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout>;
    void controller.start();
    void shellEvents((id) => {
      if (id === 'volumes-changed') return void controller.refreshVolumes();
      if (id === 'checkpoint-quit') return void controller.checkpointQuit();
      if (id === 'back' && directoryRef.current?.travel(-1)) return;
      if (id === 'forward' && directoryRef.current?.travel(1)) return;
      if (id === 'sidebar' || id === 'preview') setContentMaximized(false);
      controller.commands.execute(id);
    }, controller.scheduleSave)
      .then((unlisten) => {
        if (disposed) unlisten();
        else stop = unlisten;
      })
      .catch(() => controller.notify('Native menu events are unavailable.'));
    const poll = async () => {
      await controller.poll();
      if (!disposed)
        timer = setTimeout(() => {
          void poll();
        }, 500);
    };
    timer = setTimeout(() => {
      void poll();
    }, 500);
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (
        event.altKey &&
        ['ArrowLeft', 'ArrowRight'].includes(event.key) &&
        directoryRef.current?.travel(event.key === 'ArrowLeft' ? -1 : 1)
      ) {
        event.preventDefault();
        return;
      }
      const before = controller.snapshot().workspace;
      controller.commands.keydown(event);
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
      controller.dispose();
      document.removeEventListener('keydown', key);
      window.removeEventListener('online', online);
      window.removeEventListener('offline', online);
    };
  }, [controller]);
  useEffect(() => {
    const restore = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) setContentMaximized(false);
    };
    document.addEventListener('keydown', restore);
    return () => document.removeEventListener('keydown', restore);
  }, []);
  const activeJobs = state.jobs.filter(
    (j) => !['Succeeded', 'Failed', 'Cancelled'].includes(j.state),
  );
  if (previewDesign) return <PreviewWorkspace onExit={() => setPreviewDesign(false)} />;
  return (
    <div className="app-shell" aria-busy={state.phase === 'closing'}>
      <header className="workspace-switcher">
        <div className="app-wordmark">
          <Icon name="columns" />
          <strong>File Explorer</strong>
        </div>
        <nav aria-label="Workspaces">
          {['Explorer', 'Gallery', 'Storage', 'Search', 'Activity', 'Settings'].map((name) => (
            <button
              key={name}
              aria-current={workspace === name ? 'page' : undefined}
              onClick={() => {
                setWorkspace(name);
                if (name === 'Storage') void controller.refreshVolumes();
              }}
            >
              {name}
            </button>
          ))}
        </nav>
      </header>
      <header className="tab-strip">
        <button
          aria-label="Application menu"
          aria-expanded={menu === 'application'}
          onClick={(e) => {
            e.currentTarget.focus();
            setMenu(menu ? null : 'application');
          }}
        >
          <Icon name="more" />
        </button>
        <DesktopTabs
          windowTargets={state.windowTargets}
          onDiscoverWindows={() => controller.discoverWindows()}
          onMoveTarget={(target, i) => {
            void controller.moveToWindow(target, i);
          }}
          tabs={w.tabs}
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
      </header>
      <nav className="toolbar" aria-label="Navigation toolbar">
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
        <form
          className="address"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            setWorkspace('Explorer');
            if (directoryRef.current)
              directoryRef.current.navigate({ label: String(data.get('location')), path: null });
            else controller.navigate(String(data.get('location')));
          }}
        >
          <input
            key={`${active.id}:${location}`}
            id="address"
            name="location"
            aria-label="Address bar"
            defaultValue={location}
            maxLength={4096}
          />
        </form>
        <SearchField
          label="Global search"
          id="search"
          type="search"
          aria-label="Global search"
          placeholder="Search current directory"
          value={state.query}
          onChange={(e) => controller.search(e.target.value)}
        />
        <button
          aria-label="Toggle sidebar"
          aria-pressed={w.sidebarOpen && !contentMaximized}
          onClick={() => {
            setContentMaximized(false);
            controller.commands.execute('sidebar');
          }}
        >
          <Icon name="sidebar" />
        </button>
        <button
          aria-label="Toggle preview"
          aria-pressed={w.previewOpen && !contentMaximized}
          onClick={() => {
            setContentMaximized(false);
            controller.commands.execute('preview');
          }}
        >
          <Icon name="inspector" />
        </button>
        <button
          className="content-maximize"
          aria-pressed={contentMaximized}
          onClick={() => setContentMaximized((v) => !v)}
        >
          {contentMaximized ? 'Restore panels' : 'Maximize content'}
        </button>
        <LayoutControls
          current={{ ...currentLayout, dual, session: state.session, activeTab: w.activeTab }}
          apply={applyLayout}
          workspace={workspace}
        />
      </nav>
      {!state.online && (
        <div className="banner" role="status">
          Offline · Local work remains available. Network volumes may be unreachable.
        </div>
      )}
      <div className="workspace">
        {w.sidebarOpen && !contentMaximized && (
          <>
            <div className="shell-sidebar-slot" style={{ width: w.sidebarWidth }}>
              <NavigationSidebar
                location={location}
                navigate={(name) => {
                  if (name === 'Activity') setWorkspace('Activity');
                  else if (name === 'Disk Usage' || name === 'Volumes') {
                    setWorkspace('Storage');
                    setStorageSection('Storage Overview');
                    void controller.refreshVolumes();
                  } else if (name === 'Review Queue') {
                    setWorkspace('Storage');
                    setStorageSection('Review Queue');
                  } else {
                    setWorkspace('Explorer');
                    if (directoryRef.current)
                      directoryRef.current.navigate({
                        label: name === 'Movies' ? 'Videos' : name,
                        path: null,
                      });
                    else controller.navigate(name === 'Movies' ? 'Videos' : name);
                  }
                }}
              />
            </div>
            <PanelHandle
              label="Resize sidebar"
              width={w.sidebarWidth}
              min={140}
              max={360}
              change={(sidebarWidth) => controller.workspace({ sidebarWidth })}
            />
          </>
        )}
        <main
          id="content"
          role="tabpanel"
          aria-labelledby={`tab-${w.activeTab}`}
          tabIndex={0}
          onContextMenu={(e) => {
            e.preventDefault();
            e.currentTarget.focus();
            setMenu({ x: e.clientX, y: e.clientY });
          }}
          onKeyDown={(e) => {
            if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
              e.preventDefault();
              setMenu({ x: 250, y: 140 });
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
                  The desktop connection is unavailable. Open the native application to browse your
                  files.
                </p>
                <button
                  onClick={() => {
                    void controller.start();
                  }}
                >
                  Check connection
                </button>
              </div>
            ) : workspace === 'Storage' ? (
              <NativeStorage
                key={storageSection}
                initialSection={storageSection}
                root={root}
                volumes={state.volumes?.labels ?? []}
                volumeDetails={state.volumes?.volumes}
                volumePhase={state.volumePhase}
                volumePartial={
                  !!state.volumes && (!state.volumes.complete || state.volumes.unavailableCount > 0)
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
                  const previous = current.panes[0];
                  const history = [
                    ...previous.history.slice(0, previous.cursor + 1),
                    { label: location, path },
                  ].slice(-100);
                  controller.updatePane(current.id, 0, {
                    history,
                    cursor: history.length - 1,
                    scroll: 0,
                  });
                }}
              />
            ) : workspace === 'Settings' ? (
              <div className="settings-workspace">
                <div className="workspace-heading">
                  <div className="eyebrow">Preferences</div>
                  <h1>Your workspace</h1>
                  <p>Appearance preferences are saved on this device.</p>
                </div>
                <section>
                  <h2>Appearance</h2>
                  <AppearanceControls />
                </section>
                <section>
                  <h2>Panels</h2>
                  <button
                    onClick={() => {
                      setContentMaximized(false);
                      controller.workspace({ sidebarOpen: !w.sidebarOpen });
                    }}
                  >
                    Toggle sidebar
                  </button>
                  <button
                    onClick={() => {
                      setContentMaximized(false);
                      controller.workspace({ previewOpen: !w.previewOpen });
                    }}
                  >
                    Toggle inspector
                  </button>
                  <button onClick={() => applyLayout(layoutPresets['General browsing']!)}>
                    Restore default layout
                  </button>
                </section>
                <section>
                  <h2>Developer tools</h2>
                  <button onClick={() => setPreviewDesign(true)}>
                    Open synthetic design preview
                  </button>
                  <button onClick={() => setDiagnostic(!diagnostic)}>Rendering diagnostic</button>
                  {diagnostic && <VirtualizationCheck />}
                </section>
              </div>
            ) : workspace === 'Activity' ? (
              <section className="activity-workspace">
                <div className="workspace-heading">
                  <div>
                    <div className="eyebrow">Background work</div>
                    <h1>Activity</h1>
                    <p>Directory browsing and storage scans share the Rust job scheduler.</p>
                  </div>
                </div>
                {state.jobs.length ? (
                  state.jobs.map((job) => (
                    <div className="activity-row" key={job.id}>
                      <Icon name="activity" />
                      <strong>{job.kind}</strong>
                      <span>{job.state}</span>
                      <span>
                        {job.completed} / {job.total ?? 'Unknown'}
                      </span>
                      {!['Succeeded', 'Cancelled', 'Failed'].includes(job.state) && (
                        <button
                          onClick={() => {
                            void controller.cancel(job.id);
                          }}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="empty-state">No background jobs</div>
                )}
              </section>
            ) : (
              <>
                <div className="native-workspace-tools">
                  <span>
                    {workspace === 'Search'
                      ? 'Search files in the current directory. Indexed global search is not available yet.'
                      : 'Local files'}
                  </span>
                  <button aria-pressed={dual} onClick={() => setDual(!dual)}>
                    <Icon name="columns" />
                    Dual pane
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
                        aria-pressed={active.synchronized}
                        onClick={() => controller.patchTab({ synchronized: !active.synchronized })}
                      >
                        Synchronize browsing
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => {
                      setWorkspace('Storage');
                      setStorageSection('Disk Analyzer');
                    }}
                  >
                    Analyze folder
                  </button>
                </div>
                <div
                  className="native-panes"
                  style={{ flexDirection: active.split === 'horizontal' ? 'column' : 'row' }}
                >
                  <SessionDirectory
                    controller={controller}
                    tabId={active.id}
                    paneIndex={0}
                    savedState={active.panes[0]}
                    onNavigate={(next) => synchronize(0, next)}
                    key={`${active.id}:${workspace}`}
                    navigationRef={directoryRef}
                    location={location}
                    query={state.query}
                    gallery={workspace === 'Gallery'}
                    onInspect={setSelected}
                    onRoot={setRoot}
                    onQueue={addToQueue}
                  />
                  {dual && (
                    <SessionDirectory
                      controller={controller}
                      tabId={active.id}
                      paneIndex={1}
                      savedState={active.panes[1]}
                      navigationRef={secondDirectoryRef}
                      onNavigate={(next) => synchronize(1, next)}
                      key={`second:${active.id}`}
                      location={location}
                      query=""
                      gallery={false}
                      onInspect={setSelected}
                      onRoot={setRoot}
                      onQueue={addToQueue}
                    />
                  )}
                </div>
              </>
            )}
          </ErrorBoundary>
        </main>
        {w.previewOpen &&
          !contentMaximized &&
          ['Explorer', 'Gallery', 'Search'].includes(workspace) && (
            <>
              <PanelHandle
                label="Resize preview"
                width={w.previewWidth}
                min={180}
                max={400}
                reverse
                change={(previewWidth) => controller.workspace({ previewWidth })}
              />
              <aside
                className="preview"
                aria-label="Preview and properties"
                style={{ width: w.previewWidth }}
              >
                <h2>Preview & properties</h2>
                {selected ? (
                  <div className="native-inspector">
                    <div className="native-file-icon">
                      <Icon name={selected.kind === 'Directory' ? 'folder' : 'document'} />
                    </div>
                    <h3>{selected.name}</h3>
                    <dl>
                      <dt>Kind</dt>
                      <dd>{selected.kind}</dd>
                      <dt>Logical size</dt>
                      <dd>{formatBytes(selected.bytes)}</dd>
                      <dt>Modified</dt>
                      <dd>
                        {selected.modified == null
                          ? 'Unknown'
                          : new Date(selected.modified * 1000).toLocaleString()}
                      </dd>
                      <dt>Created</dt>
                      <dd>
                        {selected.created == null
                          ? 'Unknown'
                          : new Date(selected.created * 1000).toLocaleString()}
                      </dd>
                      <dt>Read-only attribute</dt>
                      <dd>
                        {selected.readOnly == null ? 'Unknown' : selected.readOnly ? 'Yes' : 'No'}
                      </dd>
                      <dt>Usage history</dt>
                      <dd>Unknown</dd>
                    </dl>
                    {selected.error && <p role="alert">{selected.error}</p>}
                    <button onClick={() => addToQueue(selected)}>Add to review queue</button>
                    <p className="native-hint">
                      Preview decoding and media metadata are not available yet.
                    </p>
                  </div>
                ) : (
                  <div className="empty-state">
                    <p>No item selected</p>
                    <small>Select a file to inspect its properties.</small>
                  </div>
                )}
              </aside>
            </>
          )}
      </div>
      {state.tasksOpen && (
        <section className="task-panel" aria-label="Background tasks">
          <h2>Background tasks</h2>
          <button
            onClick={() => {
              void controller.simulate();
            }}
            disabled={state.phase !== 'ready'}
          >
            Simulate background job
          </button>
          {state.jobs.length === 0 && <p>No background tasks</p>}
          {state.jobs.map((job) => (
            <div key={job.id}>
              {job.kind} · {job.state} · {job.completed}/{job.total ?? '?'}{' '}
              {!['Succeeded', 'Failed', 'Cancelled'].includes(job.state) && (
                <button
                  onClick={() => {
                    void controller.cancel(job.id);
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          ))}
        </section>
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
        <button aria-expanded={state.tasksOpen} onClick={() => controller.toggleTasks()}>
          {activeJobs.length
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
          commands={controller.commands.list()}
          close={closeMenu}
          position={menu === 'application' ? undefined : menu}
        />
      )}
    </div>
  );
}
