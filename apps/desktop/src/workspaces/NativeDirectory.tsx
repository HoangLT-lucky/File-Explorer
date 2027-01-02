import { materialPlatform } from '../shell/material';
import { useAnchoredPopover } from '../shell/use-anchored-popover';
import { useStoredState } from '../hooks/useStoredState';
import { FolderTrail } from './FolderTrail';
import { VolumeChoices } from '../features/VolumeChoices';
import { managedKey, volumeKey } from '../features/volume-model';
import { deferred } from '../deferred';
import { neighbors, type Images } from '../viewer/images';
import { subscribeChanges } from '../monitoring';
import { ArchiveDialog } from '../archives/ArchiveDialog';
import { NativeActions, type ItemCommand } from './NativeActions';
import { fileKey, type FileCommand } from '../shell/file-keys';
import { FileOperations, type OperationShortcut } from '../features/FileOperations';
import type { PaneState } from '../shell/session';
import { FileVisual } from '../features/FileVisual';
import { DirectoryColumn } from './DirectoryColumn';
import { useDirectoryPages } from '../features/use-directory-pages';
import { useId, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Button, Icon, type IconName } from '@explorer/ui';
import { DownloadItem, ProviderStatus } from './ProviderStatus';
import { availabilityLabel, isResident } from '../features/availability';
import { errorMessage, type BrowsePage, type ShellVolumes } from '@explorer/contracts';
import { browseDirectory, loadVolumes, releaseDirectory } from '../gateway';
import {
  FileContextMenu,
  type ContextPoint,
  type ContextAction,
} from '../features/FileContextMenu';
import { FileCanvas, type FileView } from '../features/FileCanvas';
import type { FileItem } from '../features/demo-data';
import { isSelected, selectionCount, nextSelection, type Selection } from '../features/selection';
import { formatCount, formatBytes } from '../features/file-format';
import {
  columnLabels,
  defaults,
  emptySelection,
  PageCache,
  readPreferences,
  type FolderPreferences,
  type Location,
} from '../features/explorer-model';
const Photography = deferred(() => import('../photography/Photography').then((m) => m.Photography));
const viewIcons = {
  list: 'list',
  details: 'details',
  grid: 'grid',
  compact: 'compact',
  columns: 'columns',
  gallery: 'gallery',
} satisfies Record<FileView, IconName>;
const viewName = (view: FileView) => view[0]!.toUpperCase() + view.slice(1);

function ToolbarChoice({
  label,
  icon,
  text,
  children,
}: {
  label: string;
  icon?: IconName;
  text: string;
  children: React.ReactNode;
}) {
  return (
    <label className="toolbar-choice" title={label + ' · ' + text}>
      {icon && <Icon name={icon} />}
      <span aria-hidden="true">{text}</span>
      <Icon name="down" className="choice-chevron" />
      {children}
    </label>
  );
}

const fileDateFormatter = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
});

