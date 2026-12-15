import { useEffect, useRef, useState } from 'react';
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
}: {
  location: Location;
  query: string;
  edit: (s: string) => void;
  open: (hit: Hit) => void;
}) {
  const [scope, setScope] = useState<BrowsePage>();
  const [mode, setMode] = useState<Mode>('direct');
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
      job.current?.abort();
      if (snapshot) void releaseDirectory(snapshot).catch(() => {});
    };
  }, [label, path]);

  const run = async (action: Mode, offset = 0) => {
    if (!scope || busy) return;
    const abort = new AbortController();
    job.current = abort;
    setError('');
    setPage(undefined);
    setBusy(true);
    const find = ['indexed', 'direct', 'native'].includes(action);
    if (action === 'refresh' || action === 'rebuild') setDirty(false);
    setResult(find ? { query, offset, mode: action } : undefined);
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
          query,
          content,
          marks,
          exclusions: exclusions
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        },
        abort.signal,
        setPage,
      );
      if (abort.signal.aborted) return;
      setPage(next);
      if (find) setHistory((old) => [query, ...old.filter((s) => s !== query)].slice(0, 20));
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
  const apply = (s: string) => {
    edit(s);
    document.getElementById('search')?.focus();
  };
  const tail = query.split(/\s+/).at(-1) ?? '';
  const suggestions = examples.filter(
    (s) => s.toLowerCase().startsWith(tail.toLowerCase()) && s !== tail,
  );
  const current = result && result.query === query && result.mode === mode;
  const canRun = !!scope && !busy;
  return (
    <section className="file-search" aria-label="File search">
      <div className="search-head">
        <div className="eyebrow">Search folder and subfolders</div>
        <h1>{scope ? displayPath(scope.path) : label}</h1>
        <form
          id="file-search"
          onSubmit={(e) => {
            e.preventDefault();
            void run(mode);
          }}
        >
          <select
            aria-label="Search source"
            value={mode}
            disabled={busy}
            onChange={(e) => {
              setMode(e.target.value as Mode);
              setPage(undefined);
            }}
          >
            <option value="direct">Direct filesystem</option>
            <option value="indexed">Local index</option>
            <option value="native">Operating system</option>
          </select>
          <button className="search-submit" disabled={!canRun || !query.trim()}>
            Find files
          </button>
          {busy && (
            <button type="button" onClick={() => job.current?.abort()}>
              Cancel
            </button>
          )}
          <button
            type="button"
            disabled={!query.trim() || busy || (!saved.includes(query) && saved.length >= 40)}
            onClick={() =>
              setSaved((old) =>
                old.includes(query) ? old.filter((s) => s !== query) : [query, ...old],
              )
            }
          >
            {saved.includes(query) ? 'Unsave search' : 'Save search'}
          </button>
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
            <button type="button" onClick={() => setHistory([])}>
              Clear history
            </button>
          )}
        </form>
        <div className="search-examples" aria-label="Query suggestions">
          {suggestions.slice(0, 6).map((s) => (
            <button
              key={s}
              disabled={busy}
              onClick={() => apply(query.slice(0, query.length - tail.length) + s + ' ')}
            >
              {s}
            </button>
          ))}
        </div>
        <details>
          <summary>Index settings and search syntax</summary>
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
        <p className="search-empty">
          Enter a query in Global search or choose a suggestion. Press Enter to search.
        </p>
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
                <button onClick={() => open(hit)}>Open folder</button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
