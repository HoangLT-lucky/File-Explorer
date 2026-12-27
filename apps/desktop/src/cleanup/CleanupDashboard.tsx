import { Icon } from '@explorer/ui';
import { useEffect, useRef, useState } from 'react';
import { errorMessage, type CleanupPage, type CleanupRequest } from '@explorer/contracts';
import type { Location } from '../features/explorer-model';
import { displayPath, formatBytes } from '../features/file-format';
import type { NativeEntry } from '../workspaces/NativeDirectory';
import { browseDirectory, fileOperation, releaseDirectory, storageCleanup } from '../gateway';
import { materialPlatform } from '../shell/material';
import './cleanup.css';
import './mac-cleanup.css';

type Action = CleanupRequest['action'];
type Item = CleanupPage['items'][number];
const all = 'User-selected folders';
const first = { category: all, days: 0, offset: 0 };
const estimate = (n: CleanupPage['estimate']) => (n == null ? 'Unknown' : formatBytes(n));
const accounting =
  'Based on private bytes or allocated blocks. Sharing and snapshots can reduce savings. Space may stay in use until Trash is emptied.';

function Evidence({ item }: { item: Item }) {
  return (
    <div className="cleanup-evidence">
      <strong>
        <bdi>{item.path}</bdi>
      </strong>
      <small>
        {formatBytes(item.bytes)} logical · Modified{' '}
        {new Date(item.modified * 1000).toLocaleDateString()}{' '}
        {item.categories.length > 0 && ' · ' + item.categories.join(' · ')}
      </small>
      <div className={item.caution ? 'attention' : 'reviewable'}>
        {item.caution ? 'Caution' : 'Safe to review'} · {item.reason}
      </div>
      {item.keeper && (
        <small>
          Keep <bdi>{item.keeper}</bdi>
        </small>
      )}
    </div>
  );
}

