import { useCallback, useEffect, useEffectEvent, useMemo, useState } from 'react';
import {
  AppearanceControls,
  Button,
  Icon,
  IconButton,
  PanelHandle,
  SearchField,
  Menu,
  Tooltip,
  Dialog,
  Notification,
  EmptyState,
  ErrorState,
  Checkbox,
  Slider,
  Select,
  SegmentedControl,
  FilterChip,
  StatusBadge,
} from '@explorer/ui';
import type { IconName } from '@explorer/ui';
import { DesktopTabs } from '../shell/DesktopTabs';
import { NavigationSidebar } from '../shell/NavigationSidebar';
import { FileCanvas } from '../features/FileCanvas';
import { nextSelection } from '../features/selection';
import type { Selection } from '../features/selection';
import type { FileView } from '../features/FileCanvas';
import { sampleFiles, photoAt, modifiedTime } from '../features/demo-data';
import type { FileItem } from '../features/demo-data';
import { Inspector } from '../features/Inspector';
import { GalleryView, ColumnView } from '../features/MediaViews';
import { StorageWorkspace } from './StorageWorkspace';
import { SettingsWorkspace } from './SettingsWorkspace';
import { useStoredState } from '../hooks/useStoredState';
import './workspace.css';
const workspaces = ['Explorer', 'Photography', 'Storage', 'Search', 'Settings'] as const;
type Workspace = (typeof workspaces)[number];
const viewIcons: Record<FileView, IconName> = {
  compact: 'list',
  details: 'details',
  list: 'list',
  grid: 'grid',
  gallery: 'gallery',
  columns: 'columns',
};
export function PreviewWorkspace({ onExit }: { onExit?: () => void }) {
  const params = new URLSearchParams(location.search);
  const initial = params.get('workspace');
  const [workspace, setWorkspace] = useState<Workspace>(
    workspaces.includes(initial as Workspace) ? (initial as Workspace) : 'Explorer',
  );
  const [view, setView] = useState<FileView>(
    (['details', 'list', 'grid', 'gallery', 'columns'].includes(params.get('view') ?? '')
      ? params.get('view')
      : 'details') as FileView,
  );
  const [tabs, setTabs] = useState(['Fieldwork', 'Brand & identity']);
  const [activeTab, setActiveTab] = useState(0);
  const [place, setPlace] = useState('Fieldwork');
  const [sidebar, setSidebar] = useState(true);
  const [inspector, setInspector] = useState(true);
  const [sidebarWidth, setSidebarWidth] = useStoredState(
    'explorer.demo.sidebar',
    208,
    (v): v is number => typeof v === 'number' && v >= 160 && v <= 300,
  );
  const [inspectorWidth, setInspectorWidth] = useStoredState(
    'explorer.demo.inspector',
    278,
    (v): v is number => typeof v === 'number' && v >= 220 && v <= 360,
  );
  const [selection, setSelection] = useState<Selection>({
    anchor: 4,
    focus: 4,
    start: 4,
    end: 4,
    toggles: new Set(),
  });
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState(false);
  const [specimenView, setSpecimenView] = useState<'list' | 'grid' | 'gallery'>('list');
  const [specimenFilter, setSpecimenFilter] = useState(true);
  const [sort, setSort] = useState('name');
  const [descending, setDescending] = useState(false);
  const [thumb, setThumb] = useState(176);
  const [notice, setNotice] = useState('');
  const [dialog, setDialog] = useState<'folder' | 'components' | null>(null);
  const [folderName, setFolderName] = useState('Untitled folder');
  const [created, setCreated] = useState<FileItem[]>([]);
  const [menu, setMenu] = useState<{
    x: number;
    y: number;
    kind: 'file' | 'sort' | 'more' | 'view';
  } | null>(null);
  const [state, setState] = useState<'ready' | 'empty' | 'error'>('ready');
  const [history, setHistory] = useState(['Fieldwork']);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [huge, setHuge] = useState(false);
  const [address, setAddress] = useState(false);
  const photos = workspace === 'Photography';
  const files = useMemo(
    () =>
      [...sampleFiles, ...created]
        .filter(
          (f) =>
            (!query || f.name.toLowerCase().includes(query.toLowerCase())) &&
            (!filter || f.photo !== undefined),
        )
        .sort((a, b) => {
          const cmp =
            sort === 'size'
              ? a.bytes - b.bytes
              : sort === 'kind'
                ? a.kind.localeCompare(b.kind)
                : sort === 'modified'
                  ? modifiedTime(a) - modifiedTime(b)
                  : (a.icon === 'folder' ? 0 : 1) - (b.icon === 'folder' ? 0 : 1) ||
                    a.name.localeCompare(b.name);
          return cmp * (descending ? -1 : 1);
        }),
    [created, query, filter, sort, descending],
  );
  const photoIndices = useMemo(() => {
    if (!photos) return [];
    const indices = Array.from({ length: 2400 }, (_, i) => i).filter((i) =>
      photoAt(i).name.toLowerCase().includes(query.toLowerCase()),
    );
    if (sort === 'name') indices.sort((a, b) => photoAt(a).name.localeCompare(photoAt(b).name));
    if (sort === 'size') indices.sort((a, b) => photoAt(a).bytes - photoAt(b).bytes);
    if (sort === 'kind') indices.sort((a, b) => photoAt(a).kind.localeCompare(photoAt(b).kind));
    return descending ? indices.reverse() : indices;
  }, [photos, query, sort, descending]);
  const count = huge ? 100_000 : photos ? photoIndices.length : files.length;
  const getFile = useCallback(
    (i: number) =>
      huge ? photoAt(i) : photos ? photoAt(photoIndices[i] ?? 0) : (files[i] ?? sampleFiles[0]!),
    [files, photos, huge, photoIndices],
  );
  const select = useCallback(
    (i: number, shift = false, toggle = false) =>
      setSelection((old) => nextSelection(old, i, shift, toggle)),
    [],
  );
  const selectedCount =
    state !== 'ready'
      ? 0
      : Math.max(0, Math.min(count - 1, selection.end) - selection.start + 1) +
        [...selection.toggles]
          .filter((i) => i < count)
          .reduce((sum, i) => sum + (i >= selection.start && i <= selection.end ? -1 : 1), 0);
  const current =
    count && state === 'ready' && selectedCount
      ? getFile(Math.min(selection.focus, count - 1))
      : undefined;
  const navigate = (name: string) => {
    if (name === 'Disk Usage') {
      setWorkspace('Storage');
      return;
    }
    if (name === 'Pictures') {
      setWorkspace('Photography');
      setView('grid');
      select(0);
      setPlace(name);
      return;
    }
    setPlace(name);
    setTabs((old) => old.map((t, i) => (i === activeTab ? name : t)));
    setHistory((old) => [...old.slice(0, historyIndex + 1), name]);
    setHistoryIndex(historyIndex + 1);
    setState(
      name === 'Studio NAS'
        ? 'error'
        : ['Duplicates', 'Archives', 'Activity'].includes(name)
          ? 'empty'
          : 'ready',
    );
  };
  const chooseWorkspace = (name: Workspace) => {
    setWorkspace(name);
    setState('ready');
    setQuery('');
    setFilter(false);
    setHuge(false);
    select(name === 'Photography' ? 0 : 4);
    setView(name === 'Photography' ? 'grid' : 'details');
  };
  const reorder = (from: number, to: number) => {
    if (!Number.isInteger(from) || from < 0 || from >= tabs.length) return;
    const next = [...tabs];
    const item = next.splice(from, 1)[0]!;
    next.splice(to, 0, item);
    setTabs(next);
    setActiveTab(to);
  };
  const closeTab = (i: number) => {
    if (tabs.length === 1) {
      setTabs(['Home']);
      setActiveTab(0);
      setPlace('Home');
      return;
    }
    setTabs((old) => old.filter((_, n) => i !== n));
    setActiveTab(Math.max(0, activeTab - (i <= activeTab ? 1 : 0)));
  };
  const newTab = () => {
    if (tabs.length >= 32) {
      setNotice('The preview supports up to 32 tabs.');
      return;
    }
    setTabs((old) => [...old, 'Home']);
    setActiveTab(tabs.length);
    setPlace('Home');
  };
  const handleShortcut = useEffectEvent((e: KeyboardEvent) => {
    const mod = /Mac/.test(navigator.platform) ? e.metaKey : e.ctrlKey;
    if (!mod || !['f', 'b', 'l', 't', 'w', 'p'].includes(e.key.toLowerCase())) return;
    e.stopImmediatePropagation();
    if (document.querySelector('dialog[open]')) return;
    e.preventDefault();
    if (e.key.toLowerCase() === 'f') document.getElementById('preview-search')?.focus();
    if (e.key.toLowerCase() === 'b') setSidebar((v) => !v);
    if (e.key.toLowerCase() === 'l') setAddress(true);
    if (e.key.toLowerCase() === 't') newTab();
    if (e.key.toLowerCase() === 'w') closeTab(activeTab);
    if (e.key.toLowerCase() === 'p' && e.shiftKey) setInspector((v) => !v);
  });
  useEffect(() => {
    const key = (e: KeyboardEvent) => handleShortcut(e);
    document.addEventListener('keydown', key, true);
    return () => document.removeEventListener('keydown', key, true);
  }, []);
  const openMenu = (e: React.MouseEvent<HTMLElement>, kind: 'sort' | 'more' | 'view') => {
    e.currentTarget.focus();
    const r = e.currentTarget.getBoundingClientRect();
    setMenu({ x: r.left, y: r.bottom + 4, kind });
  };
  const action = (
    label: string,
    icon: IconName,
    run: () => void,
    pressed?: boolean,
    disabled = false,
  ) => (
    <Tooltip text={label}>
      <IconButton label={label} aria-pressed={pressed} disabled={disabled} onClick={run}>
        <Icon name={icon} />
      </IconButton>
    </Tooltip>
  );
  const changeSort = (key: string) => {
    if (sort === key) setDescending((v) => !v);
    else {
      setSort(key);
      setDescending(false);
    }
  };
  const openFile = (file: FileItem) => {
    if (file.icon === 'folder') navigate(file.name);
    else if (file.photo !== undefined) setView('gallery');
    else setNotice(`${file.name} · Preview only; no external application opened.`);
  };
  const menuItems =
    menu?.kind === 'sort'
      ? ['name', 'kind', 'modified', 'size'].map((key) => ({
          id: key,
          label: `${sort === key ? '✓ ' : ''}Sort by ${key}`,
          run: () => changeSort(key),
        }))
      : menu?.kind === 'view'
        ? (Object.keys(viewIcons) as FileView[]).map((key) => ({
            id: key,
            label: `${view === key ? '✓ ' : ''}${key[0]!.toUpperCase() + key.slice(1)} view`,
            run: () => {
              setView(key);
            },
          }))
        : menu?.kind === 'more'
          ? [
              { id: 'folder', label: 'New sample folder', run: () => setDialog('folder') },
              {
                id: 'refresh',
                label: 'Refresh samples',
                run: () => {
                  setState('ready');
                  setNotice('Sample workspace refreshed.');
                },
              },
              { id: 'empty', label: 'Preview empty state', run: () => setState('empty') },
              { id: 'error', label: 'Preview error state', run: () => setState('error') },
              {
                id: 'large',
                label: huge ? 'Return to sample files' : '100,000-item rendering check',
                run: () => {
                  setHuge(!huge);
                  setView('grid');
                  select(0);
                },
              },
              {
                id: 'components',
                label: 'Interaction specimens',
                run: () => setDialog('components'),
              },
              {
                id: 'exit',
                label: 'Return to native workspace',
                run: () => (onExit ? onExit() : location.assign('/')),
              },
            ]
          : [
              {
                id: 'open',
                label: 'Open preview',
                shortcut: 'Enter',
                run: () => current && openFile(current),
              },
              {
                id: 'inspect',
                label: 'Show inspector',
                shortcut: 'Mod+Shift+P',
                run: () => setInspector(true),
              },
              {
                id: 'rename',
                label: 'Rename sample',
                run: () => setNotice('Rename is a design example; source files are untouched.'),
              },
              { id: 'folder', label: 'New sample folder', run: () => setDialog('folder') },
            ];
  return (
    <div className="preview-shell">
      <header className="workspace-switcher">
        <div className="app-wordmark">
          <Icon name="columns" />
          <strong>File Explorer</strong>
          <span className="demo-label">Design preview</span>
        </div>
        <nav aria-label="Workspaces">
          {workspaces.map((name) => (
            <button
              key={name}
              aria-current={workspace === name ? 'page' : undefined}
              onClick={() => chooseWorkspace(name)}
            >
              {name}
            </button>
          ))}
        </nav>
        <IconButton
          label="Return to native workspace"
          onClick={() => (onExit ? onExit() : location.assign('/'))}
        >
          <Icon name="close" />
        </IconButton>
      </header>
      <div className="preview-body">
        {sidebar && (
          <>
            <div className="sidebar-slot" style={{ width: sidebarWidth }}>
              <NavigationSidebar demo location={place} navigate={navigate} />
            </div>
            <PanelHandle
              label="Resize sidebar"
              width={sidebarWidth}
              min={160}
              max={300}
              change={setSidebarWidth}
            />
          </>
        )}
        <div className="preview-center">
          <DesktopTabs
            tabs={tabs}
            active={activeTab}
            onSelect={(i) => {
              setActiveTab(i);
              setPlace(tabs[i]!);
            }}
            onClose={closeTab}
            onNew={newTab}
            onReorder={reorder}
          />
          <div className="browser-toolbar" role="toolbar" aria-label="File navigation">
            <div className="toolbar-group">
              {action('Toggle sidebar · ⌘/Ctrl B', 'sidebar', () => setSidebar(!sidebar), sidebar)}
              {action(
                'Back',
                'back',
                () => {
                  setHistoryIndex(historyIndex - 1);
                  setPlace(history[historyIndex - 1]!);
                },
                undefined,
                historyIndex === 0,
              )}
              {action(
                'Forward',
                'forward',
                () => {
                  setHistoryIndex(historyIndex + 1);
                  setPlace(history[historyIndex + 1]!);
                },
                undefined,
                historyIndex === history.length - 1,
              )}
              {action('Parent directory', 'up', () => navigate('Studio'))}
            </div>
            <div className="path-control">
              {address ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const value = new FormData(e.currentTarget).get('path');
                    navigate(String(value));
                    setAddress(false);
                  }}
                >
                  <input
                    name="path"
                    aria-label="Address bar"
                    autoFocus
                    defaultValue={`Studio/${place}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setAddress(false);
                    }}
                  />
                </form>
              ) : (
                <nav aria-label="Breadcrumb" onDoubleClick={() => setAddress(true)}>
                  <button onClick={() => navigate('Studio')}>
                    <Icon name="folder" />
                    Studio
                  </button>
                  <Icon name="forward" />
                  <button onClick={() => setAddress(true)}>
                    {workspace === 'Photography' ? 'Field photography' : place}
                  </button>
                </nav>
              )}
            </div>
            <SearchField
              id="preview-search"
              disabled={huge}
              label="Search sample files"
              placeholder="Search this workspace"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                select(0);
              }}
            />
            <div className="toolbar-group toolbar-overflow">
              {action('Refresh samples', 'refresh', () => {
                setState('ready');
                setNotice('Sample workspace refreshed. No files were read.');
              })}
              {action('New folder', 'plus', () => setDialog('folder'))}
            </div>
            {action('Toggle inspector', 'inspector', () => setInspector(!inspector), inspector)}
            <IconButton label="Additional actions" onClick={(e) => openMenu(e, 'more')}>
              <Icon name="more" />
            </IconButton>
          </div>
          <div className="preview-content-row">
            <main
              id="content"
              role="tabpanel"
              aria-labelledby={`tab-${activeTab}`}
              className="preview-content"
              onContextMenu={(e) => {
                if (workspace === 'Settings' || workspace === 'Storage') return;
                e.preventDefault();
                e.currentTarget.focus();
                setMenu({ x: e.clientX, y: e.clientY, kind: 'file' });
              }}
              tabIndex={-1}
              onKeyDown={(e) => {
                if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
                  e.preventDefault();
                  const r = e.currentTarget.getBoundingClientRect();
                  setMenu({ x: r.x + 30, y: r.y + 80, kind: 'file' });
                }
              }}
            >
              {workspace === 'Storage' ? (
                <StorageWorkspace />
              ) : workspace === 'Settings' ? (
                <SettingsWorkspace openComponents={() => setDialog('components')} />
              ) : (
                <>
                  <div className="file-view-header">
                    <div>
                      <h1>
                        {workspace === 'Photography'
                          ? 'Field photography'
                          : workspace === 'Search'
                            ? 'Search results'
                            : place}
                      </h1>
                      <span>
                        {count.toLocaleString()} {photos ? 'photographs' : 'items'}
                        {workspace === 'Search' ? ' in sample workspace' : ''}
                      </span>
                    </div>
                    <div className="view-actions">
                      <Button
                        className="filter-button"
                        aria-pressed={filter}
                        onClick={() => {
                          setFilter(!filter);
                          select(0);
                        }}
                      >
                        <Icon name="filter" />
                        <span>Images only</span>
                      </Button>
                      <IconButton label="Sorting" onClick={(e) => openMenu(e, 'sort')}>
                        <Icon name="sort" />
                      </IconButton>
                      <div className="view-segment">
                        {(['details', 'grid', 'gallery'] as FileView[]).map((v) => (
                          <IconButton
                            key={v}
                            label={`${v} view`}
                            aria-pressed={view === v}
                            onClick={() => {
                              setView(v);
                            }}
                          >
                            <Icon name={viewIcons[v]} />
                          </IconButton>
                        ))}
                      </div>
                      <IconButton label="All view modes" onClick={(e) => openMenu(e, 'view')}>
                        <Icon name="down" />
                      </IconButton>
                    </div>
                  </div>
                  {workspace === 'Search' && (
                    <div className="search-scope">
                      <span className="scope-chip">This workspace</span>
                      <span>Search names · {query || 'All files'}</span>
                      <button
                        onClick={() => {
                          setQuery('');
                          setFilter(false);
                        }}
                      >
                        Clear filters
                      </button>
                    </div>
                  )}
                  {state === 'empty' || !count ? (
                    <EmptyState
                      title={query ? 'No matching files' : 'A little room for something new'}
                      action={
                        <Button
                          onClick={() => {
                            setState('ready');
                            setQuery('');
                            setFilter(false);
                          }}
                        >
                          Show sample files
                        </Button>
                      }
                    >
                      {query
                        ? 'Try another name or clear your filters.'
                        : 'This preview is empty. Add a sample folder or return to your files.'}
                    </EmptyState>
                  ) : state === 'error' ? (
                    <ErrorState
                      title="This location is unavailable"
                      onRetry={() => setState('ready')}
                    >
                      Studio NAS is offline. Reconnect the device, then try again. Your local files
                      are unaffected.
                    </ErrorState>
                  ) : view === 'gallery' ? (
                    <GalleryView
                      count={count}
                      getFile={getFile}
                      active={Math.min(selection.focus, count - 1)}
                      onSelect={(i) => select(i)}
                    />
                  ) : view === 'columns' ? (
                    <ColumnView
                      files={files}
                      active={Math.min(selection.focus, files.length - 1)}
                      onSelect={(i) => select(i)}
                    />
                  ) : (
                    <FileCanvas
                      count={count}
                      getFile={getFile}
                      view={view}
                      selection={selection}
                      select={select}
                      thumbnailSize={thumb}
                      onOpen={openFile}
                      onSort={changeSort}
                      sort={sort}
                      descending={descending}
                    />
                  )}
                </>
              )}
            </main>
            {inspector && workspace !== 'Settings' && workspace !== 'Storage' && (
              <>
                <PanelHandle
                  label="Resize inspector"
                  width={inspectorWidth}
                  min={220}
                  max={360}
                  reverse
                  change={setInspectorWidth}
                />
                <div className="inspector-slot" style={{ width: inspectorWidth }}>
                  <Inspector file={current} onClose={() => setInspector(false)} />
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      <footer className="workspace-status">
        <span>
          <span className="status-dot" />
          Synthetic workspace · No source files modified
        </span>
        <span className="status-selection">
          {selectedCount} item{selectedCount === 1 ? '' : 's'} selected
        </span>
        <div className="status-controls">
          {view === 'grid' && (
            <Slider
              label="Thumbnails"
              min={128}
              max={240}
              value={thumb}
              onChange={(e) => setThumb(Number(e.target.value))}
            />
          )}
          <span className="status-appearance">
            <AppearanceControls />
          </span>
        </div>
      </footer>
      {notice && (
        <div className="workspace-notice">
          <Notification onDismiss={() => setNotice('')}>{notice}</Notification>
        </div>
      )}
      <Dialog
        title={dialog === 'folder' ? 'New sample folder' : 'Interaction specimens'}
        open={!!dialog}
        onClose={() => setDialog(null)}
      >
        {dialog === 'folder' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!folderName.trim()) return;
              setCreated((old) => [
                ...old,
                {
                  id: sampleFiles.length + old.length,
                  name: folderName.trim(),
                  kind: 'Folder',
                  size: '0 items',
                  bytes: 0,
                  modified: 'Just now',
                  icon: 'folder',
                },
              ]);
              setDialog(null);
              setNotice('Sample folder created in this preview only.');
            }}
          >
            <p>Create a folder in the synthetic workspace. Nothing is written to disk.</p>
            <label>
              Folder name
              <input
                aria-label="Folder name"
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                maxLength={120}
                required
              />
            </label>
            <div className="dialog-actions">
              <Button type="submit" variant="primary">
                Create sample folder
              </Button>
            </div>
          </form>
        ) : (
          <div className="component-specimens">
            <p>Shared desktop controls in their default, disabled and selected states.</p>
            <div>
              <Button variant="primary">Primary action</Button>
              <Button>Secondary</Button>
              <Button disabled>Unavailable</Button>
            </div>
            <SegmentedControl
              label="Sample view mode"
              value={specimenView}
              options={[
                { value: 'list', label: 'List' },
                { value: 'grid', label: 'Grid' },
                { value: 'gallery', label: 'Gallery', disabled: true },
              ]}
              onChange={setSpecimenView}
            />
            {specimenFilter ? (
              <FilterChip label="Images" onRemove={() => setSpecimenFilter(false)} />
            ) : (
              <Button onClick={() => setSpecimenFilter(true)}>Add images filter</Button>
            )}
            <div>
              <StatusBadge tone="success">Ready</StatusBadge>{' '}
              <StatusBadge tone="warning">Review required</StatusBadge>{' '}
              <StatusBadge tone="danger">Failed</StatusBadge>
            </div>
            <Checkbox label="Selected option" defaultChecked />
            <Select label="File format">
              <option>Original</option>
              <option>JPEG</option>
            </Select>
            <progress aria-label="Sample progress" value={42} max={100} />
            <ErrorState
              title="Preview unavailable"
              onRetry={() => setNotice('Sample retry requested')}
            >
              The sample could not be decoded.
            </ErrorState>
          </div>
        )}
      </Dialog>
      {menu && (
        <Menu
          label={
            menu.kind === 'file'
              ? 'File actions'
              : menu.kind === 'sort'
                ? 'Sorting'
                : menu.kind === 'view'
                  ? 'View modes'
                  : 'Additional actions'
          }
          position={menu}
          close={() => setMenu(null)}
          items={menuItems}
        />
      )}
    </div>
  );
}
