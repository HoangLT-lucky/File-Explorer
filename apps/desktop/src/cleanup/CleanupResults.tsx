import { folderTitle, reviewGroups } from './folder-review';
import { Icon } from '@explorer/ui';
import { useEffect, useRef, useState } from 'react';
import type { CleanupPage, CleanupRequest } from '@explorer/contracts';
import { formatBytes } from '../features/file-format';
import { volumeCapacity, volumeKey, type MountedVolume } from '../features/volume-model';
import { VolumeChoices } from '../features/VolumeChoices';

type View = NonNullable<Extract<CleanupRequest['action'], { type: 'list' }>['view']>;

export function CleanupCapacity({
  volumes,
  selected,
  choose,
  ready,
  refresh,
}: {
  volumes?: MountedVolume[] | undefined;
  selected: MountedVolume | undefined;
  choose: (v: MountedVolume) => void;
  ready: boolean;
  refresh: () => void;
}) {
  const current = selected
    ? volumes?.find((v) => volumeKey(v) === volumeKey(selected))
    : volumes?.find((v) => v.mountIdentity);
  const capacity = ready && current ? volumeCapacity(current) : null;
  return (
    <div className="cleanup-capacity">
      <label>
        Disk capacity
        <select
          aria-label="Disk capacity"
          disabled={!ready || !volumes?.length}
          value={current ? volumeKey(current) : ''}
          onChange={(e) => {
            const match = volumes?.find((v) => volumeKey(v) === e.target.value);
            if (match) choose(match);
          }}
        >
          {!current && <option value="">{selected?.label ?? 'Disk'} unavailable</option>}
          <VolumeChoices volumes={volumes} analysis />
        </select>
      </label>
      {capacity && current ? (
        <div>
          <progress aria-label="Disk space used" value={capacity.percentage} max={100} />
          <span>
            {formatBytes(current.used)} used of {formatBytes(current.total)} ·{' '}
            {capacity.available === null
              ? 'Availability unknown'
              : formatBytes(capacity.available) + ' available'}
          </span>
        </div>
      ) : (
        <span>Capacity unavailable</span>
      )}
      <button onClick={refresh}>Refresh disks</button>
    </div>
  );
}

export function ResultFilters({
  view,
  change,
}: {
  view: View;
  change: (update: Partial<View>) => void;
}) {
  return (
    <>
      <label>
        Sort by
        <select
          value={view.sort}
          onChange={(e) => change({ sort: e.target.value as View['sort'] })}
        >
          <option value="largest">Largest first</option>
          <option value="smallest">Smallest first</option>
          <option value="name">Path A–Z</option>
          <option value="oldest">Oldest first</option>
          <option value="newest">Newest first</option>
        </select>
      </label>
      <label>
        Risk
        <select
          value={view.risk}
          onChange={(e) => change({ risk: e.target.value as View['risk'] })}
        >
          <option value="all">All items</option>
          <option value="verified">Verified copies</option>
          <option value="caution">Caution</option>
          <option value="protected">Protected</option>
        </select>
      </label>
      <label>
        Size
        <select
          value={view.minimumMib}
          onChange={(e) => change({ minimumMib: Number(e.target.value) })}
        >
          <option value={0}>Any size</option>
          {[1, 10, 100, 1024].map((n) => (
            <option key={n} value={n}>
              {n}+ MiB
            </option>
          ))}
        </select>
      </label>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          change({ pathContains: String(new FormData(e.currentTarget).get('path') ?? '').trim() });
        }}
      >
        <input
          type="search"
          name="path"
          aria-label="App or path contains"
          placeholder="App or path"
          maxLength={128}
          defaultValue={view.pathContains}
        />
        <button>Apply</button>
        {view.pathContains && (
          <button
            type="button"
            onClick={(e) => {
              const input = e.currentTarget.form?.querySelector('input');
              if (input) input.value = '';
              change({ pathContains: '' });
            }}
          >
            Clear path
          </button>
        )}
      </form>
    </>
  );
}

