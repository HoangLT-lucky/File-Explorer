import { useEffect, useRef, useState } from 'react';
import { Icon } from '@explorer/ui';
import {
  errorMessage,
  type BrowsePage,
  type DuplicatePage,
  type DuplicateRequest,
} from '@explorer/contracts';
import { browseDirectory, duplicateFiles, releaseDirectory } from '../gateway';
import { displayPath, formatBytes } from '../features/file-format';
import type { Location } from '../features/explorer-model';
import { useStoredState } from '../hooks/useStoredState';
import './duplicates.css';

type Action = DuplicateRequest['action'];
type Item = DuplicatePage['pair'][number];
const kinds = [
  [
    'exact',
    'Exact duplicates',
    'Verified byte for byte. Only the copy on the right can be moved to Trash.',
  ],
  ['similar', 'Similar photos', 'Visual matches can show different scenes. Review only.'],
  ['name', 'Same filename', 'These files have different contents. Review only.'],
  [
    'links',
    'Hard links',
    'These names refer to the same file. Removing a link may free no space. Review only.',
  ],
] as const;
const defaults = {
  exclusions: '',
  photos: true,
  threshold: 6,
  folder: '',
  format: '',
  resolution: true,
  oldest: false,
};
type Options = typeof defaults;
function validOptions(value: unknown): value is Options {
  const v = value as Options | undefined;
  return (
    !!v &&
    typeof v.exclusions === 'string' &&
    v.exclusions.length <= 4096 &&
    typeof v.photos === 'boolean' &&
    Number.isInteger(v.threshold) &&
    v.threshold >= 0 &&
    v.threshold <= 16 &&
    typeof v.folder === 'string' &&
    v.folder.length <= 4096 &&
    typeof v.format === 'string' &&
    v.format.length <= 32 &&
    typeof v.oldest === 'boolean' &&
    typeof v.resolution === 'boolean'
  );
}
function validHistory(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= 20 &&
    value.every((row) => typeof row === 'string' && row.length <= 5000)
  );
}
function OptionsForm({
  options,
  update,
  disabled,
}: {
  options: Options;
  update: (v: Options) => void;
  disabled: boolean;
}) {
  const edit = (next: Partial<Options>) => update({ ...options, ...next });
  return (
    <details>
      <summary>Scan options and keeper preferences</summary>
      <fieldset disabled={disabled}>
        <label>
          Exclude names
          <input
            value={options.exclusions}
            maxLength={4096}
            placeholder="Backups, Cache"
            onChange={(e) => edit({ exclusions: e.target.value })}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={options.photos}
            onChange={(e) => edit({ photos: e.target.checked })}
          />
          Compare photos
        </label>
        <label>
          Maximum hash distance{' '}
          <input
            type="range"
            min={0}
            max={16}
            value={options.threshold}
            disabled={!options.photos}
            onChange={(e) => edit({ threshold: e.target.valueAsNumber })}
          />
          {options.threshold} / 64
        </label>
        <p>
          Exclude file or folder names at any depth, separated by commas. A lower distance gives
          stricter photo matches.
        </p>
        <label>
          Preferred folder
          <input
            value={options.folder}
            maxLength={4096}
            placeholder="Photos/Originals"
            onChange={(e) => edit({ folder: e.target.value })}
          />
        </label>
        <label>
          Preferred format
          <input
            value={options.format}
            maxLength={32}
            placeholder="NEF"
            onChange={(e) => edit({ format: e.target.value })}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={options.resolution}
            disabled={!options.photos}
            onChange={(e) => edit({ resolution: e.target.checked })}
          />
          Higher resolution
        </label>
        <label>
          Modified
          <select
            value={options.oldest ? 'old' : 'new'}
            onChange={(e) => edit({ oldest: e.target.value === 'old' })}
          >
            <option value="new">Newest first</option>
            <option value="old">Oldest first</option>
          </select>
        </label>
        <p>
          On the next scan, prefer protected or linked files first, then the relative folder,
          extension, image resolution and modification date, in that order.
        </p>
      </fieldset>
    </details>
  );
}
function Candidate({
  item,
  preview,
  heading,
  suggest,
}: {
  item: Item;
  preview: boolean;
  heading: string;
  suggest: boolean;
}) {
  return (
    <article
      className={
        suggest && item.index === 0 ? 'duplicate-candidate duplicate-keeper' : 'duplicate-candidate'
      }
    >
      <span className="duplicate-candidate-role">
        {heading} · File {item.index + 1}
        {suggest && item.index === 0 ? ' · Suggested keeper' : ''}
      </span>
      <h3>
        <bdi>{item.path}</bdi>
      </h3>
      <p>
        {formatBytes(item.bytes)} · {new Date(item.modified * 1000).toLocaleString()}
        {item.dimensions && ' · ' + item.dimensions}
        {item.links && item.links > 1 ? ' · ' + item.links + ' links' : ''}
      </p>
      {!preview && (
        <div className="duplicate-preview-placeholder">
          <Icon name="document" />
          <span>Preview hidden</span>
        </div>
      )}
      {preview &&
        (item.picture ? (
          <img src={item.picture} alt={'Preview of ' + item.path} />
        ) : (
          <pre>{item.excerpt ?? 'Preview unavailable'}</pre>
        ))}
    </article>
  );
}
function Comparison({
  page,
  preview,
  dispatch,
}: {
  page: DuplicatePage;
  preview: boolean;
  dispatch: (a: Action) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [a, b] = page.pair;
  const tabs = kinds.map(([key, label, description], index) => {
    const start = kinds.slice(0, index).reduce((total, [previous]) => total + page[previous], 0);
    return {
      key,
      label,
      description,
      start,
      count: page[key],
      active: page.group >= start && page.group < start + page[key],
    };
  });
  const tab = tabs.find((t) => t.active);
  const compare = (group: number, left = 0, right = 1, show = preview) =>
    dispatch({ type: 'compare', scan: page.scan, group, left, right, preview: show });
  if (!a || !b || !tab)
    return (
      <div className="empty-state">
        <Icon name="document" />
        <h2>No duplicate groups found</h2>
        <p>No matches were found within the scanned files.</p>
      </div>
    );
  const suggest = tab.key === 'exact' || tab.key === 'similar';
  const removable = tab.key === 'exact' && !!page.proposal;
  const step = (delta: number) => {
    let next = (b.index + delta + page.members) % page.members;
    if (next === a.index) next = (next + delta + page.members) % page.members;
    compare(page.group, a.index, next);
  };
  return (
    <>
      <nav aria-label="Match categories">
        {tabs.map((t) => (
          <button
            key={t.key}
            disabled={!t.count}
            aria-pressed={t.active}
            onClick={() => compare(t.start)}
          >
            <span>{t.label}</span>
            <strong>{t.count}</strong>
          </button>
        ))}
      </nav>
      <div className="duplicate-controls">
        <h2>
          Group {page.group - tab.start + 1} of {tab.count} · {page.members} files
        </h2>
        <button disabled={page.group === tab.start} onClick={() => compare(page.group - 1)}>
          Previous group
        </button>
        <button
          disabled={page.group + 1 === tab.start + tab.count}
          onClick={() => compare(page.group + 1)}
        >
          Next group
        </button>
      </div>
      <p>
        {tab.description} {page.distance != null && 'Hash distance ' + page.distance + ' of 64.'}
      </p>
      <div className="duplicate-pair">
        <Candidate
          suggest={suggest}
          item={a}
          heading={tab.key === 'exact' ? 'Keep' : 'Left'}
          preview={preview}
        />
        <Candidate
          suggest={suggest}
          item={b}
          heading={tab.key === 'exact' ? 'Compare copy' : 'Right'}
          preview={preview}
        />
      </div>
      <div className="duplicate-controls">
        {page.members > 2 && (
          <>
            <button onClick={() => step(-1)}>Previous file</button>
            <button onClick={() => step(1)}>Next file</button>
          </>
        )}
        <button onClick={() => compare(page.group, b.index, a.index)}>Swap sides</button>
        <button onClick={() => compare(page.group, a.index, b.index, !preview)}>
          {preview ? 'Hide previews' : 'Show previews'}
        </button>
        {removable && (
          <button className="duplicate-review" onClick={() => dialog.current?.showModal()}>
            Review for Trash
          </button>
        )}
      </div>
      {tab.key === 'exact' && !removable && (
        <p>The right file is protected, linked or lacks a reliable link count.</p>
      )}
      {removable && (
        <dialog aria-labelledby="trash-copy-title" ref={dialog}>
          <h2 id="trash-copy-title">Move this copy to Trash?</h2>
          <p>
            Keep <bdi>{a.path}</bdi>
          </p>
          <strong>
            Move <bdi>{b.path}</bdi> to Trash
          </strong>
          <p>
            Both files will be checked again. Only their main file contents were compared. Other
            metadata may differ.
          </p>
          <div className="duplicate-controls">
            <button onClick={() => dialog.current?.close()}>Cancel</button>
            <button
              onClick={() => {
                dialog.current?.close();
                dispatch({
                  type: 'trash',
                  scan: page.scan,
                  proposal: page.proposal!,
                  confirmation: 'TRASH',
                });
              }}
            >
              Move to Trash
            </button>
          </div>
        </dialog>
      )}
    </>
  );
}
export function DuplicateWorkspace({
  location,
  embedded = false,
}: {
  location: Location;
  embedded?: boolean;
}) {
  const [scope, setScope] = useState<BrowsePage>();
  const [options, update] = useStoredState('duplicates.options', defaults, validOptions);
  const [history, setHistory] = useStoredState('duplicates.history', [], validHistory);
  const [page, setPage] = useState<DuplicatePage>();
  const [busy, setBusy] = useState<Action['type']>();
  const [preview, setPreview] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const job = useRef<AbortController | null>(null);
  const { label, path } = location;
  useEffect(() => {
    const abort = new AbortController();
    let snapshot: string | undefined;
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
        if (!abort.signal.aborted) setError('Open an accessible folder in Explorer and try again.');
      });
    return () => {
      abort.abort();
      job.current?.abort();
      job.current = null;
      if (snapshot) void releaseDirectory(snapshot).catch(() => {});
    };
  }, [label, path]);
  const folder = scope ? displayPath(scope.path) : label;
  async function run(action: Action) {
    if (!scope || job.current) return;
    const controller = new AbortController();
    job.current = controller;
    setBusy(action.type);
    setError('');
    setPage(undefined);
    setStatus(
      action.type === 'scan'
        ? 'Reading folder…'
        : action.type === 'trash'
          ? 'Verifying both files…'
          : 'Comparing files…',
    );
    try {
      const result = await duplicateFiles(scope.snapshot, action, controller.signal, setStatus);
      if (job.current !== controller) return;
      if (controller.signal.aborted) {
        setStatus('Cancelled');
        return;
      }
      if (result.trashed) {
        setStatus('Copy moved to Trash. Scan again to refresh the groups.');
        return;
      }
      setPage(result);
      setPreview(action.type === 'compare' && action.preview);
      setStatus(
        result.visited +
          ' files · ' +
          result.sampled +
          ' sampled · ' +
          result.hashed +
          ' fully hashed · ' +
          result.skipped +
          ' exclusions or failed checks',
      );
      if (action.type === 'scan') {
        const row =
          new Date().toLocaleString() +
          ' · ' +
          folder +
          ' · ' +
          result.visited +
          ' files · ' +
          kinds.map(([key, name]) => result[key] + ' ' + name.toLowerCase()).join(' · ') +
          ' · ' +
          result.skipped +
          ' skipped';
        setHistory((old) => [row, ...old].slice(0, 20));
      }
    } catch (e) {
      if (job.current === controller) {
        setStatus('');
        setError(controller.signal.aborted ? 'Cancelled' : errorMessage(e));
      }
    } finally {
      if (job.current === controller) {
        setBusy(undefined);
        job.current = null;
      }
    }
  }
  return (
    <section
      className={`duplicates ${embedded ? 'storage-detail-panel' : ''}`}
      aria-label="Duplicate detection"
    >
      <div className="duplicate-controls">
        {embedded ? <h2>Scan the current folder</h2> : <h1>Duplicates</h1>}
        {busy ? (
          busy !== 'trash' && <button onClick={() => job.current?.abort()}>Cancel</button>
        ) : (
          <button
            className="scan-folder"
            disabled={!scope}
            onClick={() => void run({ type: 'scan', ...optionsForScan(options) })}
          >
            Scan folder
          </button>
        )}
      </div>
      <p>
        <bdi>{folder}</bdi> · Includes subfolders
      </p>
      <OptionsForm options={options} update={update} disabled={!!busy} />
      <details>
        <summary>Scan history ({history.length})</summary>
        <ol>
          {history.map((row, i) => (
            <li key={i}>{row}</li>
          ))}
        </ol>
        <button disabled={!history.length} onClick={() => setHistory([])}>
          Clear history
        </button>
      </details>
      {status && (
        <p className="duplicate-status" role="status">
          {status}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {page ? (
        <Comparison page={page} preview={preview} dispatch={(a) => void run(a)} />
      ) : (
        !error &&
        !busy &&
        !status && (
          <div className="empty-state">
            <Icon name="document" />
            <h2>Find duplicate files</h2>
            <p>
              Scan for identical copies, similar photos, matching filenames and hard links. Nothing
              is removed automatically.
            </p>
          </div>
        )
      )}
    </section>
  );
}
function optionsForScan({ photos, threshold, exclusions, ...rules }: Options) {
  return {
    ...rules,
    threshold: photos ? threshold : null,
    exclusions: exclusions
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  };
}
