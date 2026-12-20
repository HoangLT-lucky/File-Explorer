import { useEffect, useState } from 'react';
import { Button, Icon } from '@explorer/ui';
import type { BrowsePage, UsageFilesPage } from '@explorer/contracts';
import { storageFiles, revealStorageFile } from '../gateway';
import { formatBytes, displayPath } from '../features/file-format';
import type { NativeEntry } from './NativeDirectory';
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
  const queryKey = JSON.stringify([jobId, mode, days, offset]);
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
  const select = (item: UsageFilesPage['items'][number]) =>
    setSelection({ key: queryKey, id: item.entry.id });
  useEffect(() => {
    if (!jobId) return;
    let disposed = false;
    const timer = setTimeout(() => {
      setBusy(true);
      setError('');
      void storageFiles(jobId, mode, days, offset)
        .then((result) => {
          if (!disposed) {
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
  }, [jobId, mode, days, offset, revision, queryKey]);
  const items = page?.items ?? [];
  const actions = (item: UsageFilesPage['items'][number]) => (
    <>
      <Button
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
        Reveal in Explorer
      </Button>
      <Button onClick={() => add(item.entry)}>Add to review</Button>
    </>
  );
  return (
    <section
      className="storage-file-browser storage-detail-panel"
      aria-label="Storage files"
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
      {mode === 'large' && (
        <div className="storage-file-controls">
          <span>Ranked by logical size · Catalog limited to 50,000 files</span>
          <Button aria-pressed={sizeChart} onClick={() => setSizeChart(!sizeChart)}>
            File size chart
          </Button>
        </div>
      )}
      {!jobId ? (
        <div className="empty-state">
          <Icon name="storage" />
          <h2>Analyze a folder first</h2>
          <p>File observations are collected by the same scan as the Disk Analyzer.</p>
        </div>
      ) : error ? (
        <p role="alert">{error}</p>
      ) : (
        <>
          {page?.partial && (
            <p className="banner" role="status">
              Partial observations: the scan is still running, encountered errors, or reached a
              limit. Results are not a complete inventory.
            </p>
          )}
          {(busy || !page) && <p role="status">Loading file observations…</p>}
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
              {items.slice(0, 12).map((item) => (
                <button
                  key={item.entry.id}
                  title={item.entry.name}
                  onClick={() => select(item)}
                  aria-pressed={selected?.entry.id === item.entry.id}
                  aria-label={`Inspect ${item.entry.name}`}
                >
                  <span>{item.entry.name}</span>
                  <progress
                    max={Math.max(1, Number(items[0]?.entry.bytes ?? 0))}
                    value={Number(item.entry.bytes ?? 0)}
                    aria-label={item.entry.name + ' relative size'}
                  />
                  <strong>{formatBytes(item.entry.bytes)}</strong>
                </button>
              ))}
            </div>
          )}
          {revealError && <p role="alert">{revealError}</p>}
          {mode === 'large' ? (
            <div className="storage-file-list">
              <table className="usage-table" aria-label="Largest files">
                <thead>
                  <tr>
                    <th>File</th>
                    <th>Logical</th>
                    <th>Allocated</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.entry.id} data-selected={selected?.entry.id === item.entry.id}>
                      <th scope="row">
                        <button className="storage-file-name" onClick={() => select(item)}>
                          <Icon
                            name={
                              item.category === 'Images' || item.category === 'RAW photographs'
                                ? 'image'
                                : 'document'
                            }
                          />
                          <span>
                            {item.entry.name}
                            <small className="scan-path" title={displayPath(item.parentPath)}>
                              {displayPath(item.parentPath)}
                            </small>
                          </span>
                        </button>
                      </th>
                      <td>{formatBytes(item.entry.bytes)}</td>
                      <td>{formatBytes(item.allocated)}</td>
                      <td>{actions(item)}</td>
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
                  <button className="storage-file-name" onClick={() => select(item)}>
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
                  ? 'No eligible files were cataloged.'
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
          {selected && (
            <section className="usage-evidence" aria-label="Usage evidence">
              <header>
                <h2>{selected.entry.name}</h2>
                <Button onClick={() => setSelection(undefined)}>Close evidence</Button>
              </header>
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
                <dt>Estimated reclaimable</dt>
                <dd>
                  {selected.estimatedReclaimable == null
                    ? 'Unknown'
                    : formatBytes(selected.estimatedReclaimable)}
                </dd>
              </dl>
              <Button onClick={() => reveal(selected.parentPath)}>Open folder</Button>
            </section>
          )}
        </>
      )}
    </section>
  );
}
