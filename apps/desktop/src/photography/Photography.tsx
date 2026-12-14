import { useMemo, useState } from 'react';
import { useStoredState } from '../hooks/useStoredState';
import { PreviewDialog } from '../preview/Preview';
import type { Images } from '../viewer/images';
import { ContactSheet } from './ContactSheet';
import { Marks, Filters, Sidecar } from './Controls';
import { empty, matches, shortcut, stacks, type Mark, type Shot, type Rules } from './model';
import { useCatalog, useMetadata, useFiles, segmentSize, type Source } from './usePhotos';
import './photography.css';

type Session = { files: Shot[]; active: Shot; reference?: Shot; full: boolean };
const members = (files: Shot[]) => files.flatMap((f) => (f.jpeg ? [f.key, f.jpeg.key] : [f.key]));
export function Photography(source: Source) {
  const [start, change] = useState(0);
  const [rules, filter] = useState<Rules>({});
  const [albumName, choose] = useState('');
  const [panel, show] = useState('Info');
  return (
    <>
      {source.page.total > segmentSize && (
        <div className="ph-actions">
          <button disabled={!start} onClick={() => change(start - segmentSize)}>
            Previous group
          </button>
          {start + 1}–{Math.min(start + segmentSize, source.page.total)} of {source.page.total}{' '}
          entries
          <button
            disabled={start + segmentSize >= source.page.total}
            onClick={() => change(start + segmentSize)}
          >
            Next group
          </button>
        </div>
      )}
      <Library
        key={start}
        start={start}
        source={source}
        rules={rules}
        filter={filter}
        albumName={albumName}
        choose={choose}
        panel={panel}
        show={show}
      />
    </>
  );
}
function Library({
  source,
  start,
  rules,
  filter,
  albumName,
  choose,
  panel,
  show,
}: {
  source: Source;
  start: number;
  rules: Rules;
  filter: (r: Rules) => void;
  albumName: string;
  choose: (name: string) => void;
  panel: string;
  show: (panel: string) => void;
}) {
  const { page, navigate } = source;
  const folder = useMemo(() => JSON.stringify(page.path), [page.path]);
  const { files, folders, error, loading } = useFiles(source, start);
  const { catalog, update, failure, saving } = useCatalog(folder);
  const [session, review] = useState<Session>();
  const [paused, pause] = useState(false);
  const { metadata, prioritize, retryFailed } = useMetadata(
    folder,
    page.snapshot,
    files,
    !!session || paused,
  );
  const [paired, pair] = useStoredState(
    'explorer.photos.pair',
    true,
    (v): v is boolean => typeof v === 'boolean',
  );
  const [size, resize] = useStoredState(
    'explorer.photos.size',
    190,
    (v): v is number => typeof v === 'number' && v >= 130 && v <= 320,
  );
  const [newName, name] = useState('');
  const [deleting, confirmDelete] = useState('');
  const [folderQuery, searchFolders] = useState('');
  const [notice, notify] = useState('');
  const [focus, setFocus] = useState<number>();
  const [anchor, setAnchor] = useState<number>();
  const [selected, setSelected] = useState(new Set<number>());
  const folderOptions = folders
    .filter((f) => f.name.toLowerCase().includes(folderQuery.toLowerCase()))
    .slice(0, 128);
  const album = catalog?.albums.find((a) => a.name === albumName);
  const grouped = useMemo(() => stacks(files, paired), [files, paired]);
  const mark = (file: Shot) => catalog?.marks.get(file.key) ?? empty;
  const data = (file: Shot) =>
    metadata.get(file.index) ?? (file.jpeg ? metadata.get(file.jpeg.index) : undefined);
  const results = grouped.filter((f) => {
    if (album) {
      if (album.rules) {
        if (!matches(f, data(f), mark(f), album.rules)) return false;
      } else if (!album.members.has(f.key) && !(f.jpeg && album.members.has(f.jpeg.key)))
        return false;
    }
    return matches(f, data(f), mark(f), rules);
  });
  const chosen = results.filter((f) => selected.has(f.index));
  const active = chosen.find((f) => f.index === focus) ?? chosen[0] ?? results[0];
  const batch = chosen.length ? chosen : active ? [active] : [];
  const selection = new Set(batch.map((f) => f.index));
  const info = active && data(active);
  const select = (file: Shot, shift = false, toggle = false) => {
    setFocus(file.index);
    const from = results.findIndex((f) => f.index === (anchor ?? active?.index));
    const to = results.indexOf(file);
    if (shift && from >= 0) {
      setAnchor(results[from]!.index);
      setSelected(
        new Set(results.slice(Math.min(from, to), Math.max(from, to) + 1).map((f) => f.index)),
      );
      return;
    }
    setAnchor(file.index);
    if (toggle) {
      const next = new Set(selection);
      if (next.has(file.index)) next.delete(file.index);
      else next.add(file.index);
      setSelected(next);
    } else setSelected(new Set([file.index]));
  };
  const apply = (patch: Partial<Mark>, targets = batch) => {
    if (!targets.length) return;
    if (!catalog) {
      notify('Catalog unavailable. No marks saved.');
      return;
    }
    notify('');
    const keys = members(targets);
    update((c) => {
      for (const key of keys) c.marks.set(key, { ...(c.marks.get(key) ?? empty), ...patch });
    });
  };
  const open = (mode: 'view' | 'full' | 'compare', file = active) => {
    if (!file) return;
    if (mode === 'compare') {
      if (batch.length >= 2)
        review({ files: results, reference: batch[0]!, active: batch[1]!, full: false });
      else {
        const next = results[results.indexOf(file) + 1] ?? results[results.indexOf(file) - 1];
        if (next) review({ files: results, reference: file, active: next, full: false });
      }
    } else review({ files: results, active: file, full: mode === 'full' });
  };
  const images = useMemo<Images | undefined>(() => {
    if (!session) return;
    const position = session.files.indexOf(session.active);
    return {
      nearby: async (step) =>
        step === 1
          ? session.files.slice(position + 1, position + 6)
          : session.files.slice(Math.max(0, position - 5), position).reverse(),
      select: (photo) => {
        const next = session.files.find((f) => f.index === photo.index);
        if (next) review({ ...session, active: next });
      },
    };
  }, [session]);
  const reviewByIndex = useMemo(
    () => new Map(session?.files.map((file) => [file.index, file])),
    [session?.files],
  );
  const current = (index: number) => reviewByIndex.get(index)!;
  const failures = [...metadata.values()].filter((m) => m === null).length;
  const count = Object.values(rules).filter(Boolean).length;
  const create = (smart: boolean) => {
    const title = newName.trim();
    if (!title || catalog?.albums.some((a) => a.name === title)) return;
    const keys = members(batch);
    update((c) => {
      if (c.albums.some((a) => a.name === title)) throw new Error();
      c.albums.push({
        name: title,
        members: new Set(smart ? [] : keys),
        ...(smart ? { rules } : {}),
      });
    });
    name('');
  };
  const invalidName =
    !newName.trim() ||
    catalog?.albums.some((a) => a.name === newName.trim()) ||
    !catalog ||
    catalog.albums.length >= 100;
  return (
    <section aria-label="Photography workspace" className="ph">
      <header className="ph-actions">
        <strong>Contact sheet</strong>
        {page.parent && <button onClick={source.parent}>Parent</button>}
        <button onClick={source.refresh}>Refresh</button>
        <span>{results.length.toLocaleString()} photos</span>
        {folders.length > 128 && (
          <input
            type="search"
            aria-label="Find subfolder"
            placeholder="Find subfolder"
            value={folderQuery}
            onChange={(e) => searchFolders(e.target.value)}
          />
        )}
        {!!folders.length && (
          <select
            aria-label="Open subfolder"
            value=""
            onChange={(e) => navigate(folderOptions[Number(e.target.value)]!)}
          >
            <option value="" disabled>
              Folders ({folders.length})
            </option>
            {folderOptions.map((folder, i) => (
              <option value={i} key={folder.id}>
                {folder.name}
              </option>
            ))}
          </select>
        )}
        <button
          aria-pressed={paired}
          title="Pair matching filenames and apply marks to both files"
          onClick={() => pair(!paired)}
        >
          RAW + JPEG
        </button>
        <input
          type="range"
          aria-label="Thumbnail size"
          min="130"
          max="320"
          step="10"
          value={size}
          onChange={(e) => resize(Number(e.target.value))}
        />
        <div className="ph-spacer" />
        {['Filters', 'Collections', 'Info'].map((p) => (
          <button key={p} aria-pressed={panel === p} onClick={() => show(panel === p ? '' : p)}>
            {p}
            {p === 'Filters' && count ? ' · ' + count : ''}
          </button>
        ))}
      </header>
      {(album || !!count) && (
        <div className="ph-actions">
          {album && (
            <button onClick={() => choose('')}>
              {album.rules ? 'Smart · ' : ''}
              {album.name} ×
            </button>
          )}
          {!!count && (
            <button onClick={() => filter({})}>
              {Object.values(rules).filter(Boolean).join(' · ')} ×
            </button>
          )}
        </div>
      )}
      {(failure || notice || error || page.partial) && (
        <div role="status">
          {failure ||
            notice ||
            (error ? 'Directory changed. Refresh to retry.' : 'Partial directory scan.')}
        </div>
      )}
      <div className="ph-body">
        {results.length ? (
          <ContactSheet
            files={results}
            snapshot={page.snapshot}
            active={active}
            selection={selection}
            select={select}
            selectAll={() => setSelected(new Set(results.map((f) => f.index)))}
            open={open}
            apply={apply}
            marks={catalog?.marks}
            prioritize={prioritize}
            size={size}
          />
        ) : (
          <div className="empty-state">
            {loading
              ? 'Reading photos…'
              : files.length
                ? 'No matches in the photos indexed so far.'
                : folders.length
                  ? 'Choose a subfolder to browse photos.'
                  : 'No supported photos in this folder.'}
          </div>
        )}
        {panel && (
          <aside aria-label={panel} className="ph-side">
            {panel === 'Filters' ? (
              <Filters
                rules={rules}
                change={filter}
                formats={files.map((f) => f.format)}
                metadata={metadata}
              />
            ) : panel === 'Collections' ? (
              <>
                <h3>Folder collections</h3>
                <button
                  aria-pressed={!album}
                  onClick={() => {
                    choose('');
                    filter({});
                  }}
                >
                  All photos
                </button>
                {catalog?.albums.map((a) => (
                  <button
                    className="ph-album"
                    key={a.name}
                    aria-pressed={a === album}
                    onClick={() => {
                      choose(a.name);
                      filter({});
                    }}
                  >
                    {a.rules ? 'Smart · ' : ''}
                    {a.name}
                  </button>
                ))}
                {album && (
                  <>
                    {album.rules ? (
                      <button
                        onClick={() => {
                          filter(album.rules!);
                          choose('');
                          show('Filters');
                        }}
                      >
                        Load rules into filters
                      </button>
                    ) : (
                      <div className="ph-actions">
                        <button
                          disabled={!batch.length}
                          onClick={() =>
                            update((c) => {
                              const a = c.albums.find((a) => a.name === album.name)!;
                              for (const key of members(batch)) a.members.delete(key);
                            })
                          }
                        >
                          Remove selection
                        </button>
                      </div>
                    )}
                    {deleting === album.name ? (
                      <div className="ph-actions">
                        <p>Delete “{album.name}”? Photos and marks will stay in the folder.</p>
                        <button onClick={() => confirmDelete('')}>Cancel</button>
                        <button
                          onClick={() => {
                            update((c) => {
                              c.albums = c.albums.filter((a) => a.name !== album.name);
                            });
                            confirmDelete('');
                            choose('');
                          }}
                        >
                          Confirm deletion
                        </button>
                      </div>
                    ) : (
                      <button onClick={() => confirmDelete(album.name)}>Delete collection</button>
                    )}
                  </>
                )}
                <h3>Organize {batch.length} selected</h3>
                <select
                  aria-label="Add selection to collection"
                  value=""
                  disabled={!batch.length}
                  onChange={(e) => {
                    const title = e.target.value;
                    update((c) => {
                      const a = c.albums.find((a) => a.name === title)!;
                      for (const key of members(batch)) a.members.add(key);
                    });
                  }}
                >
                  <option value="">Add to collection…</option>
                  {catalog?.albums
                    .filter((a) => !a.rules)
                    .map((a) => (
                      <option key={a.name}>{a.name}</option>
                    ))}
                </select>
                <input
                  aria-label="Collection name"
                  placeholder="New collection name"
                  maxLength={80}
                  value={newName}
                  onChange={(e) => name(e.target.value)}
                />
                <button disabled={invalidName || !batch.length} onClick={() => create(false)}>
                  Save selection
                </button>
                <button disabled={invalidName || !count} onClick={() => create(true)}>
                  Save filters as smart collection
                </button>
                <p>
                  Smart collections follow the current filter rules as your ratings and photo
                  metadata change.
                </p>
              </>
            ) : active ? (
              <>
                <h3>{active.entry.name}</h3>
                {active.jpeg && (
                  <p>Paired with {active.jpeg.entry.name}. Marks apply to both files.</p>
                )}
                <strong>{batch.length} selected</strong>
                <Marks mark={mark(active)} apply={apply} disabled={!catalog} />
                {batch.length === 1 && catalog && (
                  <Sidecar
                    snapshot={page.snapshot}
                    index={active.index}
                    saving={saving > 0}
                    mark={mark(active)}
                    apply={apply}
                    report={notify}
                  />
                )}
                <h3>Capture</h3>
                {info ? (
                  <dl>
                    {Object.entries({
                      Camera: info.camera,
                      Lens: info.lens,
                      Date: info.taken,
                      Shutter: info.shutter,
                      Aperture: info.aperture,
                      ISO: info.iso,
                      'Focal length': info.focal,
                      Orientation: info.orientation,
                      Pixels: info.dimensions,
                      GPS: info.gps,
                    }).map(([key, value]) => (
                      <div key={key}>
                        <dt>{key}</dt>
                        <dd>{value || '—'}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p>{metadata.has(active.index) ? 'Metadata unavailable' : 'Reading metadata…'}</p>
                )}
                <details>
                  <summary>Keyboard shortcuts</summary>
                  <p>
                    Arrows to browse · Shift to extend · Space to review · C to compare · F for full
                    screen · 0–5 stars · P pick · X reject · U unflag · 6–9 and V label · B clear
                    label
                  </p>
                </details>
              </>
            ) : (
              <span>Select a photo</span>
            )}
          </aside>
        )}
      </div>
      <footer className="ph-actions">
        <button disabled={!active} onClick={() => open('view')}>
          Review
        </button>
        <button disabled={results.length < 2} onClick={() => open('compare')}>
          Compare
        </button>
        <button disabled={!active} onClick={() => open('full')}>
          Full screen
        </button>
        <span>
          {batch.length} selected{saving ? ' · Saving…' : ''}
        </span>
        <div className="ph-spacer" />
        {!!failures && <button onClick={retryFailed}>Retry {failures} missing</button>}
        {metadata.size < files.length && (
          <button onClick={() => pause(!paused)}>{paused ? 'Resume' : 'Pause'}</button>
        )}
        <span>
          Metadata {metadata.size} / {files.length}
        </span>
      </footer>
      {session && images && (
        <PreviewDialog
          target={{
            ...session.active,
            images,
            snapshot: page.snapshot,
            total: page.total,
            move: async () => false,
          }}
          close={() => {
            select(session.active);
            review(undefined);
          }}
          review={{
            ...(session.reference ? { reference: session.reference } : {}),
            initialFull: session.full,
            first: session.files[0]!.index,
            last: session.files.at(-1)!.index,
            isRaw: (i) => current(i).raw,
            controls: (i) => (
              <div className="ph-review">
                <span>{current(i).entry.name}</span>
                <Marks
                  mark={mark(current(i))}
                  apply={(patch) => apply(patch, [current(i)])}
                  disabled={!catalog}
                />
                <span role="status">
                  {failure || (saving ? 'Saving…' : '0–5 stars · P / X / U')}
                </span>
              </div>
            ),
            shortcut: (i, k) => {
              const patch = shortcut(k);
              if (patch) apply(patch, [current(i)]);
              return !!patch;
            },
          }}
        />
      )}
    </section>
  );
}
