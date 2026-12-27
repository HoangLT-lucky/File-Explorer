import { useState } from 'react';
import { Button, Icon } from '@explorer/ui';
import type { UsageView } from '@explorer/contracts';
import { displayPath, formatBytes, formatCount } from '../features/file-format';
import { storageShare } from './storage-geometry';

type Folder = UsageView['nodes'][number];
type Sort = 'logical' | 'allocated' | 'name';
const bytes = (value?: string | null) => (value == null ? -1n : BigInt(value));
const descending = (a?: string | null, b?: string | null) => {
  const first = bytes(a);
  const second = bytes(b);
  return first === second ? 0 : first > second ? -1 : 1;
};
export function StorageFolders({
  data,
  folders,
  stale,
  open,
  reveal,
}: {
  data: UsageView | undefined;
  folders: Folder[];
  stale: boolean;
  open: (id: number) => void;
  reveal: (path: Folder['path']) => void;
}) {
  const [query, setQuery] = useState('');
  const [minimum, setMinimum] = useState('');
  const [sort, setSort] = useState<Sort>('logical');
  const [showChart, setShowChart] = useState(false);
  const matching = folders
    .filter(
      (folder) =>
        (!minimum || bytes(folder.bytes) >= BigInt(minimum)) &&
        (!query.trim() ||
          (folder.name + ' ' + displayPath(folder.path))
            .toLocaleLowerCase()
            .includes(query.trim().toLocaleLowerCase())),
    )
    .sort((a, b) =>
      sort === 'name'
        ? a.name.localeCompare(b.name)
        : descending(
            sort === 'logical' ? a.bytes : a.allocated,
            sort === 'logical' ? b.bytes : b.allocated,
          ),
    );
  const top = [...matching].sort((a, b) => descending(a.bytes, b.bytes)).slice(0, 8);
  const root = Number(data?.nodes[0]?.bytes ?? 0);
  const filtersActive = !!(query.trim() || minimum);
  const select = (folder: Folder) => {
    if (folder.id != null) open(folder.id);
  };
  return (
    <section className="storage-detail-panel" aria-label="Folder size results">
      {!data?.jobId ? (
        <div className="empty-state">
          <Icon name="folder" />
          <h2>Analyze a folder first</h2>
          <p>Ranked folders are collected by the same disk analysis scan.</p>
        </div>
      ) : (
        <>
          <div className="storage-ranking-toolbar">
            <label className="storage-ranking-search">
              <Icon name="search" />
              <input
                type="search"
                aria-label="Search largest folders"
                placeholder="Search folder names or paths"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <label>
              Minimum size
              <select
                aria-label="Minimum folder size"
                value={minimum}
                onChange={(e) => setMinimum(e.target.value)}
              >
                <option value="">Any size</option>
                <option value="1000000">1 MB</option>
                <option value="100000000">100 MB</option>
                <option value="1000000000">1 GB</option>
                <option value="10000000000">10 GB</option>
              </select>
            </label>
            <label>
              Sort by
              <select
                aria-label="Sort folders"
                value={sort}
                onChange={(e) => setSort(e.target.value as Sort)}
              >
                <option value="logical">Logical size</option>
                <option value="allocated">Allocated size</option>
                <option value="name">Name</option>
              </select>
            </label>
            {filtersActive && (
              <Button
                onClick={() => {
                  setQuery('');
                  setMinimum('');
                }}
              >
                <Icon name="close" /> Clear filters
              </Button>
            )}
            <Button aria-pressed={showChart} onClick={() => setShowChart(!showChart)}>
              <Icon name="analyze" /> Folder size chart
            </Button>
            <p className="storage-ranking-note storage-muted">
              Filters apply to up to 128 ranked folders. Nested folder totals overlap and must not
              be added together.
            </p>
          </div>
          {data.partial && (
            <p role="status" className="banner">
              Partial scan results. Some folders or files may be missing.
            </p>
          )}
          <div className="storage-results-summary">
            <div>
              <small>Ranked folders</small>
              <strong>{folders.length}</strong>
            </div>
            <div>
              <small>Matching folders</small>
              <strong>{matching.length}</strong>
            </div>
            <div>
              <small>Scan logical size</small>
              <strong>{formatBytes(data.nodes[0]?.bytes)}</strong>
            </div>
          </div>
          {showChart && top.length > 0 && (
            <div className="file-heatmap" aria-label="Folder size chart">
              <p className="storage-muted">
                Largest matching folders · Relative to total observed scan size, not additive.
              </p>
              {top.map((folder) => (
                <button
                  key={folder.id}
                  disabled={folder.id == null}
                  onClick={() => select(folder)}
                  aria-label={'Inspect ' + folder.name}
                  title={displayPath(folder.path)}
                >
                  <span>{folder.name}</span>
                  {storageShare(Number(folder.bytes), root) != null ? (
                    <progress
                      max={root}
                      value={Number(folder.bytes)}
                      aria-label={folder.name + ' share of scan'}
                    />
                  ) : (
                    <span>Unknown share</span>
                  )}
                  <strong>{formatBytes(folder.bytes)}</strong>
                </button>
              ))}
            </div>
          )}
          {matching.length > 0 ? (
            <div className="storage-table-scroll storage-ranking-table">
              <table className="usage-table" aria-label="Largest folders">
                <thead>
                  <tr>
                    <th aria-sort={sort === 'name' ? 'ascending' : undefined}>Folder</th>
                    <th aria-sort={sort === 'logical' ? 'descending' : undefined}>Logical size</th>
                    <th aria-sort={sort === 'allocated' ? 'descending' : undefined}>Allocated</th>
                    <th>Files</th>
                    <th>Folders</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {matching.map((folder) => {
                    const share = storageShare(Number(folder.bytes), root);
                    return (
                      <tr key={folder.id ?? JSON.stringify(folder.path)}>
                        <th scope="row">
                          <button
                            className="storage-file-name"
                            disabled={folder.id == null}
                            onClick={() => select(folder)}
                            aria-label={folder.name}
                            title={displayPath(folder.path)}
                          >
                            <Icon name="folder" />
                            <span>
                              {folder.name}
                              <small className="scan-path">{displayPath(folder.path)}</small>
                            </span>
                          </button>
                          <small className="ranking-meta">
                            Allocated{' '}
                            {folder.allocated == null ? 'unknown' : formatBytes(folder.allocated)} ·{' '}
                            {formatCount(folder.files, 'file')} ·{' '}
                            {formatCount(folder.directories, 'folder')}
                          </small>
                        </th>
                        <td className="storage-size-cell">
                          <strong>{formatBytes(folder.bytes)}</strong>
                          <small>{share == null ? 'Unknown share' : share.toFixed(1) + '%'}</small>
                          <span className="usage-share-track" aria-hidden="true">
                            <span style={{ width: `${share ?? 0}%` }} />
                          </span>
                        </td>
                        <td>
                          {folder.allocated == null ? 'Unknown' : formatBytes(folder.allocated)}
                        </td>
                        <td>{folder.files ?? '—'}</td>
                        <td>{folder.directories ?? '—'}</td>
                        <td className="storage-row-actions">
                          <Button
                            disabled={stale}
                            aria-label={'Open folder ' + folder.name}
                            title="Open in Explorer"
                            onClick={() => reveal(folder.path)}
                          >
                            <Icon name="folder" />
                          </Button>
                          <Button
                            disabled={folder.id == null}
                            aria-label={'Analyze ' + folder.name}
                            title="Explore folder size"
                            onClick={() => select(folder)}
                          >
                            <Icon name="analyze" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <Icon name="folder" />
              <h2>{folders.length ? 'No matching folders' : 'No folders recorded yet'}</h2>
              <p>
                {folders.length
                  ? 'Change or clear the filters.'
                  : data.finished
                    ? 'No subdirectories were recorded in this scan.'
                    : 'Folders appear as scan observations arrive.'}
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
