import { formatBytes } from '../features/file-format';
import { useEffect, useMemo, useState } from 'react';
import { Button, Icon, IconButton, Slider } from '@explorer/ui';
import type { BrowsePage } from '@explorer/contracts';
import { browseDirectory } from '../gateway';
import { FileCanvas, type FileView } from '../features/FileCanvas';
import type { FileItem } from '../features/demo-data';
import { nextSelection, type Selection } from '../features/selection';
export type NativeEntry = BrowsePage['entries'][number];
export function NativeDirectory({
  location,
  query,
  gallery,
  onInspect,
  onQueue,
  onRoot,
  initialPath,
}: {
  location: string;
  query: string;
  gallery: boolean;
  onInspect: (entry: NativeEntry | undefined) => void;
  onQueue: (entry: NativeEntry) => void;
  onRoot: (path: BrowsePage['path']) => void;
  initialPath?: BrowsePage['path'] | undefined;
}) {
  const [target, setTarget] = useState<{
    path: BrowsePage['path'] | null;
    snapshot: string | null;
    offset: number;
  }>({ path: initialPath ?? null, snapshot: null, offset: 0 });
  const [page, setPage] = useState<BrowsePage>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [revision, setRevision] = useState(0);
  const [view, setView] = useState<FileView>(gallery ? 'grid' : 'details');
  const [thumb, setThumb] = useState(176);
  const [sort, setSort] = useState('name');
  const [descending, setDescending] = useState(false);
  const [selection, setSelection] = useState<Selection>({
    anchor: 0,
    focus: 0,
    start: 0,
    end: 0,
    toggles: new Set(),
  });
  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      setBusy(true);
      setError('');
      void browseDirectory({ location, query, sort, descending, ...target })
        .then((result) => {
          if (!current) return;
          setPage(result);
          setSelection({ anchor: 0, focus: 0, start: 0, end: 0, toggles: new Set() });
          setBusy(false);
        })
        .catch(() => {
          if (current) {
            setError(
              'This folder could not be read. It may be disconnected, restricted, busy, or its snapshot may have expired.',
            );
            setBusy(false);
          }
        });
    }, 150);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [location, query, sort, descending, target, revision]);
  const entries = useMemo(
    () =>
      (page?.entries ?? []).filter(
        (e) =>
          !gallery || /\.(jpe?g|png|webp|heic|tiff?|arw|cr[23]|nef|dng|mov|mp4)$/i.test(e.name),
      ),
    [page, gallery],
  );
  const files: FileItem[] = useMemo(
    () =>
      entries.map((e, id) => ({
        id,
        name: e.name,
        kind: e.kind,
        bytes: Number(e.bytes ?? 0),
        size: formatBytes(e.bytes),
        modified: e.modified == null ? 'Unknown' : new Date(e.modified * 1000).toLocaleDateString(),
        icon:
          e.kind === 'Directory'
            ? 'folder'
            : /\.(jpe?g|png|arw|dng|heic)$/i.test(e.name)
              ? 'image'
              : 'document',
      })),
    [entries],
  );
  const selected = busy || error ? undefined : entries[selection.focus];
  useEffect(() => onInspect(selected), [selected, onInspect]);
  useEffect(() => {
    if (page) onRoot(page.path);
  }, [page, onRoot]);
  const refresh = () => {
    setTarget((t) => ({ ...t, snapshot: null, offset: 0 }));
    setRevision((n) => n + 1);
  };
  return (
    <section
      className="native-directory"
      aria-label={gallery ? 'Gallery files' : 'Directory browser'}
      aria-busy={busy}
    >
      <div className="file-view-header">
        <div>
          <h1>
            {gallery ? 'Gallery' : page?.location.split(/[\\/]/).filter(Boolean).at(-1) || location}
          </h1>
          <span>
            {page
              ? `${page.total.toLocaleString()} items${page.partial ? ' · Partial scan' : ''}`
              : 'Local files'}
          </span>
        </div>
        <div className="view-actions">
          <IconButton
            label="Parent directory"
            disabled={!page?.parent || busy}
            onClick={() => setTarget({ path: page!.parent ?? null, snapshot: null, offset: 0 })}
          >
            <Icon name="up" />
          </IconButton>
          <IconButton label="Refresh directory" onClick={refresh}>
            <Icon name="refresh" />
          </IconButton>
          {(['list', 'details', 'grid'] as const).map((mode) => (
            <IconButton
              key={mode}
              label={`${mode} view`}
              aria-pressed={view === mode}
              onClick={() => setView(mode)}
            >
              <Icon name={mode} />
            </IconButton>
          ))}
          <Button disabled={!selected} onClick={() => selected && onQueue(selected)}>
            Add to review
          </Button>
        </div>
      </div>
      <div className="native-path" title={page?.location}>
        {page?.location ?? location}
      </div>
      {gallery && (
        <p className="native-hint">
          Media files in this directory page. Thumbnail and camera metadata decoding are not
          available yet.
        </p>
      )}
      {busy ? (
        <div className="empty-state" role="status">
          Reading directory…
        </div>
      ) : error ? (
        <div className="empty-state" role="alert">
          <h2>Location unavailable</h2>
          <p>{error}</p>
          <Button onClick={refresh}>Retry</Button>
        </div>
      ) : files.length ? (
        <FileCanvas
          count={files.length}
          getFile={(i) => files[i]!}
          view={view}
          selection={selection}
          select={(i, shift, toggle) => setSelection((s) => nextSelection(s, i, shift, toggle))}
          thumbnailSize={thumb}
          onOpen={(file) => {
            const entry = entries[file.id];
            if (entry?.kind === 'Directory')
              setTarget({ path: entry.path, snapshot: null, offset: 0 });
          }}
          onSort={(key) => {
            setTarget((t) => ({ ...t, snapshot: null, offset: 0 }));
            if (sort === key) setDescending((d) => !d);
            else {
              setSort(key);
              setDescending(false);
            }
          }}
          sort={sort}
          descending={descending}
        />
      ) : (
        <div className="empty-state">
          <Icon name="folder" />
          <h2>
            {query
              ? 'No matching files'
              : gallery
                ? 'No media files on this page'
                : 'This folder is empty'}
          </h2>
        </div>
      )}
      <footer className="directory-pagination">
        <Button
          disabled={busy || !page || page.offset === 0}
          onClick={() =>
            page &&
            setTarget((t) => ({
              ...t,
              snapshot: page.snapshot,
              offset: Math.max(0, page.offset - 256),
            }))
          }
        >
          Previous
        </Button>
        <span>
          {page
            ? `${page.total ? page.offset + 1 : 0}–${Math.min(page.total, page.offset + page.entries.length)} of ${page.total}`
            : 'No snapshot'}
        </span>
        <Button
          disabled={busy || !page || page.offset + 256 >= page.total}
          onClick={() =>
            page && setTarget((t) => ({ ...t, snapshot: page.snapshot, offset: page.offset + 256 }))
          }
        >
          Next
        </Button>
        {view === 'grid' && (
          <Slider
            label="Thumbnails"
            min={128}
            max={240}
            value={thumb}
            onChange={(e) => setThumb(Number(e.target.value))}
          />
        )}
      </footer>
    </section>
  );
}
