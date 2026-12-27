import { useEffect, useRef, useState } from 'react';
import { Button, Icon, type IconName } from '@explorer/ui';
import type { BrowsePage, UsageFilesPage } from '@explorer/contracts';
import { storageFiles, revealStorageFile } from '../gateway';
import { formatBytes, displayPath } from '../features/file-format';
import { storageShare } from './storage-geometry';
import { materialPlatform } from '../shell/material';
import type { NativeEntry } from './NativeDirectory';
const fileTypes = ['Images', 'RAW photographs', 'Video', 'Audio', 'Archives', 'Documents', 'Other'];
const typeIcons: Record<string, IconName> = {
  Images: 'image',
  'RAW photographs': 'camera',
  Video: 'video',
  Audio: 'music',
  Archives: 'archive',
  Documents: 'document',
};
const date = (value: number | null | undefined) =>
  value == null ? 'Unavailable' : new Date(value * 1000).toLocaleString();
export function StorageFiles({
  jobId,
  mode,
  revision,
  add,
  reveal,
}: {
  jobId: string | null | undefined;
  mode: 'large' | 'unused' | 'downloads';
  revision: string;
  add: (entry: NativeEntry) => void;
  reveal: (path: BrowsePage['path']) => void;
}) {
  const [days, setDays] = useState(180);
  const [preset, setPreset] = useState('180');
  const [offset, setOffset] = useState(0);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [minimum, setMinimum] = useState('');
  const [retry, setRetry] = useState(0);
  const filtersActive = mode === 'large' && !!(query.trim() || category || minimum);
  const queryKey = JSON.stringify([jobId, mode, days, offset, query.trim(), category, minimum]);
  const resetPage = () => {
    setOffset(0);
    setSelection(undefined);
    setError('');
    setRevealError('');
  };
  const [result, setResult] = useState<{ key: string; page: UsageFilesPage }>();
  const page = result?.key === queryKey ? result.page : undefined;
  const [error, setError] = useState('');
  const [revealError, setRevealError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sizeChart, setSizeChart] = useState(false);
  const [selection, setSelection] = useState<{ key: string; id: string }>();
  const selected =
    selection?.key === queryKey
      ? page?.items.find((item) => item.entry.id === selection.id)
      : undefined;
  const mac = materialPlatform(navigator.platform) === 'mac';
  const source = useRef<HTMLButtonElement | null>(null);
  const evidence = useRef<HTMLElement>(null);
  const select = (item: UsageFilesPage['items'][number], button: HTMLButtonElement) => {
    source.current = button;
    setSelection({ key: queryKey, id: item.entry.id });
  };
  const closeEvidence = () => {
    setSelection(undefined);
    if (mac) {
      const trigger = source.current;
      if (trigger?.isConnected) trigger.focus();
      else
        evidence.current
          ?.closest('.storage-file-browser')
          ?.querySelector<HTMLButtonElement>('.storage-file-name[aria-pressed="true"]')
          ?.focus();
    }
  };
  useEffect(() => {
    const panel = evidence.current;
    if (!mac || !selection || !panel) return;
    // Inline details may open below the visible results on small screens.
    if (getComputedStyle(panel).getPropertyValue('--inline-details').trim() === '1') {
      panel.focus({ preventScroll: true });
      panel.scrollIntoView({ block: 'start' });
    }
  }, [mac, selection]);
  useEffect(() => {
    if (!jobId) return;
    let disposed = false;
    const timer = setTimeout(() => {
      setBusy(true);
      setError('');
      const filters =
        mode === 'large'
          ? {
              ...(query.trim() ? { query: query.trim() } : {}),
              ...(category ? { category } : {}),
              ...(minimum ? { minBytes: minimum } : {}),
            }
          : undefined;
      void storageFiles(jobId, mode, days, offset, filters)
        .then((result) => {
          if (!disposed) {
            if (result.jobId !== jobId || result.offset !== offset) {
              setError('Scan results changed. Retry to load the current observations.');
              setBusy(false);
              return;
            }
            setResult({ key: queryKey, page: result });
            setBusy(false);
          }
        })
        .catch(() => {
          if (!disposed) {
            setError(
              'File observations are unavailable. The scan may have been replaced; select the current scan and retry.',
            );
            setBusy(false);
          }
        });
    }, 100);
    return () => {
      disposed = true;
      clearTimeout(timer);
    };
  }, [jobId, mode, days, offset, revision, queryKey, query, category, minimum, retry]);
  const items = page?.items ?? [];
  const largestBytes = items.reduce((max, item) => Math.max(max, Number(item.entry.bytes ?? 0)), 0);
  const chartItems = sizeChart
    ? [...items]
        .sort((a, b) => Number(b.entry.bytes ?? 0) - Number(a.entry.bytes ?? 0))
        .slice(0, 12)
    : [];
  const actions = (item: UsageFilesPage['items'][number]) => (
    <>
      <Button
        aria-label="Reveal in Explorer"
        title="Reveal in Explorer"
        onClick={() => {
          setRevealError('');
          if (jobId)
            void revealStorageFile(jobId, item.entry.id).catch(() =>
              setRevealError(
                'Could not reveal this file. It may have moved or the scan may have changed.',
              ),
            );
        }}
      >
        <Icon name="folder" />
        {mode !== 'large' && 'Reveal in Explorer'}
      </Button>
      <Button aria-label="Add to review" title="Add to review" onClick={() => add(item.entry)}>
        <Icon name="checklist" />
        {mode !== 'large' && 'Add to review'}
      </Button>
    </>
  );
  return (
    <section
      className="storage-file-browser storage-detail-panel"
      aria-label="Storage files"
      onKeyDown={(event) => {
        if (
          mac &&
          selected &&
          event.key === 'Escape' &&
          !event.defaultPrevented &&
          !(event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement)
        ) {
          event.stopPropagation();
          closeEvidence();
        }
      }}
      aria-busy={busy || (!!jobId && !page && !error)}
    >
      {mode !== 'large' && (
        <>
          <div className="storage-file-controls">
            <label>
              Inactivity threshold{' '}
              <select
                aria-label="Inactivity threshold"
                value={preset}
                onChange={(e) => {
                  setPreset(e.target.value);
                  setOffset(0);
                  setSelection(undefined);
                  if (e.target.value !== 'custom') setDays(Number(e.target.value));
                }}
              >
                {[30, 90, 180, 365, 730].map((n) => (
                  <option key={n} value={n}>
                    {n === 730 ? '2 years' : `${n} days`}
                  </option>
                ))}
                <option value="custom">Custom duration</option>
              </select>
            </label>
            {preset === 'custom' && (
              <label>
                Days{' '}
                <input
                  aria-label="Custom inactivity days"
                  type="number"
                  min={1}
                  max={36500}
                  value={days}
                  onChange={(e) => {
                    const value = Number(e.target.value);
                    if (Number.isInteger(value) && value >= 1 && value <= 36500) {
                      setDays(value);
                      setOffset(0);
                    }
                  }}
                />
              </label>
            )}
          </div>
          <p className="native-hint">
            Inferred inactivity from available filesystem timestamps. Access time can be stale or
            changed by background software. These results do not prove that a file has never been
            opened. Recent or future timestamps prevent an inactivity suggestion.
          </p>
          {mode === 'downloads' && (
            <p className="native-hint">
              Only files under a directory named Downloads within this scan are included.
            </p>
          )}
        </>
      )}
      {mode === 'large' && jobId && (
        <div className="storage-ranking-toolbar">
          <label className="storage-ranking-search">
            <Icon name="search" />
            <input
              type="search"
              aria-label="Search large files"
              placeholder="Search file names"
              value={query}
              maxLength={64}
              onChange={(e) => {
                setQuery(e.target.value);
                resetPage();
              }}
            />
          </label>
          <label>
            File type
            <select
              aria-label="File type"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                resetPage();
              }}
            >
              <option value="">All types</option>
              {fileTypes.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>
          </label>
          <label>
            Minimum size
            <select
              aria-label="Minimum file size"
              value={minimum}
              onChange={(e) => {
                setMinimum(e.target.value);
                resetPage();
              }}
            >
              <option value="">Any size</option>
              <option value="1000000">1 MB</option>
              <option value="100000000">100 MB</option>
              <option value="1000000000">1 GB</option>
              <option value="10000000000">10 GB</option>
            </select>
          </label>
          {filtersActive && (
            <Button
              onClick={() => {
                setQuery('');
                setCategory('');
                setMinimum('');
                resetPage();
              }}
            >
              <Icon name="close" /> Clear filters
            </Button>
          )}
          <Button aria-pressed={sizeChart} onClick={() => setSizeChart(!sizeChart)}>
            <Icon name="analyze" /> File size chart
          </Button>
          <p className="storage-muted storage-ranking-note">
            Ranked by logical size · Filters search the retained catalog, up to 50,000 files.
          </p>
        </div>
      )}
      {!jobId ? (
        <div className="empty-state">
          <Icon name="storage" />
          <h2>Analyze a folder first</h2>
          <p>File observations are collected by the same scan as the Disk Analyzer.</p>
        </div>
      ) : error ? (
        <div className="storage-file-controls" role="alert">
          {error}
          <Button
            onClick={() => {
              setError('');
              setRetry((n) => n + 1);
            }}
          >
            <Icon name="refresh" /> Retry
          </Button>
        </div>
      ) : (
        <>
          {page?.partial && (
            <p className="banner" role="status">
              Partial observations: the scan is still running, encountered errors, or reached a
              limit. Results are not a complete inventory.
            </p>
          )}
          {(busy || !page) && (
            <p role="status" className="ranking-loading">
              Loading file observations…
            </p>
          )}
          {page && (
            <div className="storage-results-summary">
              <div>
                <small>Matching observations</small>
                <strong>{page.total.toLocaleString()}</strong>
              </div>
              <div>
                <small>On this page</small>
                <strong>{items.length}</strong>
              </div>
              <div>
                <small>Page logical size</small>
                <strong>
                  {formatBytes(
                    String(
                      items.reduce((total, item) => total + BigInt(item.entry.bytes ?? '0'), 0n),
                    ),
                  )}
                </strong>
              </div>
            </div>
          )}
          {sizeChart && (
            <div className="file-heatmap" aria-label="File size chart">
              <p className="storage-muted">
                Largest files on this page · Relative to the largest listed file
              </p>
              {chartItems.map((item) => (
                <button
                  key={item.entry.id}
                  title={item.entry.name}
                  onClick={(event) => select(item, event.currentTarget)}
                  aria-pressed={selected?.entry.id === item.entry.id}
                  aria-label={`Inspect ${item.entry.name}`}
                >
                  <span>{item.entry.name}</span>
                  <progress
                    max={Math.max(1, largestBytes)}
                    value={Number(item.entry.bytes ?? 0)}
                    aria-label={item.entry.name + ' relative size'}
                  />
                  <strong>{formatBytes(item.entry.bytes)}</strong>
                </button>
              ))}
            </div>
          )}
          {revealError && <p role="alert">{revealError}</p>}
          <div
            className={mode === 'large' ? 'storage-ranked-layout' : undefined}
            data-inspector={!!selected}
          >
            <div className="storage-ranked-results">
              {mode === 'large' ? (
                <div key={queryKey} className="storage-file-list storage-ranking-table">
                  <table className="usage-table" aria-label="Largest files">
                    <thead>
                      <tr>
                        <th>File</th>
                        <th aria-sort="descending">Logical size</th>
                        <th>Allocated</th>
                        <th>File type</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item) => (
                        <tr
                          key={item.entry.id}
                          data-selected={selected?.entry.id === item.entry.id}
                        >
                          <th scope="row">
                            <button
                              className="storage-file-name"
                              aria-pressed={selected?.entry.id === item.entry.id}
                              onClick={(event) => select(item, event.currentTarget)}
                            >
                              <Icon name={typeIcons[item.category] ?? 'document'} />
                              <span>
                                {item.entry.name}
                                <small className="scan-path" title={displayPath(item.parentPath)}>
                                  {displayPath(item.parentPath)}
                                </small>
                              </span>
                            </button>
                            {mac && (
                              <small className="ranking-meta">
                                {item.category} · Allocated{' '}
                                {item.allocated == null ? 'unknown' : formatBytes(item.allocated)}
                              </small>
                            )}
                          </th>
                          <td className="storage-size-cell">
                            <strong>{formatBytes(item.entry.bytes)}</strong>
                            <span className="usage-share-track" aria-hidden="true">
                              <span
                                style={{
                                  width: `${storageShare(Number(item.entry.bytes ?? 0), largestBytes) ?? 0}%`,
                                }}
                              />
                            </span>
                          </td>
                          <td>
                            {item.allocated == null ? 'Unknown' : formatBytes(item.allocated)}
                          </td>
                          <td className="storage-file-category">{item.category}</td>
                          <td className="storage-row-actions">{actions(item)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="storage-file-list" role="list" aria-label="Observed files">
                  {items.map((item) => (
                    <div
                      className="storage-file-row"
                      data-selected={selected?.entry.id === item.entry.id}
                      key={item.entry.id}
                      role="listitem"
                    >
                      <button
                        className="storage-file-name"
                        onClick={(event) => select(item, event.currentTarget)}
                      >
                        <Icon
                          name={
                            item.category === 'Images' || item.category === 'RAW photographs'
                              ? 'image'
                              : 'document'
                          }
                        />
                        <span>
                          {item.entry.name}
                          <small>
                            {item.category} ·{' '}
                            {item.usage === 'InferredInactivity'
                              ? 'Inferred inactivity'
                              : 'Usage unknown'}
                          </small>
                        </span>
                      </button>
                      <span>{formatBytes(item.entry.bytes)}</span>
                      {actions(item)}
                    </div>
                  ))}
                </div>
              )}
              {!busy && page && !items.length && (
                <div className="empty-state">
                  <h2>No matching observations</h2>
                  <p>
                    {mode === 'large'
                      ? filtersActive
                        ? 'No cataloged files match these filters. Try a different name, type or minimum size.'
                        : 'No eligible files were cataloged.'
                      : 'No cataloged files meet this threshold with the available evidence.'}
                  </p>
                </div>
              )}
              <div className="directory-pagination">
                <Button
                  disabled={busy || !page || offset === 0}
                  onClick={() => {
                    setSelection(undefined);
                    setOffset(Math.max(0, offset - 128));
                  }}
                >
                  Previous files
                </Button>
                <span>
                  {page
                    ? `${page.total ? offset + 1 : 0}–${Math.min(offset + 128, page.total)} of ${page.total}`
                    : 'No results yet'}
                </span>
                <Button
                  disabled={busy || !page || offset + 128 >= page.total}
                  onClick={() => {
                    setSelection(undefined);
                    setOffset(offset + 128);
                  }}
                >
                  Next files
                </Button>
              </div>
            </div>
            {selected && (
              <section
                ref={evidence}
                tabIndex={-1}
                className="usage-evidence"
                aria-label="Usage evidence"
              >
                <header>
                  <h2 title={selected.entry.name}>{selected.entry.name}</h2>
                  <Button
                    aria-label="Close evidence"
                    title="Close evidence"
                    onClick={closeEvidence}
                  >
                    <Icon name="close" />
                  </Button>
                </header>
                {mode === 'large' && (
                  <div className="storage-evidence-kind">
                    <Icon name={typeIcons[selected.category] ?? 'document'} />
                    <div>
                      <strong>{formatBytes(selected.entry.bytes)}</strong>
                      <small>{selected.category}</small>
                    </div>
                  </div>
                )}
                <dl>
                  <dt>Folder</dt>
                  <dd className="scan-location">{displayPath(selected.parentPath)}</dd>
                  <dt>Classification</dt>
                  <dd>
                    {selected.usage === 'InferredInactivity'
                      ? 'Inferred inactivity'
                      : 'Unknown usage'}
                  </dd>
                  <dt>Filesystem access time</dt>
                  <dd>{date(selected.accessed)}</dd>
                  <dt>Last modified</dt>
                  <dd>{date(selected.entry.modified)}</dd>
                  <dt>Created</dt>
                  <dd>{date(selected.entry.created)}</dd>
                  <dt>Intentional app use</dt>
                  <dd>Not recorded by this scan</dd>
                  <dt>Logical size</dt>
                  <dd>{formatBytes(selected.entry.bytes)}</dd>
                  <dt>Allocated size</dt>
                  <dd>{formatBytes(selected.allocated)}</dd>
                  <dt>Estimated private bytes</dt>
                  <dd>
                    {selected.estimatedReclaimable == null
                      ? 'Unknown'
                      : formatBytes(selected.estimatedReclaimable)}
                  </dd>
                </dl>
                <Button onClick={() => reveal(selected.parentPath)}>
                  <Icon name="folder" /> Open folder
                </Button>
              </section>
            )}
          </div>
        </>
      )}
    </section>
  );
}
