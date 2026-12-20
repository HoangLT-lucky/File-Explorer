import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Button, Icon, SearchField } from '@explorer/ui';
import {
  errorMessage,
  type BrowsePage,
  type SearchPage,
  type SearchRequest,
} from '@explorer/contracts';
import { browseDirectory, releaseDirectory, searchFiles } from '../gateway';
import { displayPath, formatBytes } from '../features/file-format';
import type { Location } from '../features/explorer-model';
import { useStoredState } from '../hooks/useStoredState';
import { transact } from '../photography/catalog';
import { subscribeChanges } from '../monitoring';
import './search.css';

const examples = [
  'name:holiday',
  'ext:raf',
  'type:image',
  'size:>100MB',
  'modified:last30days',
  'camera:Sony',
  'rating:>=4',
  'fuzzy:holidy',
  'path:Trips',
  'tag:Pick',
  'meta:read-only',
  'content:budget',
];
const validList = (v: unknown): v is string[] =>
  Array.isArray(v) && v.length <= 40 && v.every((s) => typeof s === 'string' && s.length <= 1024);
type Mode = SearchRequest['mode'];
type Hit = SearchPage['hits'][number];

function Highlight({ value, query }: { value: string; query: string }) {
  const terms = (query.match(/(?:[^\s"]+|"[^"]*")+/g) ?? []).flatMap((s) => {
    const i = s.indexOf(':');
    if (i >= 0 && !['name', 'path', 'ext'].includes(s.slice(0, i).toLowerCase())) return [];
    const word = s.slice(i + 1).replaceAll('"', '');
    return word ? [word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')] : [];
  });
  if (!terms.length) return /\bfuzzy:/i.test(query) ? <mark>{value}</mark> : <>{value}</>;
  return (
    <>
      {value
        .split(new RegExp('(' + terms.join('|') + ')', 'iug'))
        .map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part))}
    </>
  );
}

async function photoMarks(folder: BrowsePage['path']) {
  const { marks, albums } = await transact(JSON.stringify(folder));
  const result: SearchRequest['marks'] = [];
  for (const [key, m] of marks) {
    if (result.length >= 4096) break;
    const tags = [m.color, m.flag, ...albums.filter((a) => a.members.has(key)).map((a) => a.name)]
      .filter(Boolean)
      .join(' ');
    result.push({ key, rating: m.rating, tags: tags.slice(0, 64) });
  }
  return result;
}

export function SearchWorkspace({
  location,
  query,
  edit,
  open,
  submitOnOpen = false,
  consumeSubmit,
}: {
  location: Location;
  query: string;
  edit: (s: string) => void;
  open: (hit: Hit) => void;
  submitOnOpen?: boolean;
  consumeSubmit?: () => void;
}) {
  const [scope, setScope] = useState<BrowsePage>();
  const [mode, setMode] = useState<Mode>('direct');
  const [kind, setKind] = useState('');
  const [size, setSize] = useState('');
  const [modified, setModified] = useState('');
  const effectiveQuery = [
    query.trim(),
    kind && 'type:' + kind,
    size && 'size:' + size,
    modified && 'modified:' + modified,
  ]
    .filter(Boolean)
    .join(' ');
  const [history, setHistory] = useStoredState('explorer.search.history', [], validList);
  const [saved, setSaved] = useStoredState('explorer.search.saved', [], validList);
  const [exclusions, setExclusions] = useStoredState(
    'explorer.search.exclusions',
    '',
    (x): x is string => typeof x === 'string' && x.length <= 4096,
  );
  const [content, setContent] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [page, setPage] = useState<SearchPage>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ query: string; offset: number; mode: Mode }>();
  const job = useRef<AbortController | null>(null);
  const label = location.label,
    path = location.path;
  useEffect(() => {
    const abort = new AbortController();
    let snapshot: string | undefined;
    setScope(undefined);
    setPage(undefined);
    setError('');
    setDirty(false);
    setResult(undefined);
    setBusy(false);
    void browseDirectory(
      { location: label, path, offset: 0, query: '', sort: 'name', descending: false },
      abort.signal,
    )
      .then((p) => {
        if (abort.signal.aborted) {
          void releaseDirectory(p.snapshot).catch(() => {});
          return;
        }
        snapshot = p.snapshot;
        setScope(p);
      })
      .catch(() => {
        if (!abort.signal.aborted)
          setError('Cannot access this folder. Open it in Explorer and try again.');
      });
    const unsubscribe = subscribeChanges((ids) => {
      if (snapshot && (!ids || ids.includes(snapshot))) setDirty(true);
    });
    return () => {
      unsubscribe();
      abort.abort();
      const pending = job.current;
      job.current = null;
      pending?.abort();
      if (snapshot) void releaseDirectory(snapshot).catch(() => {});
    };
  }, [label, path]);

  const run = async (action: Mode, offset = 0) => {
    if (!scope || busy || job.current) return;
    const abort = new AbortController();
    job.current = abort;
    setError('');
    setPage(undefined);
    setBusy(true);
    const find = ['indexed', 'direct', 'native'].includes(action);
    if (action === 'refresh' || action === 'rebuild') setDirty(false);
    setResult(find ? { query: effectiveQuery, offset, mode: action } : undefined);
    try {
      const marks =
        action === 'indexed' || action === 'clear'
          ? []
          : await photoMarks(scope.path).catch(() => []);
      const next = await searchFiles(
        {
          snapshot: scope.snapshot,
          mode: action,
          offset,
          query: effectiveQuery,
          content,
          marks,
          exclusions: exclusions
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        },
        abort.signal,
        (progress) => {
          if (!abort.signal.aborted && job.current === abort) setPage(progress);
        },
      );
      if (abort.signal.aborted) return;
      setPage(next);
      if (find)
        setHistory((old) =>
          [effectiveQuery, ...old.filter((s) => s !== effectiveQuery)].slice(0, 20),
        );
      else setMode(action === 'clear' ? 'direct' : 'indexed');
    } catch (e) {
      if (!abort.signal.aborted) {
        setPage(undefined);
        setError(errorMessage(e));
      }
    } finally {
      if (job.current === abort) {
        job.current = null;
        setBusy(false);
        if (abort.signal.aborted) {
          setPage(undefined);
          setError('Cancelled.');
        }
      }
    }
  };
  const launchInitial = useEffectEvent(() => {
    consumeSubmit?.();
    if (effectiveQuery && effectiveQuery.length <= 1024) void run(mode);
  });
  useEffect(() => {
    if (submitOnOpen && scope && !busy) launchInitial();
  }, [submitOnOpen, scope, busy]);
  const apply = (s: string) => {
    // Saved queries already contain their filter clauses.
    setKind('');
    setSize('');
    setModified('');
    edit(s);
    document.getElementById('search')?.focus();
  };
  const current = result && result.query === effectiveQuery && result.mode === mode;
  const canRun = !!scope && !busy;
  const hasFilters = !!(kind || size || modified);
  return (
    <section className="file-search" aria-label="File search">
      <div className="search-head">
        <h1>Search files</h1>
        <div className="search-scope" title={scope ? displayPath(scope.path) : label}>
          <Icon name="folder" />
          <div>
            <span>Search in</span>
            <bdi>{scope ? displayPath(scope.path) : label}</bdi>
          </div>
          <small>Includes subfolders</small>
        </div>
        <form
          id="file-search"
          onSubmit={(e) => {
            e.preventDefault();
            void run(mode);
          }}
        >
          <div className="search-query-row">
            <SearchField
              id="search"
              label="Global search"
              placeholder="Enter a file name or keyword"
              value={query}
              maxLength={1024}
              onChange={(e) => edit(e.target.value)}
            />
            <Button
              type="submit"
              variant="primary"
              disabled={!canRun || !effectiveQuery || effectiveQuery.length > 1024}
            >
              <Icon name="search" />
              Find files
            </Button>
            {busy && (
              <Button onClick={() => job.current?.abort()}>
                <Icon name="close" />
                Cancel
              </Button>
            )}
          </div>
          <div className="search-filters" aria-label="Search filters">
            <label>
              File type
              <select value={kind} disabled={busy} onChange={(e) => setKind(e.target.value)}>
                <option value="">All files</option>
                <option value="image">Images & RAW</option>
                <option value="video">Videos</option>
                <option value="audio">Audio</option>
                <option value="document">Documents</option>
                <option value="archive">Archives</option>
                <option value="other">Other files</option>
              </select>
            </label>
            <label>
              File size
              <select value={size} disabled={busy} onChange={(e) => setSize(e.target.value)}>
                <option value="">Any size</option>
                <option value=">10MB">Over 10 MB</option>
                <option value=">100MB">Over 100 MB</option>
                <option value=">1GB">Over 1 GB</option>
              </select>
            </label>
            <label>
              Modified
              <select
                value={modified}
                disabled={busy}
                onChange={(e) => setModified(e.target.value)}
              >
                <option value="">Any time</option>
                <option value="last7days">Last 7 days</option>
                <option value="last30days">Last 30 days</option>
                <option value="last90days">Last 90 days</option>
              </select>
            </label>
            {hasFilters && (
              <Button
                disabled={busy}
                onClick={() => {
                  setKind('');
                  setSize('');
                  setModified('');
                }}
              >
                Clear filters
              </Button>
            )}
          </div>
        </form>
        <div className="search-library">
          <Button
            disabled={
              !effectiveQuery ||
              busy ||
              effectiveQuery.length > 1024 ||
              (!saved.includes(effectiveQuery) && saved.length >= 40)
            }
            onClick={() =>
              setSaved((old) =>
                old.includes(effectiveQuery)
                  ? old.filter((s) => s !== effectiveQuery)
                  : [effectiveQuery, ...old],
              )
            }
          >
            <Icon name="star" />
            {saved.includes(effectiveQuery) ? 'Unsave search' : 'Save search'}
          </Button>
          <select
            aria-label="Saved searches and history"
            value=""
            disabled={busy}
            onChange={(e) => apply(e.target.value)}
          >
            <option value="" disabled>
              Saved &amp; recent
            </option>
            <optgroup label="Saved">
              {saved.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </optgroup>
            <optgroup label="Recent">
              {history.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </optgroup>
          </select>
          {history.length > 0 && (
            <Button disabled={busy} onClick={() => setHistory([])}>
              <Icon name="journal" />
              Clear history
            </Button>
          )}
        </div>
        <details>
          <summary>
            <Icon name="sliders" />
            Advanced search &amp; index settings
          </summary>
          <label>
            Search method
            <select
              aria-label="Search source"
              value={mode}
              disabled={busy}
              onChange={(e) => {
                setMode(e.target.value as Mode);
                setPage(undefined);
              }}
            >
              <option value="direct">Direct filesystem (no index needed)</option>
              <option value="indexed">Local index</option>
              <option value="native">Operating system</option>
            </select>
          </label>
          <p>
            Direct search works without setup. Use the local index for repeated searches of large
            folders.
          </p>
          <p>
            Combine filters with spaces. Quote values with spaces. Use one word for content or fuzzy
            matching. Paths are relative to this folder.
          </p>
          <div className="search-examples">
            {examples.map((s) => (
              <button key={s} disabled={busy} onClick={() => apply(s)}>
                {s}
              </button>
            ))}
          </div>
          <p>
            Only this folder is indexed. Protected, hidden, linked and cloud-only items are skipped.
            The index stores names, metadata and optional text terms on this device.
          </p>
          <label>
            Exclude names{' '}
            <input
              placeholder="Cache, Builds"
              value={exclusions}
              maxLength={4096}
              disabled={busy}
              onChange={(e) => {
                setExclusions(e.target.value);
                setPage(undefined);
              }}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={content}
              disabled={busy}
              onChange={(e) => {
                setContent(e.target.checked);
                setPage(undefined);
              }}
            />{' '}
            Include document text
          </label>
          <div className="search-actions">
            <button disabled={!canRun} onClick={() => void run('refresh')}>
              Build or refresh index
            </button>
            <button disabled={!canRun} onClick={() => void run('rebuild')}>
              Rebuild index
            </button>
            <button disabled={!canRun} onClick={() => void run('clear')}>
              Remove local index
            </button>
          </div>
        </details>
        {mode === 'native' && (
          <p>
            Spotlight and Windows Search use indexed names or extensions and may miss recent files.
            If no candidates are available, search uses the filesystem.
          </p>
        )}
        {dirty && (
          <div className="search-actions" role="status">
            Folder changed. Results may be stale.{' '}
            {mode === 'indexed' && (
              <button disabled={!canRun} onClick={() => void run('refresh')}>
                Refresh index
              </button>
            )}
          </div>
        )}
        {page && result && !current && (
          <p role="status">Search options changed. Find files again to update these results.</p>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="search-actions" role="status">
          {busy && <progress aria-label="Searching" />}
          {page && (
            <span>
              {page.source} · {page.visited.toLocaleString()} checked
              {page.skipped > 0 && ` · ${page.skipped} excluded or incomplete`}
              {page.changed > 0 && ` · ${page.changed} updated`}
              {page.updated &&
                ` · Indexed ${new Date(page.updated * 1000).toLocaleString()} · ${page.watching ? 'Watching' : 'Watch unavailable'}`}
            </span>
          )}
        </div>
      </div>
      {!page && !busy && !error && (
        <div className="search-empty">
          <Icon name="search" />
          <h2>Find files in this folder</h2>
          <p>Enter a name, or use the file type, size and date filters above.</p>
        </div>
      )}
      {page && result && (
        <>
          <div className="search-actions search-pages">
            <strong>
              {page.hits.length
                ? `${result.offset + 1}–${result.offset + page.hits.length}`
                : busy
                  ? 'Searching…'
                  : 'No matches'}{' '}
              · {result.query}
            </strong>
            <button
              disabled={busy || !current || !result.offset}
              onClick={() => void run(mode, result.offset - 50)}
            >
              Previous
            </button>
            <button
              disabled={busy || !current || !page.more}
              onClick={() => void run(mode, result.offset + 50)}
            >
              Next
            </button>
          </div>
          <ul className="search-hits">
            {page.hits.map((hit) => (
              <li key={hit.relative}>
                <div>
                  <strong>
                    <bdi>
                      <Highlight value={hit.relative} query={result.query} />
                    </bdi>
                  </strong>
                  <small>
                    {hit.kind} · {formatBytes(hit.bytes)}
                    {hit.modified != null &&
                      ` · ${new Date(hit.modified * 1000).toLocaleDateString()}`}
                    {hit.rating > 0 && ` · ★ ${hit.rating}`}
                  </small>
                </div>
                <Button onClick={() => open(hit)}>
                  <Icon name="folder" />
                  Open folder
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
