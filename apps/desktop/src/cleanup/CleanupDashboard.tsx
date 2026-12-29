import { RecoveryResults } from './RecoveryResults';
import { folderTitle, gameInstaller, gamingFolders } from './folder-review';
import { mediaFolders } from './media';
import {
  ResultFilters,
  CategoryTable,
  FileInspector,
  GeneralCleanup,
  FolderReview,
} from './CleanupResults';
import { developerFolders } from './developer';
import { Icon } from '@explorer/ui';
import { useEffect, useRef, useState } from 'react';
import { errorMessage, type CleanupPage, type CleanupRequest } from '@explorer/contracts';
import type { Location } from '../features/explorer-model';
import { displayPath, formatBytes } from '../features/file-format';
import type { NativeEntry } from '../workspaces/NativeDirectory';
import { browseDirectory, fileOperation, releaseDirectory, storageCleanup } from '../gateway';
import './cleanup.css';
import './mac-cleanup.css';

type Action = Exclude<CleanupRequest['action'], { type: 'pause' }>;
type Mode = NonNullable<Extract<Action, { type: 'scan' }>['mode']>['type'];
const guidance = {
  recovery:
    'Checks contents for exact copies and tests eligibility for Trash. Protected files and files in use are excluded.',
  quick:
    'Inventory only. Checks names, sizes and dates without reading file contents. Selection is disabled.',
  deep: 'Checks file contents for exact duplicates and shows all categories.',
  custom: 'Checks contents only for files at or above the minimum size. Excludes empty folders.',
  safe: 'Only verified copies with a retained keeper and no caution flags can be selected.',
};
type Item = CleanupPage['items'][number];
const all = 'User-selected folders';
const defaultView: NonNullable<Extract<Action, { type: 'list' }>['view']> = {
  sort: 'largest',
  risk: 'all',
  minimumMib: 0,
  pathContains: '',
};
const first = { category: all, days: 0, offset: 0, view: defaultView };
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
  const [canRestore, setCanRestore] = useState(false);
  const [restore, setRestore] = useState<{ plan: string; destination: string }>();
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState('');
  async function recover() {
    if (working) return;
    setWorking(true);
    setNotice('');
    try {
      if (restore) {
        await fileOperation('execute', { plan: restore.plan });
        setNotice('File restored to its original folder.');
        setRestore(undefined);
        setCanRestore(false);
        refresh((n) => n + 1);
      } else {
        const proposal = await fileOperation('cleanupRestore');
        const item = proposal.items?.[0];
        if (
          !proposal.plan ||
          proposal.operation !== 'Restore' ||
          proposal.items?.length !== 1 ||
          !item?.to ||
          item.conflict
        )
          throw new Error();
        setRestore({ plan: proposal.plan, destination: item.to });
      }
    } catch {
      setCanRestore(false);
      setRestore(undefined);
      setNotice(
        'Restore could not be confirmed. Check the original folder and Trash or Recycle Bin, then refresh.',
      );
    } finally {
      setWorking(false);
    }
  }
  useEffect(() => {
    let live = true;
    void fileOperation('cleanupHistory')
      .then((v) => {
        if (live) {
          setRows(v.history ?? []);
          setCanRestore(!!v.undo);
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
        <p>
          Latest 100 cleanup and recovery entries. You can also restore files in Trash or Recycle
          Bin.
        </p>
        <button
          disabled={working || !!restore}
          onClick={() => {
            setCanRestore(false);
            setNotice('');
            refresh(revision + 1);
          }}
        >
          Refresh history
        </button>
        {!error && canRestore && !restore && (
          <button disabled={working} onClick={() => void recover()}>
            Review latest restore
          </button>
        )}
      </div>
      {restore && (
        <section aria-label="Restore review">
          <strong>Restore from Trash</strong>
          <p>
            Original destination · <bdi>{restore.destination}</bdi>
          </p>
          <p>Restore stops if this location is occupied or the file has changed.</p>
          <div className="cleanup-actions">
            <button disabled={working} onClick={() => setRestore(undefined)}>
              Cancel
            </button>
            <button className="primary" disabled={working} onClick={() => void recover()}>
              Restore file
            </button>
          </div>
        </section>
      )}
      {notice && <p role="status">{notice}</p>}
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
  planner = false,
  location,
  folders,
  exclusions,
  invalid,
}: {
  planner?: boolean;
  location: Location;
  folders: NativeEntry[];
  exclusions: string[];
  invalid: boolean;
}) {
  const [mode, setMode] = useState<Mode>(planner ? 'recovery' : 'deep');
  const [minimum, setMinimum] = useState('100');
  const size = Number(minimum);
  const invalidSize = mode === 'custom' && (!Number.isInteger(size) || size < 1 || size > 1048576);
  const [elapsed, setElapsed] = useState(0);
  const [control, setControl] = useState<
    'opening' | 'running' | 'changing' | 'paused' | 'cancelling'
  >('opening');
  const pause = useRef<((paused: boolean) => Promise<void>) | undefined>(undefined);
  const [choice, pick] = useState(0);
  const options = [
    location,
    { label: 'Downloads', path: null },
    ...folders.map((f) => ({ label: f.name, path: f.path })),
  ];
  const selected = options[choice] ?? location;
  const [folder, setFolder] = useState('');
  const [page, setPage] = useState<CleanupPage>();
  const [execution, setExecution] = useState<CleanupPage['execution']>();
  const [filter, setFilter] = useState(first);
  const [indices, setIndices] = useState<number[]>([]);
  const [inspect, setInspect] = useState<Item>();
  const [dialog, setDialog] = useState<CleanupPage>();
  const opener = useRef<HTMLButtonElement | null>(null);
  function closeReview() {
    setDialog(undefined);
    const button = opener.current;
    requestAnimationFrame(() => button?.focus({ preventScroll: true }));
  }
  const [busy, setBusy] = useState<Action['type']>();
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const job = useRef<AbortController | null>(null);
  const snapshot = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (busy !== 'scan') return;
    const start = performance.now();
    const timer = window.setInterval(
      () => setElapsed(Math.floor((performance.now() - start) / 1000)),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [busy]);
  async function togglePause() {
    const active = job.current;
    if (!active || !pause.current) return;
    const paused = control !== 'paused';
    setControl('changing');
    setError('');
    try {
      await pause.current(paused);
      if (job.current === active && !active.signal.aborted)
        setControl(paused ? 'paused' : 'running');
    } catch {
      if (job.current === active && !active.signal.aborted) {
        setControl(paused ? 'running' : 'paused');
        setError('Could not change scan state. Retry or cancel the scan.');
      }
    }
  }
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
    setInspect(undefined);
    setPage(undefined);
    setExecution(undefined);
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
    if (action.type === 'scan') {
      reset();
      pause.current = undefined;
      setControl('opening');
      setElapsed(0);
    }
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
      const next = await storageCleanup(snapshot.current, action, signal, setStatus, (fn) => {
        if (!pause.current && job.current === controller && !signal.aborted) {
          pause.current = fn;
          setControl('running');
        }
      });
      if (job.current !== controller) return;
      signal.throwIfAborted();
      setStatus('');
      if (action.type === 'trash') {
        reset();
        setExecution(next.execution);
        if (next.stopped)
          setError(
            'Cleanup stopped. Confirmed moves to Trash · ' +
              next.moved +
              ' of ' +
              indices.length +
              '. Check Cleanup History and Trash before retrying.',
          );
        else setStatus('Moved ' + next.moved + ' to Trash. Scan again for updated estimates.');
      } else if (action.type === 'preview' || action.type === 'plan') {
        setDialog(next);
      } else {
        setFilter(
          action.type === 'list'
            ? {
                category: action.category,
                days: action.days,
                offset: action.offset,
                view: action.view ?? defaultView,
              }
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
  const hasProtectedFolders = page?.categories.some(
    (c) => c.count > 0 && (mediaFolders.has(c.name) || gamingFolders.has(c.name)),
  );
  const hasDeveloperFolders = page?.categories.some(
    (c) => c.count > 0 && developerFolders.has(c.name),
  );
  const category = page?.categories.find((c) => c.name === filter.category);
  const firstItem = page?.items[0];
  const sharedWarning =
    firstItem?.caution &&
    page &&
    page.items.length > 1 &&
    page.items.every((item) => item.caution && item.reason === firstItem.reason)
      ? firstItem.reason
      : undefined;
  const activity = page?.activity;
  const deferred =
    activity?.deferred ||
    (!activity?.processes || activity.diskBytesPerSecond == null
      ? 'Process or disk activity is unknown. Check again before cleanup.'
      : undefined);
  const reviewActions = page && (
    <>
      {' '}
      {page.count > 32 && (
        <div className="cleanup-actions">
          <button disabled={!filter.offset} onClick={() => list({ offset: filter.offset - 32 })}>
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
      <footer className="cleanup-footer">
        {' '}
        {indices.length > 0 && (
          <div className="cleanup-actions cleanup-selection">
            <strong>{indices.length}/32 selected across filters</strong>
            <button onClick={() => setIndices([])}>Clear selection</button>
            <button
              className="primary"
              disabled={!!deferred}
              title={deferred}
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
      </footer>
    </>
  );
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
        {!planner && (
          <label className="scan-mode">
            <Icon name="search" />
            <select
              aria-label="Scan mode"
              disabled={!!busy}
              value={mode}
              onChange={(e) => {
                reset();
                setMode(e.target.value as Mode);
              }}
            >
              <option value="quick">Quick</option>
              <option value="deep">Deep</option>
              <option value="custom">Custom</option>
              <option value="safe">Safe</option>
            </select>
          </label>
        )}
        {mode === 'custom' && (
          <label className="scan-limit">
            Minimum{' '}
            <input
              type="number"
              aria-label="Minimum size in MiB"
              min={1}
              max={1048576}
              value={minimum}
              disabled={!!busy}
              onChange={(e) => {
                reset();
                setMinimum(e.target.value);
              }}
            />{' '}
            MiB
          </label>
        )}
        {!busy ? (
          <button
            className="primary"
            disabled={invalidRules || invalidSize}
            onClick={() =>
              void run({
                type: 'scan',
                exclusions,
                mode: mode === 'custom' ? { type: mode, minimumMiB: size } : { type: mode },
              })
            }
          >
            {planner
              ? page
                ? 'Refresh ranking'
                : 'Scan and rank'
              : page
                ? 'Rescan for cleanup'
                : 'Scan for cleanup'}
          </button>
        ) : (
          busy !== 'trash' && (
            <>
              {busy === 'scan' && (
                <button
                  disabled={control !== 'running' && control !== 'paused'}
                  onClick={() => void togglePause()}
                >
                  {control === 'paused' ? 'Resume scan' : 'Pause scan'}
                </button>
              )}
              <button
                disabled={busy === 'scan' && control === 'cancelling'}
                onClick={() => {
                  setControl('cancelling');
                  job.current?.abort();
                }}
              >
                Cancel scan
              </button>
            </>
          )
        )}
      </div>
      {(!page || deferred || mode === 'quick') && <small>{guidance[mode]}</small>}
      {invalidSize && <p role="alert">Enter a whole number from 1 to 1,048,576 MiB.</p>}
      {invalidRules && (
        <p role="alert">Use up to 64 excluded names of 128 bytes each without path separators.</p>
      )}
      {status && (
        <p role="status" className={busy ? 'cleanup-loading' : undefined}>
          {busy === 'scan' && (
            <>
              {control === 'paused' ? (
                'Paused · '
              ) : control === 'cancelling' ? (
                'Cancelling · '
              ) : (
                <progress aria-label="Scanning folder" />
              )}
              {elapsed}s ·{' '}
            </>
          )}
          {status}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {execution && (
        <section aria-label="Cleanup results">
          {execution.journalIncomplete && (
            <p role="alert">
              The journal is incomplete. Verify these files in Trash or Recycle Bin and their
              original folders.
            </p>
          )}
          <ul>
            {execution.results.map((row) => (
              <li key={row.path}>
                <bdi>{row.path}</bdi> ·{' '}
                {
                  {
                    moved: 'Moved to Trash',
                    blocked: 'Stopped before moving',
                    uncertain: 'Outcome unknown. Check both locations',
                    notStarted: 'Not started',
                  }[row.outcome]
                }
              </li>
            ))}
          </ul>
          <p>
            Space may stay in use until Trash is emptied. See Cleanup History for recovery options.
          </p>
        </section>
      )}
      {!execution && !page && !busy && (
        <p>Protected locations are skipped. Nothing moves without your confirmation.</p>
      )}
      {page && mode !== 'quick' && (
        <section
          className="cleanup-activity"
          aria-label="Cleanup activity"
          data-deferred={!!deferred}
        >
          <Icon name="activity" />
          <div role="status">
            <strong>{deferred ? 'Cleanup deferred' : 'Activity checked'}</strong>
            {activity?.processes != null && (
              <span> · {activity.processes.toLocaleString()} processes</span>
            )}
            {activity?.diskBytesPerSecond != null && (
              <span> · {formatBytes(activity.diskBytesPerSecond)}/s disk traffic</span>
            )}
            {activity?.build && <span> · Build</span>}
            {activity?.render && <span> · Rendering</span>}
            {activity?.editor && <span> · Editing</span>}
            {deferred ? <small>{deferred}</small> : <span> · Checked again before Trash</span>}
          </div>
          <button disabled={!!busy} onClick={() => list({ offset: filter.offset })}>
            Recheck activity
          </button>
        </section>
      )}
      {page && planner && (
        <fieldset disabled={!!busy}>
          <RecoveryResults
            page={page}
            offset={filter.offset}
            indices={indices}
            verified={filter.view.risk === 'verified'}
            changeRisk={(verified) =>
              list({ view: { ...defaultView, risk: verified ? 'verified' : 'all' } })
            }
            toggle={(i) =>
              setIndices((old) =>
                old.includes(i) ? old.filter((index) => index !== i) : [...old, i],
              )
            }
            inspect={(item, button) => {
              opener.current = button;
              setInspect(item);
            }}
            preview={(item, button) => {
              opener.current = button;
              void run({ type: 'preview', scan: page.scan, index: item.index });
            }}
          />
          {reviewActions}
        </fieldset>
      )}
      {page && !planner && (
        <>
          <div className="cleanup-overview">
            <span>
              {page.files === 0 && (hasDeveloperFolders || hasProtectedFolders) ? (
                hasProtectedFolders ? (
                  'Protected folder sizes unmeasured'
                ) : (
                  'Developer folder sizes unmeasured'
                )
              ) : (
                <>
                  {page.files.toLocaleString()} {page.files === 1 ? 'file' : 'files'} ·{' '}
                  {formatBytes(page.logical)}
                  {hasProtectedFolders
                    ? ' · Excludes protected folders'
                    : hasDeveloperFolders && ' · Excludes developer folders'}
                </>
              )}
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
          <fieldset disabled={!!busy}>
            <div className="cleanup-disclosures">
              <CategoryTable
                page={page}
                category={filter.category}
                open={(category) => list({ category })}
              />
              <GeneralCleanup page={page} open={(category) => list({ category })} />
              <FolderReview kind="gaming" page={page} open={(category) => list({ category })} />
              <FolderReview kind="media" page={page} open={(category) => list({ category })} />
              <FolderReview kind="developer" page={page} open={(category) => list({ category })} />
              <details className="cleanup-breakdown">
                <summary>Scan details</summary>
                <p>
                  <bdi>{folder}</bdi> · Logical size {formatBytes(page.logical)} · Duplicate groups{' '}
                  {page.groups}
                </p>
                <p>Estimate covers verified, lower-risk copies in this filter. {accounting}</p>
              </details>
            </div>
            <div className="cleanup-actions cleanup-filters">
              <label>
                Category
                <select
                  value={filter.category}
                  onChange={(e) => list({ category: e.target.value })}
                >
                  {page.categories.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name === all ? 'All items' : c.name} ({c.count})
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
              <ResultFilters
                view={filter.view}
                change={(change) => list({ view: { ...filter.view, ...change } })}
              />
              <span className="cleanup-count">
                {page.count.toLocaleString()} {page.count === 1 ? 'match' : 'matches'}
              </span>
            </div>
            {category?.advice && <p>{category.advice}</p>}
            <div className="cleanup-review-bar">
              {sharedWarning && (
                <p className="attention" role="note">
                  <Icon name="warning" /> All items on this page · {sharedWarning}
                </p>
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
                      <button
                        className="inspect-name"
                        aria-haspopup="dialog"
                        aria-label={'Inspect ' + item.path}
                        onClick={(e) => {
                          opener.current = e.currentTarget;
                          setInspect(item);
                        }}
                      >
                        <bdi title={[item.path, ...item.categories].join(' · ')}>
                          {!item.selectable && <Icon className="cleanup-glyph" name="lock" />}
                          {item.path}
                        </bdi>
                      </button>
                      {item.keeper && (
                        <small>
                          Keep <bdi>{item.keeper}</bdi>
                        </small>
                      )}
                    </div>
                    <span className="cleanup-size">
                      {folderTitle(item.categories) ? 'Unmeasured' : formatBytes(item.bytes)}
                    </span>
                    <time>{new Date(item.modified * 1000).toLocaleDateString()}</time>
                    {!sharedWarning && (
                      <span className={item.caution ? 'attention' : 'reviewable'}>
                        {item.caution && <Icon name="warning" />}
                        {item.reason}
                      </span>
                    )}
                    {!item.categories.includes('Empty directories') &&
                      !folderTitle(item.categories) &&
                      !item.categories.includes(gameInstaller) && (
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
            {reviewActions}
          </fieldset>
        </>
      )}
      {inspect && page && (
        <FileInspector
          item={inspect}
          page={page}
          folder={folder}
          close={() => {
            setInspect(undefined);
            requestAnimationFrame(() => opener.current?.focus());
          }}
        />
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