function ReviewDialog({
  page,
  folder,
  close,
  confirm,
}: {
  page: CleanupPage;
  folder: string;
  close: () => void;
  confirm: (caution: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const dismiss = useRef<HTMLButtonElement>(null);
  const [ack, setAck] = useState(false);
  const caution = page.items.some((i) => i.caution);
  useEffect(() => {
    ref.current?.showModal();
    if (materialPlatform(navigator.platform) === 'mac')
      dismiss.current?.focus({ preventScroll: true });
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="cleanup-title" onCancel={close}>
      <h2 id="cleanup-title">
        <Icon className="cleanup-glyph" name={page.proposal ? 'checklist' : 'quickPreview'} />
        {page.proposal ? 'Review cleanup plan' : 'File preview'}
      </h2>
      <div className="cleanup-detail" role="region" aria-label="Review details" tabIndex={0}>
        <p>
          <bdi>{folder}</bdi>
        </p>
        {page.proposal && (
          <>
            <strong className="cleanup-estimate">
              {page.items.length} selected · Estimated reclaimable {estimate(page.estimate)}
            </strong>
            <p>{accounting} Identical file contents can have different tags and extra streams.</p>
          </>
        )}
        <div className="cleanup-samples">
          {page.items.map((item) => (
            <article key={item.index}>
              <Evidence item={item} />
              {item.picture ? (
                <img src={item.picture} alt={'Preview of ' + item.path} />
              ) : (
                <pre dir="auto">{item.excerpt ?? 'Preview unavailable'}</pre>
              )}
            </article>
          ))}
        </div>
      </div>
      {page.proposal && caution && (
        <label>
          <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} /> I
          reviewed the caution items and want to move them to Trash.
        </label>
      )}
      <div className="cleanup-actions">
        <button ref={dismiss} onClick={close}>
          {page.proposal ? 'Cancel' : 'Close'}
        </button>
        {page.proposal && (
          <button className="primary" disabled={caution && !ack} onClick={() => confirm(ack)}>
            Move to Trash
          </button>
        )}
      </div>
    </dialog>
  );
}

export function CleanupHistory() {
  const [rows, setRows] = useState<string[]>();
  const [error, setError] = useState(false);
  const [revision, refresh] = useState(0);
  useEffect(() => {
    let live = true;
    void fileOperation('cleanupHistory')
      .then((v) => {
        if (live) {
          setRows(v.history ?? []);
          setError(false);
        }
      })
      .catch(() => {
        if (live) setError(true);
      });
    return () => {
      live = false;
    };
  }, [revision]);
  return (
    <section className="cleanup" aria-label="Cleanup journal">
      <div className="cleanup-actions">
        <p>Latest 100 journaled cleanup attempts. Check Trash or Recycle Bin to restore files.</p>
        <button onClick={() => refresh(revision + 1)}>Refresh history</button>
      </div>
      {error ? (
        <p role="alert">
          History is unavailable. Wait for active operations to finish and refresh.
        </p>
      ) : !rows ? (
        <p role="status" className="cleanup-loading">
          Loading history…
        </p>
      ) : rows.length ? (
        <ol>
          {rows.map((r, i) => (
            <li key={i}>
              <bdi>{r}</bdi>
            </li>
          ))}
        </ol>
      ) : (
        <p>No cleanup attempts recorded.</p>
      )}
    </section>
  );
}

export function CleanupDashboard({
  location,
  folders,
  exclusions,
  invalid,
}: {
  location: Location;
  folders: NativeEntry[];
  exclusions: string[];
  invalid: boolean;
}) {
  const [choice, pick] = useState(0);
  const options = [
    location,
    { label: 'Downloads', path: null },
    ...folders.map((f) => ({ label: f.name, path: f.path })),
  ];
  const selected = options[choice] ?? location;
  const [folder, setFolder] = useState('');
  const [page, setPage] = useState<CleanupPage>();
  const [filter, setFilter] = useState(first);
  const [indices, setIndices] = useState<number[]>([]);
  const [dialog, setDialog] = useState<CleanupPage>();
  const opener = useRef<HTMLButtonElement | null>(null);
  function closeReview() {
    setDialog(undefined);
    if (materialPlatform(navigator.platform) === 'mac') {
      const button = opener.current;
      requestAnimationFrame(() => button?.focus({ preventScroll: true }));
    }
  }
  const [busy, setBusy] = useState<Action['type']>();
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const job = useRef<AbortController | null>(null);
  const snapshot = useRef<string | undefined>(undefined);
  function release() {
    if (snapshot.current) void releaseDirectory(snapshot.current).catch(() => {});
    snapshot.current = undefined;
  }
  useEffect(
    () => () => {
      job.current?.abort();
      job.current = null;
      release();
    },
    [],
  );
  function reset() {
    setPage(undefined);
    setIndices([]);
    setDialog(undefined);
    setFolder('');
    setError('');
    setStatus('');
    release();
  }
  async function run(action: Action) {
    if (job.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    job.current = controller;
    if (action.type === 'scan') reset();
    setDialog(undefined);
    setError('');
    setBusy(action.type);
    setStatus(
      {
        scan: 'Opening folder…',
        list: 'Filtering…',
        preview: 'Preparing preview…',
        plan: 'Checking selected files…',
        trash: 'Verifying files and moving to Trash…',
      }[action.type],
    );
    try {
      if (action.type === 'scan') {
        const result = await browseDirectory(
          {
            location: selected.label,
            path: selected.path,
            offset: 0,
            query: '',
            sort: 'name',
            descending: false,
          },
          signal,
        );
        if (signal.aborted) {
          void releaseDirectory(result.snapshot).catch(() => {});
          signal.throwIfAborted();
        }
        snapshot.current = result.snapshot;
        setFolder(displayPath(result.path));
      }
      if (!snapshot.current) throw new Error();
      const next = await storageCleanup(snapshot.current, action, signal, setStatus);
      if (job.current !== controller) return;
      signal.throwIfAborted();
      setStatus('');
      if (action.type === 'trash') {
        reset();
        if (next.stopped)
          setError(
            'Stopped after ' +
              next.moved +
              ' confirmed moves. Check Cleanup History and Trash, then scan again.',
          );
        else setStatus('Moved ' + next.moved + ' to Trash. Scan again for updated estimates.');
      } else if (action.type === 'preview' || action.type === 'plan') {
        setDialog(next);
      } else {
        setFilter(
          action.type === 'list'
            ? { category: action.category, days: action.days, offset: action.offset }
            : first,
        );
        setPage(next);
      }
    } catch (e) {
      if (job.current === controller) {
        reset();
        setError(
          signal.aborted
            ? 'Cancelled.'
            : errorMessage(e) +
                (action.type === 'trash'
                  ? ' Check Cleanup History and Trash before retrying.'
                  : ''),
        );
      }
    } finally {
      if (job.current === controller) {
        job.current = null;
        setBusy(undefined);
      }
    }
  }
  const list = (change: Partial<typeof first>) =>
    page && void run({ type: 'list', scan: page.scan, ...filter, offset: 0, ...change });
  const category = page?.categories.find((c) => c.name === filter.category);
  const firstItem = page?.items[0];
  const sharedWarning =
    firstItem?.caution &&
    page &&
    page.items.length > 1 &&
    page.items.every((item) => item.caution && item.reason === firstItem.reason)
      ? firstItem.reason
      : undefined;
  const invalidRules = invalid || exclusions.some((s) => new TextEncoder().encode(s).length > 128);
  return (
    <section className="cleanup" aria-label="Storage recommendations">
      <div className="cleanup-actions cleanup-source">
        <label>
          <Icon name="folder" />
          <select
            aria-label="Folder to review"
            disabled={!!busy}
            value={choice}
            onChange={(e) => {
              reset();
              pick(Number(e.target.value));
            }}
          >
            {options.map((o, i) => (
              <option key={i} value={i}>
                {i === 0 ? 'Current · ' : i > 1 ? 'Queue · ' : ''}
                {o.path ? displayPath(o.path) : o.label}
              </option>
            ))}
          </select>
        </label>
        {!busy ? (
          <button
            className="primary"
            disabled={invalidRules}
            onClick={() => void run({ type: 'scan', exclusions })}
          >
            {page ? 'Rescan for cleanup' : 'Scan for cleanup'}
          </button>
        ) : (
          busy !== 'trash' && <button onClick={() => job.current?.abort()}>Cancel scan</button>
        )}
      </div>
      {invalidRules && (
        <p role="alert">Use up to 64 excluded names of 128 bytes each without path separators.</p>
      )}
      {status && (
        <p role="status" className={busy ? 'cleanup-loading' : undefined}>
          {status}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {!page && !busy && (
        <p>
          Scan a folder for duplicates and files to review. Protected locations are skipped. Nothing
          moves without your confirmation.
        </p>
      )}
      {page && (
        <>
          <div className="cleanup-overview">
            <span>
              {page.files.toLocaleString()} files · {formatBytes(page.logical)}
            </span>
            <span>
              Estimated savings <strong>{estimate(page.estimate)}</strong>
            </span>
            {page.skipped > 0 && (
              <span className="attention">
                {page.skipped} {page.skipped === 1 ? 'check' : 'checks'} skipped or failed
              </span>
            )}
          </div>
          <details className="cleanup-breakdown">
            <summary>Scan details</summary>
            <p>
              <bdi>{folder}</bdi> · Logical size {formatBytes(page.logical)} · Duplicate groups{' '}
              {page.groups}
            </p>
            <p>Estimate covers verified, lower-risk copies in this filter. {accounting}</p>
          </details>
          <fieldset disabled={!!busy}>
            <div className="cleanup-actions cleanup-filters">
              <label>
                Category
                <select
                  value={filter.category}
                  onChange={(e) => list({ category: e.target.value })}
                >
                  {page.categories.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name === all ? 'All files' : c.name} ({c.count})
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Last modified
                <select
                  value={filter.days}
                  onChange={(e) => list({ days: Number(e.target.value) })}
                >
                  <option value={0}>Any time</option>
                  {[30, 90, 180, 365, 730].map((d) => (
                    <option key={d} value={d}>
                      {d}+ days ago
                    </option>
                  ))}
                </select>
              </label>
              <span className="cleanup-count">
                {page.count.toLocaleString()} {page.count === 1 ? 'match' : 'matches'}
              </span>
            </div>
            {category?.advice && <p>{category.advice}</p>}
            <div className="cleanup-review-bar">
              {sharedWarning && (
                <p className="attention" role="note">
                  <Icon name="warning" /> All files on this page · {sharedWarning}
                </p>
              )}
              {indices.length > 0 && (
                <div className="cleanup-actions cleanup-selection">
                  <strong>{indices.length}/32 selected across filters</strong>
                  <button onClick={() => setIndices([])}>Clear selection</button>
                  <button
                    className="primary"
                    aria-haspopup="dialog"
                    onClick={(event) => {
                      opener.current = event.currentTarget;
                      void run({ type: 'plan', scan: page.scan, indices });
                    }}
                  >
                    Preview cleanup plan
                  </button>
                </div>
              )}
            </div>
            <div className="cleanup-list" data-uniform={!!sharedWarning}>
              {page.items.length > 0 && (
                <div className="cleanup-columns" aria-hidden="true">
                  <span />
                  <span>Name</span>
                  <span>Size</span>
                  <span>Modified</span>
                  {!sharedWarning && <span>Review</span>}
                  <span />
                </div>
              )}
              {page.items.map((item) => {
                const checked = indices.includes(item.index);
                return (
                  <div
                    key={item.index}
                    className="cleanup-row"
                    data-protected={!item.selectable || undefined}
                    data-previewing={
                      dialog && !dialog.proposal && dialog.items[0]?.index === item.index
                        ? true
                        : undefined
                    }
                  >
                    <input
                      type="checkbox"
                      aria-label={'Select ' + item.path}
                      aria-description={item.reason}
                      checked={checked}
                      disabled={!item.selectable || (!checked && indices.length >= 32)}
                      onChange={() =>
                        setIndices(
                          checked
                            ? indices.filter((i) => i !== item.index)
                            : [...indices, item.index],
                        )
                      }
                    />
                    <div className="cleanup-name">
                      <bdi title={[item.path, ...item.categories].join(' · ')}>
                        {!item.selectable && <Icon className="cleanup-glyph" name="lock" />}
                        {item.path}
                      </bdi>
                      {item.keeper && (
                        <small>
                          Keep <bdi>{item.keeper}</bdi>
                        </small>
                      )}
                    </div>
                    <span className="cleanup-size">{formatBytes(item.bytes)}</span>
                    <time>{new Date(item.modified * 1000).toLocaleDateString()}</time>
                    {!sharedWarning && (
                      <span className={item.caution ? 'attention' : 'reviewable'}>
                        {item.caution && <Icon name="warning" />}
                        {item.reason}
                      </span>
                    )}
                    {!item.categories.includes('Empty directories') && (
                      <button
                        className="cleanup-preview"
                        title={'Preview ' + item.path}
                        aria-label={'Preview ' + item.path}
                        aria-haspopup="dialog"
                        onClick={(event) => {
                          opener.current = event.currentTarget;
                          void run({ type: 'preview', scan: page.scan, index: item.index });
                        }}
                      >
                        <Icon name="quickPreview" />
                      </button>
                    )}
                  </div>
                );
              })}
              {!page.items.length && <p>No items match these filters.</p>}
            </div>
            {page.count > 32 && (
              <div className="cleanup-actions">
                <button
                  disabled={!filter.offset}
                  onClick={() => list({ offset: filter.offset - 32 })}
                >
                  Previous page
                </button>
                {filter.offset + 1}–{filter.offset + page.items.length} of {page.count}
                <button
                  disabled={filter.offset + page.items.length >= page.count}
                  onClick={() => list({ offset: filter.offset + 32 })}
                >
                  Next page
                </button>
              </div>
            )}
          </fieldset>
        </>
      )}
      {dialog && (
        <ReviewDialog
          page={dialog}
          folder={folder}
          close={closeReview}
          confirm={(caution) => {
            if (dialog.proposal)
              void run({
                type: 'trash',
                scan: dialog.scan,
                proposal: dialog.proposal,
                confirmation: 'TRASH',
                caution,
              });
          }}
        />
      )}
    </section>
  );
}
