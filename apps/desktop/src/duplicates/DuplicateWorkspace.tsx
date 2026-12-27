import { useEffect, useRef, useState } from 'react';
import { Icon, type IconName } from '@explorer/ui';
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
import { materialPlatform } from '../shell/material';
import './duplicates.css';
import './mac-duplicates.css';

type Action = DuplicateRequest['action'];
type Item = DuplicatePage['pair'][number];
const kinds = [
  [
    'exact',
    'Exact duplicates',
    'Verified byte for byte. Only the file marked “Compare copy” can be moved to Trash.',
  ],
  ['similar', 'Similar photos', 'Visual matches can show different scenes. Review only.'],
  ['name', 'Same filename', 'These files have different contents. Review only.'],
  [
    'links',
    'Hard links',
    'These names refer to the same file. Removing a link may free no space. Review only.',
  ],
] as const;
const kindIcons: Record<(typeof kinds)[number][0], IconName> = {
  exact: 'duplicate',
  similar: 'image',
  name: 'document',
  links: 'linked',
};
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
      <summary>
        <Icon name="sliders" /> Scan options and keeper preferences
      </summary>
      <fieldset disabled={disabled} className="duplicate-options">
        <h3>Scan settings</h3>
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
        <h3>Suggested keeper</h3>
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
  const name = item.path.split('/').pop() ?? item.path;
  return (
    <article
      className={
        heading === 'Keep' ? 'duplicate-candidate duplicate-keeper' : 'duplicate-candidate'
      }
    >
      <span className="duplicate-candidate-role">
        <Icon name={heading === 'Keep' ? 'check' : 'document'} /> {heading} · File {item.index + 1}
        {suggest && item.index === 0 ? ' · Suggested keeper' : ''}
      </span>
      <h3>
        <bdi>{name}</bdi>
      </h3>
      <p className="duplicate-path" data-redundant={name === item.path} title={item.path}>
        <bdi>{item.path}</bdi>
      </p>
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
function NumberJump({
  label,
  current,
  maximum,
  excluded,
  go,
}: {
  label: string;
  current: number;
  maximum: number;
  excluded?: number;
  go: (n: number) => void;
}) {
  const [value, setValue] = useState(String(current));
  const n = Number(value);
  const valid = Number.isInteger(n) && n >= 1 && n <= maximum && n !== excluded && n !== current;
  return (
    <form
      className="duplicate-jump"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) go(n);
      }}
    >
      <label>
        {label}
        <input
          type="number"
          min={1}
          max={maximum}
          step={1}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      <button type="submit" disabled={!valid} aria-label={label + ' now'}>
        <Icon name="go" />
      </button>
    </form>
  );
}
function Comparison({
  page,
  preview,
  comparing,
  dispatch,
}: {
  page: DuplicatePage;
  preview: boolean;
  comparing: boolean;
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
  const categories = (
    <nav aria-label="Match categories">
      {tabs.map((t) => (
        <button
          key={t.key}
          disabled={!t.count}
          aria-pressed={t.active}
          onClick={() => compare(t.start)}
        >
          <span className="duplicate-category-label">
            <Icon name={kindIcons[t.key]} />
            {t.label}
          </span>
          <strong>{t.count}</strong>
          <span className="duplicate-category-note">
            {t.key === 'exact' ? 'Verified content' : 'Review only'}
          </span>
        </button>
      ))}
    </nav>
  );
  if (!a || !b || !tab)
    return (
      <>
        {categories}
        <div className="empty-state">
          <Icon name="document" />
          <h2>No duplicate groups found</h2>
          <p>No matches were found within the scanned files.</p>
        </div>
      </>
    );
  const removable = tab.key === 'exact' && !!page.proposal && !page.blockedReason;
  const suggest = removable || tab.key === 'similar';
  const step = (delta: number) => {
    let next = (b.index + delta + page.members) % page.members;
    if (next === a.index) next = (next + delta + page.members) % page.members;
    compare(page.group, a.index, next);
  };
  return (
    <>
      {categories}
      <section className="duplicate-group" aria-label="Current match group">
        <div className="duplicate-controls">
          <div className="duplicate-group-title">
            <h2>{tab.label}</h2>
            <span>
              Group {page.group - tab.start + 1} of {tab.count} · {page.members} files
            </span>
          </div>
          <button disabled={page.group === tab.start} onClick={() => compare(page.group - 1)}>
            <Icon name="back" /> Previous group
          </button>
          <button
            disabled={page.group + 1 === tab.start + tab.count}
            onClick={() => compare(page.group + 1)}
          >
            Next group <Icon name="forward" />
          </button>
          {tab.count > 2 && (
            <NumberJump
              key={page.group}
              label="Go to group"
              current={page.group - tab.start + 1}
              maximum={tab.count}
              go={(n) => compare(tab.start + n - 1)}
            />
          )}
        </div>
        <p className="duplicate-evidence">
          <Icon name={tab.key === 'exact' ? 'check' : 'info'} />{' '}
          <span>
            {tab.key === 'exact' && !removable
              ? 'Verified byte for byte. Both files will be kept.'
              : tab.description}{' '}
            {page.distance != null && 'Hash distance ' + page.distance + ' of 64.'}
          </span>
        </p>
      </section>
      <div className="duplicate-controls duplicate-comparison-toolbar">
        <h2>
          <Icon name="compare" /> Compare files
        </h2>
        <button onClick={() => compare(page.group, b.index, a.index)}>
          <Icon name="compare" /> Swap sides
        </button>
        <button
          aria-pressed={preview}
          onClick={() => compare(page.group, a.index, b.index, !preview)}
        >
          <Icon name="inspect" />
          {preview ? 'Hide previews' : 'Show previews'}
        </button>
      </div>
      <div className="duplicate-pair" aria-busy={comparing}>
        <Candidate
          suggest={suggest}
          item={a}
          heading={removable ? 'Keep' : 'Left'}
          preview={preview}
        />
        <Candidate
          suggest={suggest}
          item={b}
          heading={removable ? 'Compare copy' : 'Right'}
          preview={preview}
        />
      </div>
      <div className="duplicate-controls">
        {page.members > 2 && (
          <>
            <button onClick={() => step(-1)}>
              <Icon name="back" /> Previous file
            </button>
            <button onClick={() => step(1)}>
              Next file <Icon name="forward" />
            </button>
            <NumberJump
              key={b.index}
              label="Compare file"
              current={b.index + 1}
              maximum={page.members}
              excluded={a.index + 1}
              go={(n) => compare(page.group, a.index, n - 1)}
            />
          </>
        )}
        {removable && (
          <button
            className="duplicate-review"
            disabled={comparing}
            onClick={() => dialog.current?.showModal()}
          >
            <Icon name="trash" /> Review for Trash
          </button>
        )}
      </div>
      {tab.key === 'exact' && !removable && (
        <p className="duplicate-evidence">
          <Icon name="lock" /> {page.blockedReason ?? 'No eligible Trash proposal for this pair.'} ·
          Review only
        </p>
      )}
      {removable && (
        <dialog aria-labelledby="trash-copy-title" ref={dialog}>
          <h2 id="trash-copy-title">Move this copy to Trash?</h2>
          <div className="duplicate-confirm-body">
            <div className="duplicate-confirm-row">
              <Icon name="check" />
              <div>
                <strong>Keep</strong>
                <p>
                  <bdi>{a.path}</bdi>
                </p>
              </div>
            </div>
            <div className="duplicate-confirm-row duplicate-confirm-trash">
              <Icon name="trash" />
              <div>
                <strong>Move to Trash</strong>
                <p>
                  <bdi>{b.path}</bdi>
                </p>
              </div>
            </div>
            {b.index === 0 && materialPlatform(navigator.platform) === 'mac' && (
              <p className="duplicate-caution">
                <Icon name="warning" />
                This is the suggested keeper. Check both paths before continuing.
              </p>
            )}
            <p>
              Both files will be checked again. Only their main file contents were compared. Other
              metadata may differ.
            </p>
          </div>
          <div className="duplicate-controls">
            <button onClick={() => dialog.current?.close()}>Cancel</button>
            <button
              className="duplicate-danger"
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
              <Icon name="trash" /> Move to Trash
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
  return (
    <DuplicateWorkspaceForLocation
      key={JSON.stringify(location)}
      location={location}
      embedded={embedded}
    />
  );
}
function DuplicateWorkspaceForLocation({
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
    // Keep keyboard focus and scroll position while the next pair loads.
    if (action.type !== 'compare' || materialPlatform(navigator.platform) !== 'mac')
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
        setPage(undefined);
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
        setPage(undefined);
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
        <div className="duplicate-group-title">
          {embedded ? <h2>Scan the current folder</h2> : <h1>Duplicates</h1>}
          <p>
            <Icon name="folder" /> <bdi>{folder}</bdi> · Includes subfolders
          </p>
        </div>
        {busy ? (
          busy !== 'trash' && <button onClick={() => job.current?.abort()}>Cancel</button>
        ) : (
          <button
            className="scan-folder"
            disabled={!scope}
            onClick={() => void run({ type: 'scan', ...optionsForScan(options) })}
          >
            <Icon name="search" /> Scan folder
          </button>
        )}
      </div>
      <OptionsForm options={options} update={update} disabled={!!busy} />
      <details>
        <summary>
          <Icon name="list" /> Scan history ({history.length})
        </summary>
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
        <p
          className={busy ? 'duplicate-status duplicate-loading' : 'duplicate-status'}
          role="status"
        >
          {status}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {page ? (
        <Comparison
          page={page}
          comparing={busy === 'compare'}
          preview={preview}
          dispatch={(a) => void run(a)}
        />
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