export function CategoryTable({
  page,
  category,
  open,
}: {
  page: CleanupPage;
  category: string;
  open: (name: string) => void;
}) {
  const [expanded, expand] = useState(false);
  return (
    <details className="cleanup-breakdown" onToggle={(e) => expand(e.currentTarget.open)}>
      <summary>Categories ({page.categories.length})</summary>
      {expanded && (
        <table className="cleanup-categories">
          <thead>
            <tr>
              <th>Category</th>
              <th>Matches</th>
              <th>Evidence and impact</th>
            </tr>
          </thead>
          <tbody>
            {page.categories.map((c, i) => (
              <tr key={c.name}>
                <th scope="row">
                  <button
                    aria-pressed={category === c.name}
                    onClick={(e) => {
                      e.currentTarget.closest('details')?.removeAttribute('open');
                      open(c.name);
                    }}
                  >
                    {i === 0 ? 'All files' : c.name}
                  </button>
                </th>
                <td>{c.count.toLocaleString()}</td>
                <td>{c.advice}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </details>
  );
}

export function FileInspector({
  item,
  folder,
  page,
  close,
}: {
  item: CleanupPage['items'][number];
  folder: string;
  page: CleanupPage;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const rules = page.categories.filter((c) => item.categories.includes(c.name));
  return (
    <dialog
      className="cleanup-inspector"
      ref={ref}
      aria-labelledby="inspect-title"
      onCancel={close}
    >
      <h2 id="inspect-title">{folderTitle(item.categories) ?? 'File details'}</h2>
      <div className="cleanup-detail">
        <strong>
          <bdi>{item.path}</bdi>
        </strong>
        <p>
          Scan folder · <bdi>{folder}</bdi>
        </p>
        <p>
          {folderTitle(item.categories) ? (
            'Contents skipped · Size unknown'
          ) : (
            <>
              Logical size {formatBytes(item.bytes)} · Allocated{' '}
              {item.allocated == null ? 'unknown' : formatBytes(item.allocated)}
            </>
          )}
        </p>
        <p>Modified {new Date(item.modified * 1000).toLocaleString()}</p>
        <strong>
          {!item.selectable ? 'Protected' : item.caution ? 'Caution' : 'Verified copy'} ·{' '}
          {item.reason}
        </strong>
        {item.keeper && (
          <p>
            Keep <bdi>{item.keeper}</bdi>
          </p>
        )}
        {rules.length ? (
          rules.map((c) => (
            <section key={c.name}>
              <h3>{c.name}</h3>
              <p>{c.advice}</p>
            </section>
          ))
        ) : (
          <p>
            No specific category evidence. Check the file and your backups before making changes.
          </p>
        )}
      </div>
      <div className="cleanup-actions">
        <button onClick={close}>Close</button>
      </div>
    </dialog>
  );
}

export function GeneralCleanup({
  page,
  open,
}: {
  page: CleanupPage;
  open: (category: string) => void;
}) {
  const shortcut = (name: string) => {
    const rule = page.categories.find((c) => c.name === name);
    if (!rule) return null;
    return (
      <button key={name} disabled={!rule.count} onClick={() => open(name)}>
        {name} ({rule.count.toLocaleString()})
      </button>
    );
  };
  return (
    <details className="cleanup-breakdown cleanup-general">
      <summary>
        <Icon name="network" /> General and browser cleanup
      </summary>
      <div className="cleanup-general-body">
        <strong>Files to review</strong>
        <p>
          Temporary files and rotated logs must be at least 30 days old. Check for unsaved work and
          diagnostic records. Keep downloads and installers you cannot replace.
        </p>
        <div className="cleanup-actions">
          {['Aged temporary files', 'Archived logs', 'Installers', 'Downloads'].map(shortcut)}
        </div>
        <strong>Browser cache</strong>
        <p>
          Only entries matching an index and cache layout in the scanned folder appear here. File
          Explorer shows metadata only. Use your browser’s settings to clear cached files. Offline
          pages may become unavailable.
        </p>
        <div className="cleanup-actions">
          {shortcut('Browser cache entries')}
          {shortcut('Application caches')}
        </div>
        <strong>Privacy settings</strong>
        <p>
          Manage history, cookies, passwords and site data separately in the browser. Clearing site
          data can sign you out.
        </p>
      </div>
    </details>
  );
}

export function FolderReview({
  kind,
  page,
  open,
}: {
  kind: keyof typeof reviewGroups;
  page: CleanupPage;
  open: (category: string) => void;
}) {
  const group = reviewGroups[kind];
  const tools = page.categories
    .filter((c) => group.categories.has(c.name))
    .sort((a, b) => b.count - a.count);
  if (!tools.length) return null;
  const total = tools.reduce((sum, tool) => sum + tool.count, 0);
  return (
    <details className="cleanup-breakdown cleanup-general">
      <summary>
        <Icon name={group.icon} /> {group.title} ({total.toLocaleString()})
      </summary>
      <div className="cleanup-general-body">
        <strong>{group.heading}</strong>
        <p>{group.description}</p>
        <div className="cleanup-folder-tools">
          {tools.map((tool) => (
            <div key={tool.name}>
              <button disabled={!tool.count} onClick={() => open(tool.name)}>
                {tool.name} ({tool.count.toLocaleString()})
              </button>
              {tool.count > 0 && <p>{tool.advice}</p>}
            </div>
          ))}
        </div>
        <p>{group.guidance}</p>
      </div>
    </details>
  );
}
