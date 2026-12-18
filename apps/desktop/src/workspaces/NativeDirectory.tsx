import { Photography } from '../photography/Photography';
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
import { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Button } from '@explorer/ui';
import { DownloadItem, ProviderStatus } from './ProviderStatus';
import { availabilityLabel, isResident } from '../features/availability';
import { errorMessage, type BrowsePage, type ShellVolumes } from '@explorer/contracts';
import { browseDirectory, loadVolumes, releaseDirectory } from '../gateway';
import { FileCanvas, type FileView } from '../features/FileCanvas';
import type { FileItem } from '../features/demo-data';
import { isSelected, nextSelection, type Selection } from '../features/selection';
import { formatBytes } from '../features/file-format';
import {
  breadcrumbs,
  columnLabels,
  defaults,
  emptySelection,
  PageCache,
  readPreferences,
  type FolderPreferences,
  type Location,
} from '../features/explorer-model';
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
  onQueue,
  onRoot,
  initialPath,
  client = nativeClient,
  navigationRef,
  onLocation,
  savedState,
  onState,
  onNavigate,
}: {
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
  onInspect: (target: PreviewTarget | undefined, quick?: boolean) => void;
  onQueue: (entry: NativeEntry) => void;
  onRoot: (path: BrowsePage['path']) => void;
  initialPath?: BrowsePage['path'] | undefined;
}) {
  const [history, setHistory] = useState<Location[]>(
    savedState?.history ?? [{ label: location, path: initialPath ?? null }],
  );
  const [cursor, setCursor] = useState(savedState?.cursor ?? 0);
  const target = history[cursor]!;
  const preferenceKey = JSON.stringify(target.path ?? target.label);
  const [preferences, setPreferences] = useState<FolderPreferences>(() => ({
    ...(savedState?.preferences ?? readPreferences(preferenceKey)),
    ...(gallery ? { view: 'gallery' as const } : {}),
  }));
  const downloadDialog = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState<BrowsePage>();
  const [cache, setCache] = useState(() => new PageCache());
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [address, setAddress] = useState(savedState?.history[savedState.cursor]?.label ?? location);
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
        }
      })
      .catch(() => {
        if (active) setVolumeError(true);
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
    const timer = setTimeout(
      () => {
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
            onRoot(result.path);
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
      },
      options.query ? 100 : 0,
    );
    return () => {
      clearTimeout(timer);
      abort.abort();
      if (snapshot && retained.current !== snapshot)
        void client.releaseDirectory(snapshot).catch(() => {});
    };
  }, [options, revision, onRoot, onLocation, client]);
  useEffect(() => {
    try {
      localStorage.setItem('explorer:favorites', JSON.stringify(favorites));
      localStorage.setItem('explorer:recent', JSON.stringify(recent));
    } catch {
      /* session-only */
    }
  }, [favorites, recent]);
  const configure = (patch: Partial<FolderPreferences>) => {
    const next = { ...preferences, ...patch };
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
      retained.current =
        column === 'child' && preferences.view === 'columns' && page ? page.snapshot : null;
      setColumnParent(column === 'child' && preferences.view === 'columns' ? page : undefined);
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
  const preview = useMemo<PreviewTarget | undefined>(() => {
    if (!entry || !page || !isResident(entry) || page.provider?.preview === false) return;
    return {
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
  useEffect(() => onInspect(photography ? undefined : preview), [preview, onInspect, photography]);
  const quick = () => {
    if (downloadDialog.current) downloadDialog.current.showModal();
    else if (preview) onInspect(preview, true);
  };
  const resolved = page ? { label: page.location, path: page.path } : target;
  const crumbs = breadcrumbs(resolved);
  const all = () =>
    setSelection({
      anchor: 0,
      focus: 0,
      start: 0,
      end: (page?.total ?? 0) - 1,
      toggles: new Set(),
    });
  const file = useMemo(
    () => createFileReader(cache, page, preferences),
    [cache, page, preferences],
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
  const pane = useRef<HTMLElement>(null);
  const system = useRef<(action: ItemCommand) => void>(null);
  const operations = useRef<(action: OperationShortcut) => void>(null);
  const windows = !!page && 'Windows' in page.path;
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
    focused: () => !!pane.current?.contains(document.activeElement),
  }));
  const sort = (key: string) => {
    if (key === 'tag' || key === 'rating') return;
    configure({
      sort: key,
      descending: preferences.sort === key ? !preferences.descending : false,
    });
  };

  if (photography)
    return (
      <section className="native-directory" aria-label="Photo browser" aria-busy={busy}>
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
      ref={pane}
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
      <div className="explorer-toolbar">
        <Button disabled={!cursor} onClick={() => travel(-1)}>
          Back
        </Button>
        <Button disabled={cursor >= history.length - 1} onClick={() => travel(1)}>
          Forward
        </Button>
        <Button
          disabled={!page?.parent}
          onClick={() => page?.parent && navigate({ label: 'Parent', path: page.parent })}
        >
          Parent directory
        </Button>
        <Button onClick={() => navigate({ label: 'Home', path: null })}>Home</Button>
        <Button
          onClick={() => {
            setVolumeRevision((n) => n + 1);
            setRevision((n) => n + 1);
          }}
        >
          Refresh
        </Button>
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
      </div>
      <form
        className="explorer-address"
        onSubmit={(e) => {
          e.preventDefault();
          if (address.trim()) navigate({ label: address.trim(), path: null });
        }}
      >
        <input
          aria-label="Address"
          maxLength={32767}
          value={address}
          onChange={(e) => {
            addressDirty.current = true;
            setAddress(e.target.value);
          }}
        />
        <Button type="submit">Go</Button>
      </form>
      <nav className="explorer-breadcrumbs" aria-label="Breadcrumbs">
        {crumbs.map((v, i) => (
          <button key={i} onClick={() => navigate(v)} title={v.label}>
            {v.label.split(/[\\/]/).filter(Boolean).at(-1) || '/'}
          </button>
        ))}
      </nav>
      <div className="explorer-toolbar">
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
          aria-label="Mounted drives"
          value=""
          onChange={(e) => {
            if (e.target.value.startsWith('cloud-')) {
              const root = volumes?.managed?.[Number(e.target.value.slice(6))];
              if (root) navigate(root);
              return;
            }
            const v = volumes?.volumes?.[Number(e.target.value)];
            if (v) navigate({ label: v.label, path: v.mount });
          }}
        >
          <option value="">{volumeError ? 'Drives unavailable' : 'Mounted drives'}</option>
          {volumes?.volumes?.map((v, i) => (
            <option key={i} value={i}>
              {v.label} · {v.kind}
              {v.filesystem ? ' · ' + v.filesystem : ''}
            </option>
          ))}
          {!!volumes?.managed?.length && (
            <optgroup label="Cloud storage">
              {volumes.managed.map((v, i) => (
                <option key={i} value={'cloud-' + i}>
                  {v.label}
                </option>
              ))}
            </optgroup>
          )}
        </select>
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
      </div>
      <div className="explorer-toolbar">
        <select
          aria-label="View mode"
          value={preferences.view}
          onChange={(e) => configure({ view: e.target.value as FileView })}
        >
          {(['list', 'details', 'grid', 'compact', 'columns', 'gallery'] as const).map((v) => (
            <option key={v} value={v}>
              {v === 'columns' ? 'Column' : v[0]!.toUpperCase() + v.slice(1)} view
            </option>
          ))}
        </select>
        <select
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
        <Button onClick={() => configure({ descending: !preferences.descending })}>
          {preferences.descending ? 'Descending' : 'Ascending'}
        </Button>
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
        <div className={`explorer-content explorer-${preferences.view}`}>
          {preferences.view === 'columns' && columnParent && (
            <DirectoryColumn
              key={columnParent.snapshot}
              page={columnParent}
              browse={client.browseDirectory}
              navigate={(next) => navigate(next, 'sibling')}
            />
          )}
          {preferences.view === 'gallery' && entry && (
            <div className="explorer-gallery-preview">
              <FileVisual file={file(selection.focus)} thumbnail pixels={512} />
              <strong>{entry.name}</strong>
              <span>
                {entry.kind} · {formatBytes(entry.bytes)}
              </span>
              <Button onClick={quick}>Quick preview</Button>
            </div>
          )}
          {page?.total ? (
            <FileCanvas
              initialScroll={scroll}
              onScrollPosition={setScroll}
              count={page.total}
              getFile={file}
              view={preferences.view}
              configuredColumns={preferences.columns}
              onColumnsChange={(columns) => configure({ columns })}
              selection={selection}
              select={(i, shift, toggle) => setSelection((s) => nextSelection(s, i, shift, toggle))}
              thumbnailSize={preferences.view === 'gallery' ? 220 : 160}
              onPreview={quick}
              onOpen={open}
              onSort={sort}
              sort={preferences.sort}
              descending={preferences.descending}
              onRange={range}
              onSelectAll={all}
            />
          ) : (
            <div className="empty-state">
              {query ? 'No matching files' : 'This folder is empty'}
            </div>
          )}
        </div>
      )}
      <footer className="directory-pagination">
        <span>
          {page
            ? `${page.total.toLocaleString()} items${page.partial ? ' · Partial scan' : ''}`
            : 'No snapshot'}
        </span>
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
      ...(availabilityLabel(e) ? { tag: availabilityLabel(e) } : {}),
      ...(page && e.kind === 'File' && isResident(e) && page.provider?.preview !== false
        ? { thumbnailSnapshot: page.snapshot }
        : {}),
      name: preferences.extensions || !extension ? e.name : e.name.slice(0, -extension.length - 1),
      kind: availabilityLabel(e) || e.kind,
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
