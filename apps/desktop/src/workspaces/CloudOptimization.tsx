import { useEffect, useState } from 'react';
import type { BrowsePage, ShellVolumes } from '@explorer/contracts';
import { Button, Icon } from '@explorer/ui';
import { browseDirectory, nativeItem, releaseDirectory } from '../gateway';
import { displayPath, formatBytes } from '../features/file-format';
import type { Location } from '../features/explorer-model';
import { cloudLabel, reviewTarget, states, type CloudLabel } from './cloud-status';
import './cloud-optimization.css';

export function CloudOptimization({
  location,
  managed,
}: {
  location: Location;
  managed: NonNullable<ShellVolumes['managed']>;
}) {
  const [key, select] = useState('');
  const [revision, refresh] = useState(0);
  const choice = managed.find((root) => JSON.stringify(root.path) === key);
  const folder = choice ?? location;
  return (
    <section className="cloud-optimization" aria-label="Cloud file status">
      <p>This view reads metadata only. Deleting a synced file can remove it on every device.</p>
      <div className="cloud-tools">
        <label>
          Folder
          <select value={choice ? key : ''} onChange={(e) => select(e.target.value)}>
            <option value="">
              Current folder · {location.path ? displayPath(location.path) : location.label}
            </option>
            {managed.map((root) => (
              <option key={JSON.stringify(root.path)} value={JSON.stringify(root.path)}>
                {root.label} · {displayPath(root.path)}
              </option>
            ))}
          </select>
        </label>
        <Button onClick={() => refresh((v) => v + 1)}>
          <Icon name="refresh" />
          Refresh status
        </Button>
      </div>
      <CloudFolder key={JSON.stringify([folder.path, folder.label, revision])} folder={folder} />
    </section>
  );
}