export type NativeEntry = BrowsePage['entries'][number];
export interface PreviewTarget {
  // Properties remain available when a provider cannot read the content.
  previewAllowed?: boolean;
  systemAllowed?: boolean;
  images?: Images;
  snapshot: string;
  index: number;
  total: number;
  entry: NativeEntry;
  move: (step: number, abort: AbortSignal) => Promise<boolean>;
}
function savedLocations(key: string): Location[] {
  try {
    const values: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (Array.isArray(values))
      return values
        .filter(
          (v): v is Location =>
            !!v &&
            typeof v.label === 'string' &&
            v.label.length <= 32768 &&
            v.path &&
            (Array.isArray(v.path.Unix) || Array.isArray(v.path.Windows)),
        )
        .slice(0, 30);
  } catch {
    /* session-only fallback */
  }
  return [];
}
export type DirectoryHandle = {
  command: (action: FileCommand) => boolean;
  focused: () => boolean;
  travel: (step: number) => boolean;
  navigate: (location: Location) => void;
};
const nativeClient = { browseDirectory, loadVolumes, releaseDirectory };
export function NativeDirectory({
  location,
  query,
  gallery,
  photography = false,
  onInspect,
  onSelectionCount,
  onQueue,
  onRoot,
  initialPath,
  client = nativeClient,
  navigationRef,
  onLocation,
  savedState,
  onState,
  onNavigate,
  paneActive = true,
  splitPane = false,
  activate,
  searchField,
  marks,
}: {
  paneActive?: boolean;
  splitPane?: boolean;
  activate?: () => void;
  searchField?: React.ReactNode;
  marks?: Record<string, string>;
  savedState?: PaneState;
  onState?: (state: PaneState) => void;
  onNavigate?: (location: Location) => void;
  client?: typeof nativeClient;
  navigationRef?: React.Ref<DirectoryHandle>;
  onLocation?: (label: string) => void;
  location: string;
  query: string;
  gallery: boolean;
  photography?: boolean;
  onSelectionCount?: (count: number) => void;
  onInspect: (target: PreviewTarget | undefined, quick?: boolean) => void;
  onQueue: (entry: NativeEntry) => void;
  onRoot?: (path: BrowsePage['path']) => void;
  initialPath?: BrowsePage['path'] | undefined;
}) {
  const [history, setHistory] = useState<Location[]>(
    savedState?.history ?? [{ label: location, path: initialPath ?? null }],
  );
  const [cursor, setCursor] = useState(savedState?.cursor ?? 0);
  const target = history[cursor]!;
  const preferenceKey = JSON.stringify(target.path ?? target.label);
  const [preferences, setPreferences] = useState<FolderPreferences>(
    () => savedState?.preferences ?? readPreferences(preferenceKey),
  );
  const [galleryView, setGalleryView] = useStoredState<FileView>(
    'explorer.gallery-view.v1',
    'gallery',
    (value): value is FileView => typeof value === 'string' && Object.hasOwn(viewIcons, value),
  );
  const view = gallery ? galleryView : preferences.view;
  const mac = materialPlatform(navigator.platform) === 'mac';
  const [gridSize, setGridSize] = useStoredState<number>(
    'explorer.grid-thumbnail-size.v1',
    160,
    (v): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 100 && v <= 320,
  );
  const [gallerySize, setGallerySize] = useStoredState<number>(
    'explorer.gallery-thumbnail-size.v1',
    220,
    (v): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 100 && v <= 320,
  );
  const thumbnailSize = view === 'gallery' ? gallerySize : gridSize;
  const downloadDialog = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState<BrowsePage>();
  const [cache, setCache] = useState(() => new PageCache());
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [address, setAddress] = useState(savedState?.history[savedState.cursor]?.label ?? location);
  const optionsId = useId();
  const [context, setContext] = useState<{
    snapshot: string;
    index: number;
    entryId: string;
    point: ContextPoint;
  }>();
  const {
    trigger: folderTrigger,
    popup: folderPopup,
    position: positionFolder,
  } = useAnchoredPopover();
  const addressDirty = useRef(false);
  const [selection, setSelection] = useState<Selection>(() =>
    savedState?.selection
      ? { ...savedState.selection, toggles: new Set(savedState.selection.toggles) }
      : emptySelection(),
  );
  const [scroll, setScroll] = useState(savedState?.scroll ?? 0);
  const firstLoad = useRef(true);
  const refreshing = useRef(false);
  // Preserve the native path when leaving an address entered as display text.
  const resolvedHistory = useMemo(
    () =>
      page && !busy && !error
        ? history.map((item, i) =>
            i === cursor ? { label: page.location, path: page.path } : item,
          )
        : history,
    [history, cursor, page, busy, error],
  );
  useEffect(() => {
    onState?.({
      history: resolvedHistory,
      cursor,
      preferences,
      selection: { ...selection, toggles: [...selection.toggles].slice(0, 10000) },
      scroll,
    });
  }, [resolvedHistory, cursor, preferences, selection, scroll, onState]);
  const [favorites, setFavorites] = useState(() => savedLocations('explorer:favorites'));
  const [recent, setRecent] = useState(() => savedLocations('explorer:recent'));
  const [volumes, setVolumes] = useState<ShellVolumes>();
  const [volumeRevision, setVolumeRevision] = useState(0);
  const [volumeError, setVolumeError] = useState(false);
  const [volumeLoading, setVolumeLoading] = useState(true);
  const [columnParent, setColumnParent] = useState<BrowsePage>();
  const retained = useRef<string | null>(null);
  const generation = useRef(0);
  const [signal, setSignal] = useState<AbortSignal>();
  const controller = useRef<AbortController | null>(null);

  const options = useMemo(
    () => ({
      location: target.label,
      path: target.path,
      query,
      sort: preferences.sort,
      group: preferences.group,
      descending: preferences.descending,
      includeHidden: preferences.hidden,
      foldersFirst: preferences.foldersFirst,
    }),
    [
      target,
      query,
      preferences.sort,
      preferences.group,
      preferences.descending,
      preferences.hidden,
      preferences.foldersFirst,
    ],
  );
  useEffect(() => {
    let loadingParent = false;
    const abort = new AbortController();
    const unsubscribe = subscribeChanges((ids) => {
      if (!ids) {
        setVolumeLoading(true);
        setVolumeRevision((n) => n + 1);
        if (error && !busy) setRevision((n) => n + 1);
        return;
      }
      // Native invalidations repeat until release. Keep active operation dialogs intact.
      if (document.querySelector('dialog[open]')) return;
      if (page && !busy && ids.includes(page.snapshot) && !refreshing.current) {
        refreshing.current = true;
        setRevision((n) => n + 1);
      }
      if (!columnParent || loadingParent || !ids.includes(columnParent.snapshot)) return;
      loadingParent = true;
      void client
        .browseDirectory(
          {
            ...options,
            path: columnParent.path,
            location: columnParent.location,
            offset: 0,
            snapshot: null,
          },
          abort.signal,
        )
        .then((result) => {
          if (abort.signal.aborted || retained.current !== columnParent.snapshot) {
            void client.releaseDirectory(result.snapshot).catch(() => {});
            return;
          }
          retained.current = result.snapshot;
          setColumnParent(result);
          void client.releaseDirectory(columnParent.snapshot).catch(() => {});
        })
        .catch(() => {
          if (!abort.signal.aborted && retained.current === columnParent.snapshot) {
            retained.current = null;
            setColumnParent(undefined);
            void client.releaseDirectory(columnParent.snapshot).catch(() => {});
          }
        });
    });
    return () => {
      abort.abort();
      unsubscribe();
    };
  }, [page, busy, error, columnParent, options, client]);
  useEffect(() => {
    let active = true;
    void client
      .loadVolumes()
      .then((v) => {
        if (active) {
          setVolumes(v);
          setVolumeError(false);
          setVolumeLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setVolumeError(true);
          setVolumeLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [volumeRevision, client]);
  useEffect(() => {
    const id = ++generation.current;
    const live = refreshing.current;
    refreshing.current = false;
    let snapshot: string | undefined;
    const abort = new AbortController();
    controller.current = abort;
    const load = () => {
      if (abort.signal.aborted || id !== generation.current) return;
      setSignal(abort.signal);
      setBusy(true);
      setError('');
      setPage(undefined);
      if (!firstLoad.current) {
        setSelection(emptySelection());
        if (!live) setScroll(0);
      }
      firstLoad.current = false;
      void client
        .browseDirectory({ ...options, snapshot: null, offset: 0 }, abort.signal)
        .then((result) => {
          snapshot = result.snapshot;
          if (id !== generation.current || abort.signal.aborted) {
            void client.releaseDirectory(result.snapshot).catch(() => {});
            return;
          }
          const next = new PageCache();
          next.put(0, result.entries);
          setCache(next);
          setPage(result);
          setBusy(false);
          if (!addressDirty.current) setAddress(result.location);

          onLocation?.(result.location);
          const resolved = { label: result.location, path: result.path };
          setRecent((old) =>
            [
              resolved,
              ...old.filter((v) => JSON.stringify(v.path) !== JSON.stringify(result.path)),
            ].slice(0, 30),
          );
        })
        .catch((reason: unknown) => {
          if (id === generation.current && !abort.signal.aborted) {
            setError(errorMessage(reason));
            setBusy(false);
          }
        });
    };
    // Debounce typing only. Queueing a timer on every folder change costs a WebKit turn.
    const timer = options.query ? setTimeout(load, 100) : undefined;
    if (!timer) queueMicrotask(load);
    return () => {
      clearTimeout(timer);
      abort.abort();
      if (snapshot && retained.current !== snapshot)
        void client.releaseDirectory(snapshot).catch(() => {});
    };
  }, [options, revision, onLocation, client]);
  useEffect(() => {
    try {
      localStorage.setItem('explorer:favorites', JSON.stringify(favorites));
      localStorage.setItem('explorer:recent', JSON.stringify(recent));
    } catch {
      /* session-only */
    }
  }, [favorites, recent]);
  const configure = (patch: Partial<FolderPreferences>) => {
    const updates = { ...patch };
    if (gallery && updates.view) {
      setGalleryView(updates.view);
      delete updates.view;
      if (!Object.keys(updates).length) return;
    }
    const next = { ...preferences, ...updates };
    setPreferences(next);
    try {
      localStorage.setItem(`explorer:folder:${preferenceKey}`, JSON.stringify(next));
      if (page)
        localStorage.setItem(`explorer:folder:${JSON.stringify(page.path)}`, JSON.stringify(next));
    } catch {
      /* session-only */
    }
  };
  const navigate = (next: Location, column: 'child' | 'sibling' | 'location' = 'location') => {
    addressDirty.current = false;
    setAddress(next.label);
    controller.current?.abort();
    generation.current++;
    setBusy(true);
    if (column !== 'sibling') {
      if (retained.current) void client.releaseDirectory(retained.current).catch(() => {});
      retained.current = column === 'child' && view === 'columns' && page ? page.snapshot : null;
      setColumnParent(column === 'child' && view === 'columns' ? page : undefined);
    }
    setHistory([...resolvedHistory.slice(0, cursor + 1), next].slice(-100));
    setCursor(Math.min(cursor + 1, 99));
    setSelection(emptySelection());
    setScroll(0);
    onNavigate?.(next);
  };
  const travel = (step: number) => {
    const next = history[cursor + step];
    if (!next) return false;
    addressDirty.current = false;
    setAddress(next.label);
    controller.current?.abort();
    generation.current++;
    setBusy(true);
    if (retained.current) void client.releaseDirectory(retained.current).catch(() => {});
    retained.current = null;
    setColumnParent(undefined);
    setHistory(resolvedHistory);
    setCursor(cursor + step);
    setSelection(emptySelection());
    setScroll(0);
    onNavigate?.(next);
    return true;
  };
  useEffect(() => {
    const holder = retained;
    return () => {
      if (holder.current) void client.releaseDirectory(holder.current).catch(() => {});
    };
  }, [client]);

  const range = useDirectoryPages(
    busy || error ? undefined : page,
    cache,
    options,
    client.browseDirectory,
    signal,
    setError,
  );
  const index = selection.focus;
  const entry = busy || error || !isSelected(selection, index) ? undefined : cache.get(index);
  // Show the focused file on entry without selecting it for file operations.
  const galleryEntry =
    view === 'gallery' ? (entry ?? (mac && page?.total ? cache.get(index) : undefined)) : undefined;
  const preview = useMemo<PreviewTarget | undefined>(() => {
    if (!entry || !page) return;
    const previewAllowed =
      isResident(entry) && page.provider?.preview !== false && page.provider?.read !== false;
    return {
      previewAllowed,
      systemAllowed:
        isResident(entry) &&
        page.provider?.read !== false &&
        ['File', 'Directory', 'Package', 'Application'].includes(entry.kind),
      entry,
      index,
      total: page.total,
      snapshot: page.snapshot,
      images: {
        nearby: (step, abort, exhaustive) =>
          neighbors(
            index,
            page.total,
            step,
            abort,
            (i) => cache.get(i),
            (offset) =>
              client.browseDirectory({ ...options, offset, snapshot: page.snapshot }, abort),
            exhaustive,
          ),
        select: (photo) => {
          if (signal?.aborted) return;
          cache.put(photo.index, [photo.entry]);
          setSelection((s) => nextSelection(s, photo.index));
        },
      },
      move: async (step, abort) => {
        for (
          let i = index + step;
          i >= 0 && i < page.total && !abort.aborted && !signal?.aborted;
          i += step
        ) {
          let candidate = cache.get(i);
          if (!candidate) {
            const offset = step > 0 ? i : Math.max(0, i - 255);
            const read = async (offset: number) =>
              client.browseDirectory({ ...options, offset, snapshot: page.snapshot }, abort);
            let result = await read(offset);
            if (abort.aborted || signal?.aborted) return false;
            if (!result.entries[i - offset]) result = await read(i);
            if (abort.aborted || signal?.aborted) return false;
            cache.put(result.offset, result.entries);
            candidate = cache.get(i);
            if (!candidate) throw new Error('Expired snapshot');
          }
          if (candidate.kind === 'File' && isResident(candidate)) {
            setSelection((s) => nextSelection(s, i));
            return true;
          }
        }
        return false;
      },
    };
  }, [entry, index, page, signal, cache, client, options]);
  useEffect(() => {
    if (paneActive && page && !busy && !error) onRoot?.(page.path);
  }, [paneActive, page, busy, error, onRoot]);
  useEffect(() => {
    if (paneActive) onInspect(photography ? undefined : preview);
  }, [preview, onInspect, photography, paneActive]);
  const count = useMemo(
    () => (!page || busy || error ? 0 : selectionCount(selection, page.total)),
    [page, busy, error, selection],
  );
  useEffect(() => {
    if (paneActive) onSelectionCount?.(count);
  }, [count, paneActive, onSelectionCount]);
  const quick = () => {
    if (downloadDialog.current) downloadDialog.current.showModal();
    else if (preview?.previewAllowed) onInspect(preview, true);
  };
  const resolved = page && !busy && !error ? { label: page.location, path: page.path } : target;

  const all = () =>
    setSelection({
      anchor: 0,
      focus: 0,
      start: 0,
      end: (page?.total ?? 0) - 1,
      toggles: new Set(),
    });
  const windows = !!page && 'Windows' in page.path;
  const file = useMemo(
    () => createFileReader(cache, page, preferences, windows, marks),
    [cache, page, preferences, windows, marks],
  );
  const open = (item: FileItem) => {
    const e = cache.get(item.id);
    if (e?.kind === 'Directory' && isResident(e))
      navigate({ label: e.name, path: e.path }, 'child');
    else if (e && item.id === index) {
      if (e.kind === 'Application' || e.kind === 'Package') system.current?.('describe');
      else quick();
    }
  };
  const system = useRef<(action: ItemCommand) => void>(null);
  const operations = useRef<(action: OperationShortcut) => void>(null);
  const command = (action: FileCommand) => {
    if (!page || busy || error || photography || document.querySelector('dialog[open]'))
      return false;
    switch (action) {
      case 'refresh':
        setRevision((n) => n + 1);
        break;
      case 'parent':
        if (page.parent) navigate({ label: 'Parent', path: page.parent });
        break;
      case 'back':
        return travel(-1);
      case 'forward':
        return travel(1);
      case 'open':
        if (
          entry?.kind === 'Directory' ||
          entry?.kind === 'Package' ||
          (entry && !isResident(entry))
        )
          open(file(index));
        else system.current?.('open');
        break;
      case 'describe':
      case 'preview':
      case 'reveal':
        system.current?.(action);
        break;
      default:
        operations.current?.(action);
    }
    return true;
  };
  useImperativeHandle(navigationRef, () => ({
    travel,
    navigate,
    command,
    focused: () => paneActive,
  }));
  const openContext = (i: number, point: ContextPoint) => {
    const candidate = cache.get(i);
    if (!page || busy || error || !candidate) return;
    setSelection((s) => (isSelected(s, i) ? { ...s, focus: i } : nextSelection(s, i)));
    setContext({ snapshot: page.snapshot, index: i, entryId: candidate.id, point });
  };
  const contextActions: ContextAction[] = [];
  const contextCurrent =
    context &&
    page &&
    entry &&
    !busy &&
    !error &&
    context.snapshot === page.snapshot &&
    context.index === index &&
    context.entryId === entry.id;
  if (contextCurrent && entry) {
    if (count === 1) {
      if (entry.kind === 'Directory' && isResident(entry))
        contextActions.push({ label: 'Open folder', id: 'folder' });
      else if (entry.kind === 'File' && preview?.previewAllowed)
        contextActions.push({ label: 'Quick preview', id: 'preview' });
      if (preview?.systemAllowed) contextActions.push({ label: 'System actions', id: 'describe' });
      contextActions.push({ label: 'Add to review queue', id: 'queue' });
    }
    if (page.provider?.read !== false && count <= 256)
      contextActions.push({ label: 'Copy selected', id: 'copy' });
    if (count === 1 && page.provider?.rename !== false)
      contextActions.push({ label: 'Rename…', id: 'rename' });
    if (count <= 256 && page.provider?.trash !== false)
      contextActions.push({
        label: windows ? 'Move to Recycle Bin…' : 'Move to Trash…',
        id: 'trash',
      });
  }
  const sort = (key: string) => {
    if (key === 'tag' || key === 'rating') return;
    configure({
      sort: key,
      descending: preferences.sort === key ? !preferences.descending : false,
    });
  };

  const sizeControl = (view === 'grid' || view === 'gallery') && (
    <label className="thumbnail-size-control" title="Thumbnail size">
      <Icon name="image" />
      <input
        aria-label="Explorer thumbnail size"
        type="range"
        min={100}
        max={320}
        step={10}
        value={thumbnailSize}
        onChange={(e) =>
          (view === 'gallery' ? setGallerySize : setGridSize)(e.target.valueAsNumber)
        }
      />
      <output>{thumbnailSize} px</output>
    </label>
  );
  const drivePicker = (
    <ToolbarChoice
      label="Mounted drives"
      icon="drive"
      text={volumeLoading ? 'Refreshing drives…' : volumeError ? 'Drives unavailable' : 'Drives'}
    >
      <select
        aria-label="Mounted drives"
        value=""
        disabled={volumeLoading || volumeError}
        onChange={(e) => {
          if (volumeLoading || volumeError) return;
          const managed = volumes?.managed?.find((v) => managedKey(v) === e.target.value);
          if (managed) {
            navigate(managed);
            return;
          }
          const v = volumes?.volumes?.find((v) => volumeKey(v) === e.target.value);
          if (v) navigate({ label: v.label, path: v.mount });
        }}
      >
        <option value="">
          {volumeLoading ? 'Refreshing drives…' : volumeError ? 'Drives unavailable' : 'Drives'}
        </option>
        <VolumeChoices volumes={volumes?.volumes} managed={volumes?.managed} />
      </select>
    </ToolbarChoice>
  );

  if (photography)
    return (
      <section className="native-directory" aria-label="Photo browser" aria-busy={busy}>
        <div className="explorer-toolbar folder-tools photography-location-tools">
          {drivePicker}
          <Button
            disabled={volumeLoading}
            title="Refresh mounted drives"
            aria-label="Refresh mounted drives"
            onClick={() => {
              setVolumeLoading(true);
              setVolumeRevision((n) => n + 1);
            }}
          >
            <Icon name="refresh" />
          </Button>
          <span className="photography-current-path" title={resolved.label}>
            {resolved.label}
          </span>
        </div>
        {busy ? (
          <div className="empty-state" role="status">
            Reading directory…
          </div>
        ) : error || !page ? (
          <div role="alert">
            {error}
            <Button onClick={() => setRevision((n) => n + 1)}>Retry</Button>
          </div>
        ) : (
          <Photography
            key={page.snapshot}
            parent={() => page.parent && navigate({ label: 'Parent', path: page.parent })}
            refresh={() => setRevision((n) => n + 1)}
            page={page}
            options={options}
            browse={client.browseDirectory}
            navigate={(e) => navigate({ path: e.path, label: e.name })}
          />
        )}
      </section>
    );
  return (
    <section
      className="native-directory"
      data-platform={windows ? 'windows' : 'mac'}
      data-active={splitPane ? paneActive : undefined}
      onFocusCapture={activate}
      onPointerDownCapture={activate}
      onKeyDownCapture={(e) => {
        if (
          !(e.target instanceof HTMLElement) ||
          !e.target.matches('.file-canvas') ||
          e.target.closest('.explorer-parent-column')
        )
          return;
        const action = fileKey(e.nativeEvent, windows);
        if (action && command(action)) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      data-thumbnail-count={page?.total ?? 0}
      data-cache-entries={[...cache.pages.values()].reduce((n, p) => n + p.length, 0)}
      aria-label={gallery ? 'Gallery files' : 'Directory browser'}
      aria-busy={busy}
      onKeyDown={(e) => {
        if (e.ctrlKey || e.metaKey || e.nativeEvent.isComposing) return;
        if (e.altKey && e.key === 'ArrowLeft' && travel(-1)) {
          e.preventDefault();
          e.stopPropagation();
        }
        if (e.altKey && e.key === 'ArrowRight' && travel(1)) {
          e.preventDefault();
          e.stopPropagation();
        }
        if (e.altKey && e.key === 'ArrowUp' && page?.parent) {
          e.preventDefault();
          navigate({ label: 'Parent', path: page.parent });
        }
        if (e.key === 'F5') {
          e.preventDefault();
          setRevision((n) => n + 1);
        }
      }}
    >
      <div className="directory-header">
        <nav className="location-row" aria-label="Navigation toolbar">
          {splitPane && <small className="active-pane">{paneActive ? 'Active' : 'Pane'}</small>}
          <div className="navigation-cluster" role="group" aria-label="Folder navigation">
            <Button
              aria-label="Back"
              title={windows ? 'Back (Alt+Left)' : 'Back (⌘[)'}
              disabled={!cursor}
              onClick={() => travel(-1)}
            >
              <Icon name="back" />
            </Button>
            <Button
              aria-label="Forward"
              title={windows ? 'Forward (Alt+Right)' : 'Forward (⌘])'}
              disabled={cursor >= history.length - 1}
              onClick={() => travel(1)}
            >
              <Icon name="forward" />
            </Button>
            <Button
              aria-label="Parent directory"
              title={windows ? 'Parent directory (Alt+Up)' : 'Parent directory (⌘↑)'}
              disabled={!page?.parent}
              onClick={() => page?.parent && navigate({ label: 'Parent', path: page.parent })}
            >
              <Icon name="parent" />
            </Button>
            <Button
              aria-label="Home"
              title="Home"
              onClick={() => navigate({ label: 'Home', path: null })}
            >
              <Icon name="home" />
            </Button>
            <Button
              aria-label="Refresh"
              title={windows ? 'Refresh (Ctrl+R)' : 'Refresh (⌘R)'}
              onClick={() => {
                setVolumeLoading(true);
                setVolumeRevision((n) => n + 1);
                setRevision((n) => n + 1);
              }}
            >
              <Icon name="refresh" />
            </Button>
          </div>
          <form
            className="explorer-address"
            onSubmit={(e) => {
              e.preventDefault();
              if (address.trim()) {
                if (addressDirty.current) navigate({ label: address.trim(), path: null });
                else navigate(resolved);
                e.currentTarget.querySelector('input')?.blur();
              }
            }}
          >
            <div className="path-editor" data-dirty={address !== resolved.label}>
              <input
                id={paneActive ? 'address' : undefined}
                aria-label="Address"
                title={windows ? 'Address (Ctrl+L)' : 'Address (⌘L)'}
                onFocus={(e) => e.currentTarget.select()}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    addressDirty.current = false;
                    setAddress(resolved.label);
                    e.currentTarget.blur();
                  }
                }}
                maxLength={32767}
                value={address}
                onChange={(e) => {
                  addressDirty.current = true;
                  setAddress(e.target.value);
                }}
              />
              <FolderTrail location={resolved} navigate={navigate} />
            </div>
            <Button title="Go" aria-label="Go" type="submit">
              <Icon name="go" />
            </Button>
          </form>
          {searchField}
        </nav>
        <div className="explorer-toolbar folder-tools">
          {mac && (
            <div role="group" aria-label="Quick views" className="mac-views">
              {(['grid', 'details', 'columns', 'gallery'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  title={viewName(mode)}
                  aria-label={'Show ' + viewName(mode).toLowerCase() + ' view'}
                  aria-pressed={view === mode}
                  onClick={() => configure({ view: mode })}
                >
                  <Icon name={viewIcons[mode]} />
                </button>
              ))}
            </div>
          )}
          <ToolbarChoice label="View mode" icon={viewIcons[view]} text={viewName(view)}>
            <select
              aria-label="View mode"
              value={view}
              onChange={(e) => configure({ view: e.target.value as FileView })}
            >
              {(Object.keys(viewIcons) as FileView[]).map((v) => (
                <option key={v} value={v}>
                  {viewName(v)}
                </option>
              ))}
            </select>
          </ToolbarChoice>
          <ToolbarChoice label="Sort by" text={columnLabels[preferences.sort] ?? 'Name'}>
            <select
              title="Sort by"
              aria-label="Sort by"
              value={preferences.sort}
              onChange={(e) => configure({ sort: e.target.value })}
            >
              {Object.entries(columnLabels)
                .filter(([k]) => !['tag', 'rating'].includes(k))
                .map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
            </select>
          </ToolbarChoice>
          <Button
            aria-label={preferences.descending ? 'Descending' : 'Ascending'}
            title={preferences.descending ? 'Descending' : 'Ascending'}
            onClick={() => configure({ descending: !preferences.descending })}
          >
            <Icon
              name="sort"
              style={{ transform: preferences.descending ? 'none' : 'scaleY(-1)' }}
            />
          </Button>
          {drivePicker}
          {!mac && sizeControl}
          {navigationRef && (
            <button
              className="more-tools"
              ref={folderTrigger}
              popoverTarget={optionsId}
              title="More folder options"
              aria-label="More folder options"
            >
              <Icon name="more" />
            </button>
          )}
          {windows && page && !busy && !error && (
            <Button disabled={page.provider?.write === false} onClick={() => command('folder')}>
              <Icon name="plus" />
              New folder
            </Button>
          )}
          {page && !busy && !error && (
            <>
              <ArchiveDialog
                readOnly={page.provider?.write === false}
                key={page.snapshot}
                snapshot={page.snapshot}
                selection={selection}
                total={page.total}
                cache={cache}
                refresh={() => setRevision((n) => n + 1)}
              />
              <FileOperations
                shortcut={operations}
                windows={windows}
                provider={page.provider}
                snapshot={page.snapshot}
                selection={selection}
                cache={cache}
                total={page.total}
                refresh={() => setRevision((n) => n + 1)}
              />
            </>
          )}
          {busy && (
            <Button
              onClick={() => {
                controller.current?.abort();
                generation.current++;
                setBusy(false);
                setError('Navigation cancelled. Refresh to retry.');
              }}
            >
              Cancel navigation
            </Button>
          )}
        </div>
      </div>
      <div
        id={optionsId}
        ref={folderPopup}
        onToggle={positionFolder}
        popover={navigationRef ? 'auto' : undefined}
        className={navigationRef ? 'desktop-popover folder-options' : 'explorer-toolbar'}
      >
        {navigationRef && <strong>Folder options</strong>}
        <select
          aria-label="Navigation history"
          value=""
          onChange={(e) => travel(Number(e.target.value) - cursor)}
        >
          <option value="">History</option>
          {history.map((v, i) => (
            <option key={i} value={i}>
              {v.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Favorites"
          value=""
          onChange={(e) => navigate(favorites[Number(e.target.value)]!)}
        >
          <option value="">Favorites</option>
          {favorites.map((v, i) => (
            <option key={i} value={i}>
              {v.label}
            </option>
          ))}
        </select>
        <Button
          disabled={!page}
          onClick={() =>
            setFavorites((old) =>
              old.some((v) => JSON.stringify(v.path) === JSON.stringify(resolved.path))
                ? old.filter((v) => JSON.stringify(v.path) !== JSON.stringify(resolved.path))
                : [...old, resolved].slice(-30),
            )
          }
        >
          {favorites.some((v) => JSON.stringify(v.path) === JSON.stringify(resolved.path))
            ? 'Remove favorite'
            : 'Add favorite'}
        </Button>
        <select
          aria-label="Recent locations"
          value=""
          onChange={(e) => navigate(recent[Number(e.target.value)]!)}
        >
          <option value="">Recent locations</option>
          {recent.map((v, i) => (
            <option key={i} value={i}>
              {v.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Group by"
          value={preferences.group}
          onChange={(e) => configure({ group: e.target.value })}
        >
          <option value="">No grouping</option>
          <option value="kind">Type</option>
          <option value="extension">Extension</option>
        </select>
        <details>
          <summary>Columns and visibility</summary>
          <div className="explorer-options">
            {Object.entries(columnLabels).map(([k, v]) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={preferences.columns.includes(k)}
                  disabled={k === 'name'}
                  onChange={(e) =>
                    configure({
                      columns: e.target.checked
                        ? [...preferences.columns, k]
                        : preferences.columns.filter((c) => c !== k),
                    })
                  }
                />
                {v}
              </label>
            ))}
            {(['hidden', 'extensions', 'foldersFirst'] as const).map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={preferences[k]}
                  onChange={(e) => configure({ [k]: e.target.checked })}
                />
                {
                  {
                    hidden: 'Show hidden files',
                    extensions: 'Show file extensions',
                    foldersFirst: 'Folders first',
                  }[k]
                }
              </label>
            ))}
            <Button onClick={() => configure(defaults)}>Reset view</Button>
          </div>
        </details>
        <Button onClick={all} disabled={!page || busy}>
          Select all
        </Button>
        <Button
          disabled={!page || busy}
          onClick={() => setSelection((s) => ({ ...s, inverted: !s.inverted }))}
        >
          Invert selection
        </Button>
      </div>
      {busy ? (
        <div className="empty-state" role="status">
          Reading directory…
        </div>
      ) : error ? (
        <div className="empty-state" role="alert">
          {error}
          <Button onClick={() => setRevision((n) => n + 1)}>Retry</Button>
        </div>
      ) : (
        <div className={`explorer-content explorer-${view}`}>
          {view === 'columns' && columnParent && (
            <DirectoryColumn
              key={columnParent.snapshot}
              page={columnParent}
              browse={client.browseDirectory}
              navigate={(next) => navigate(next, 'sibling')}
            />
          )}
          {galleryEntry && (
            <div className="explorer-gallery-preview">
              <FileVisual file={file(selection.focus)} thumbnail pixels={512} />
              <div className="explorer-gallery-caption">
                <strong title={galleryEntry.name}>{galleryEntry.name}</strong>
                <span>
                  {galleryEntry.kind} · {formatBytes(galleryEntry.bytes)}
                </span>
              </div>
              <Button
                disabled={!entry}
                onClick={quick}
                title="Quick preview (Space)"
                aria-label="Quick preview"
              >
                <Icon name="quickPreview" />
                <span>Quick preview</span>
              </Button>
            </div>
          )}
          {page?.total ? (
            <FileCanvas
              filmstrip={mac}
              initialScroll={scroll}
              onScrollPosition={setScroll}
              count={page.total}
              getFile={file}
              view={view}
              configuredColumns={preferences.columns}
              onColumnsChange={(columns) => configure({ columns })}
              selection={selection}
              select={(i, shift, toggle) => {
                setContext(undefined);
                setSelection((s) => nextSelection(s, i, shift, toggle));
              }}
              thumbnailSize={thumbnailSize}
              onPreview={quick}
              onFocusIndex={(i) => {
                setContext(undefined);
                setSelection((s) => ({ ...s, focus: i }));
              }}
              onContext={openContext}
              onOpen={open}
              onSort={sort}
              sort={preferences.sort}
              descending={preferences.descending}
              onRange={range}
              onSelectAll={all}
            />
          ) : (
            <div className="empty-state">
              <Icon name={query ? 'search' : 'folder'} />
              <h2>{query ? 'No matching files' : 'This folder is empty'}</h2>
            </div>
          )}
        </div>
      )}
      {contextCurrent && context && contextActions.length > 0 && (
        <FileContextMenu
          point={context.point}
          actions={contextActions}
          close={() => setContext(undefined)}
          onAction={(action) => {
            if (!contextCurrent || !entry) return;
            if (action === 'folder') open(file(index));
            else if (action === 'preview') quick();
            else if (action === 'queue') onQueue(entry);
            else command(action);
          }}
        />
      )}
      <footer className="directory-pagination">
        {mac && sizeControl}
        <span>
          {page
            ? `${formatCount(page.total, 'item')}${page.partial ? ' · Partial scan' : ''}`
            : 'No snapshot'}
        </span>
        {count > 0 && <span>{count.toLocaleString()} selected</span>}
        {entry && (
          <Button
            aria-label="Selected file actions"
            title="Selected file actions (Shift+F10)"
            aria-haspopup="menu"
            aria-expanded={!!contextCurrent}
            onClick={(event) => {
              if (contextCurrent) {
                setContext(undefined);
                return;
              }
              const bounds = event.currentTarget.getBoundingClientRect();
              openContext(index, { x: bounds.left, y: bounds.top - 8 });
            }}
          >
            <Icon name="more" />
          </Button>
        )}

        {page &&
          entry &&
          isResident(entry) &&
          page.provider?.read !== false &&
          ['File', 'Directory', 'Package', 'Application'].includes(entry.kind) && (
            <NativeActions
              key={entry.id}
              command={system}
              entry={entry}
              snapshot={page.snapshot}
              index={index}
              contents={() => navigate({ label: entry.name, path: entry.path }, 'child')}
            />
          )}
        <Button disabled={!entry} onClick={() => entry && onQueue(entry)}>
          Add to review
        </Button>
        {page?.provider && <ProviderStatus provider={page.provider} />}
        {page && entry?.availability === 'CloudOnly' && entry.kind === 'File' ? (
          <DownloadItem
            key={entry.id}
            dialog={downloadDialog}
            snapshot={page.snapshot}
            entry={entry}
            index={index}
            refresh={() => setRevision((n) => n + 1)}
          />
        ) : (
          entry &&
          !isResident(entry) && (
            <span role="status">
              {entry.availability === 'Syncing'
                ? 'Sync in progress. Refresh when finished.'
                : 'Make this item available in your storage provider and refresh.'}
            </span>
          )
        )}
      </footer>
    </section>
  );
}

function createFileReader(
  cache: PageCache,
  page: BrowsePage | undefined,
  preferences: FolderPreferences,
  windows: boolean,
  marks: Record<string, string> | undefined,
) {
  // Entries are immutable within a snapshot. Evict formatted labels with their page.
  const items = new WeakMap<NativeEntry, FileItem>();
  return (i: number): FileItem => {
    const e = cache.get(i);
    if (!e)
      return {
        id: i,
        name: 'Loading…',
        kind: '',
        bytes: 0,
        size: '',
        modified: '',
        icon: 'document',
      };
    const cached = items.get(e);
    if (cached?.id === i) return cached;
    const extension =
      e.kind === 'Directory' ? '' : e.name.lastIndexOf('.') > 0 ? e.name.split('.').at(-1)! : '';
    const date = (t: number | null | undefined) =>
      t == null || !(Math.abs(t) <= 8.64e12) ? 'Unknown' : fileDateFormatter.format(t * 1000);
    const item: FileItem = {
      id: i,
      windows,
      ...(e.kind === 'Directory' && marks
        ? { folderMark: marks[JSON.stringify(e.path)] ?? '' }
        : {}),
      ...(availabilityLabel(e) ? { tag: availabilityLabel(e) } : {}),
      ...(page && e.kind === 'File' && isResident(e) && page.provider?.preview !== false
        ? { thumbnailSnapshot: page.snapshot }
        : {}),
      name: preferences.extensions || !extension ? e.name : e.name.slice(0, -extension.length - 1),
      kind:
        availabilityLabel(e) ||
        (e.kind === 'File' && extension && extension.length <= 8
          ? extension.toUpperCase() + ' file'
          : e.kind),
      bytes: Number(e.bytes ?? 0),
      size: formatBytes(e.bytes),
      modified: date(e.modified),
      created: date(e.created),
      extension,
      permissions:
        page?.provider?.write === false
          ? 'Read only'
          : e.readOnly == null
            ? 'Unknown'
            : e.readOnly
              ? 'Read only'
              : 'Read-only flag clear',
      icon:
        e.kind === 'Directory'
          ? 'folder'
          : /^(jpe?g|png|heic|webp)$/i.test(extension)
            ? 'image'
            : 'document',
      ...(preferences.group
        ? { group: preferences.group === 'kind' ? e.kind : extension || 'No extension' }
        : {}),
    };
    items.set(e, item);
    return item;
  };
}