function CloudFolder({ folder }: { folder: Location }) {
  const [page, setPage] = useState<BrowsePage>();
  const [failed, fail] = useState(false);
  const [offset, move] = useState(0);
  const [snapshot, setSnapshot] = useState<string>();
  const [filter, show] = useState<CloudLabel>();
  const [dispatch, setDispatch] = useState<{ id: string; state: 'pending' | 'sent' | 'failed' }>();
  // The parent keys this view by native path, label and refresh revision.
  // A volume notification can rebuild an equivalent path array mid-page.
  const [{ label, path }] = useState(folder);
  useEffect(() => {
    const abort = new AbortController();
    let active: string | undefined;
    void browseDirectory(
      { location: label, path, query: '', offset: 0, sort: 'name', descending: false },
      abort.signal,
    )
      .then((first) => {
        if (abort.signal.aborted) {
          void releaseDirectory(first.snapshot).catch(() => {});
          return;
        }
        active = first.snapshot;
        setSnapshot(active);
        setPage(first);
      })
      .catch(() => {
        if (!abort.signal.aborted) fail(true);
      });
    return () => {
      abort.abort();
      if (active) void releaseDirectory(active).catch(() => {});
    };
  }, [label, path]);
  useEffect(() => {
    if (!snapshot || offset === page?.offset || failed) return;
    const abort = new AbortController();
    void browseDirectory(
      { location: label, path, snapshot, offset, query: '', sort: 'name', descending: false },
      abort.signal,
    )
      .then((next) => {
        if (next.snapshot !== snapshot || next.offset !== offset) throw Error();
        if (!abort.signal.aborted) setPage(next);
      })
      .catch(() => {
        if (!abort.signal.aborted) fail(true);
      });
    return () => abort.abort();
  }, [snapshot, offset, page?.offset, failed, label, path]);
  if (failed)
    return (
      <p role="alert">Folder status unavailable. Check the provider connection and refresh.</p>
    );
  if (!page || page.offset !== offset) return <p role="status">Reading file metadata…</p>;
  const files = page.entries
    .map((entry, i) => ({ entry, index: offset + i, state: cloudLabel(entry) }))
    .filter(({ entry }) => entry.kind === 'File' || entry.error);
  const visible = files.filter((row) => !filter || filter === row.state);
  const end = offset + page.entries.length;
  const pending = dispatch?.state === 'pending';
  function change(next: number) {
    show(undefined);
    setDispatch(undefined);
    move(next);
  }
  async function review(entry: BrowsePage['entries'][number], index: number) {
    if (!page || pending || !reviewTarget(entry)) return;
    setDispatch({ id: entry.id, state: 'pending' });
    try {
      await nativeItem({ snapshot: page.snapshot, index, entryId: entry.id }, 'reviewCloud');
      setDispatch({ id: entry.id, state: 'sent' });
    } catch {
      setDispatch({ id: entry.id, state: 'failed' });
    }
  }
  return (
    <>
      <div className="cloud-page">
        <h2>{page.provider?.label ?? 'Folder'} · File status</h2>
        {page.total > 0 && (
          <span>
            Entries {offset + 1}–{end} of {page.total}
          </span>
        )}
        {page.total > 256 && (
          <>
            <Button disabled={!offset || pending} onClick={() => change(Math.max(0, offset - 256))}>
              Previous
            </Button>
            <Button
              disabled={end >= page.total || end <= offset || pending}
              onClick={() => change(end)}
            >
              Next
            </Button>
          </>
        )}
      </div>
      <p>Filter this page by status. Pin status appears only when reported.</p>
      {(page.partial || page.errors !== '0') && (
        <p role="status">Some entries could not be checked. Results may be incomplete.</p>
      )}
      <div className="cloud-counts" role="group" aria-label="Filter this page">
        {states.map((state) => (
          <button
            type="button"
            key={state}
            aria-pressed={filter === state}
            onClick={() => show(filter === state ? undefined : state)}
          >
            {state}
            <strong>{files.filter((f) => f.state === state).length}</strong>
          </button>
        ))}
      </div>
      {filter && <Button onClick={() => show(undefined)}>Show all files</Button>}
      {files.some((f) => reviewTarget(f.entry)) && (
        <div className="cloud-guidance">
          <Icon name="cloud" />
          <div>
            {files.some((f) => reviewTarget(f.entry) === 'Finder') && (
              <p>
                In Finder, confirm iCloud is up to date and Keep Downloaded is off. Choose Remove
                Download only if available.
              </p>
            )}
            {files.some((f) => reviewTarget(f.entry) === 'Explorer') && (
              <p>
                For synced OneDrive files, choose Free up space if available. Leave pinned files in
                place.
              </p>
            )}
            <p>Review selects the file in the system file manager. Refresh after a change.</p>
          </div>
        </div>
      )}
      {dispatch && (
        <p role={dispatch.state === 'failed' ? 'alert' : 'status'}>
          {dispatch.state === 'failed'
            ? 'Could not review this file. Its status may have changed. Refresh and try again.'
            : dispatch.state === 'sent'
              ? 'Review requested. No local copy was removed by File Explorer.'
              : 'Checking the selected file…'}
        </p>
      )}
      {visible.length ? (
        <table aria-label="Cloud files">
          <thead>
            <tr>
              <th>Name</th>
              <th>Logical size</th>
              <th>Status</th>
              <th>Review</th>
            </tr>
          </thead>
          <tbody>
            {visible.map(({ entry, state, index }) => {
              const target = reviewTarget(entry);
              return (
                <tr key={entry.id}>
                  <td>
                    <bdi>{entry.name}</bdi>
                  </td>
                  <td>{formatBytes(entry.bytes)}</td>
                  <td>
                    <span data-state={state}>{state}</span>
                  </td>
                  <td>
                    {target ? (
                      <Button
                        disabled={pending || dispatch?.id === entry.id}
                        onClick={() => void review(entry, index)}
                        aria-label={'Review ' + entry.name + ' in ' + target}
                      >
                        {target}
                        <Icon name="forward" />
                      </Button>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <p role="status">{filter ? 'No matching files on this page.' : 'No files on this page.'}</p>
      )}
    </>
  );
}
