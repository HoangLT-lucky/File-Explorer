import { VolumeOverview } from './VolumeOverview';
import { StorageFiles } from './StorageFiles';
import { StorageHistory } from './StorageHistory';
import { StorageTreemap } from './StorageTreemap';
import { useEffect, useState } from 'react';
import { Button, Icon } from '@explorer/ui';
import type { BrowsePage, UsageView, ShellVolumes } from '@explorer/contracts';
import { storageUsage, controlTask } from '../gateway';
import type { NativeEntry } from './NativeDirectory';
import { formatBytes } from '../features/file-format';
const sections = [
  'Storage Overview',
  'Disk Analyzer',
  'Unused Files',
  'Large Files',
  'Duplicate Files',
  'Forgotten Downloads',
  'Storage History',
  'Review Queue',
  'Exclusions and Protected Files',
];
const colors = ['#7973cb', '#5b97b0', '#5c9c8a', '#bd9560', '#bc7c89', '#888eaa'];
function arc(start: number, end: number, inner: number, outer: number) {
  end = Math.min(end, start + Math.PI * 2 - 0.0001);
  const point = (angle: number, radius: number) =>
    `${200 + Math.sin(angle) * radius},${200 - Math.cos(angle) * radius}`;
  return `M${point(start, outer)}A${outer},${outer} 0 ${end - start > Math.PI ? 1 : 0} 1 ${point(end, outer)}L${point(end, inner)}A${inner},${inner} 0 ${end - start > Math.PI ? 1 : 0} 0 ${point(start, inner)}Z`;
}
export function NativeStorage({
  root,
  volumePhase,
  volumePartial,
  refreshVolumes,
  volumes,
  volumeDetails,
  queue,
  onRemove,
  reveal,
  add,
  initialSection = 'Storage Overview',
}: {
  root: BrowsePage['path'] | undefined;
  volumes: string[];
  volumeDetails?: ShellVolumes['volumes'];
  volumePhase: string;
  volumePartial: boolean;
  refreshVolumes: () => void;
  queue: NativeEntry[];
  onRemove: (id: string) => void;
  reveal: (path: BrowsePage['path']) => void;
  add: (entry: NativeEntry) => void;
  initialSection?: string;
}) {
  const [section, setSection] = useState(initialSection);
  const [data, setData] = useState<UsageView>();
  const [mode, setMode] = useState<'Sunburst' | 'Treemap'>('Sunburst');
  const [focus, updateFocus] = useState(0);
  const [legendOffset, setLegendOffset] = useState(0);
  const setFocus = (id: number) => {
    updateFocus(id);
    setLegendOffset(0);
  };
  const [directoryTable, setDirectoryTable] = useState(false);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const result = await storageUsage();
        if (!stopped) setData(result);
      } catch {
        if (!stopped) setError('Storage status is unavailable. Open the native app or retry.');
      }
      if (!stopped)
        timer = setTimeout(() => {
          void poll();
        }, 1500);
    };
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);
  const nodes = data?.nodes ?? [];
  const node = nodes[focus] ?? nodes[0];
  const children = nodes
    .map((n, id) => ({ ...n, id }))
    .filter((n) => n.parent === focus && Number(n.bytes) > 0)
    .sort((a, b) => Number(b.bytes) - Number(a.bytes));
  const total = Number(node?.bytes ?? 0);
  const startScan = async (scanRoot = root) => {
    if (!scanRoot) return;
    setStarting(true);
    setError('');
    try {
      setData(await storageUsage(scanRoot));
      setFocus(0);
      setSection('Disk Analyzer');
    } catch {
      setError('Could not start the scan. Another scan may be running; check Activity.');
    } finally {
      setStarting(false);
    }
  };
  let angle = 0;
  const segments: { id: number; d: string; color: string; label: string }[] = [];
  for (const [index, child] of children.entries()) {
    const end = angle + (Number(child.bytes) / Math.max(1, total)) * Math.PI * 2;
    segments.push({
      id: child.id,
      d: arc(angle, end, 88, 137),
      color: colors[index % colors.length]!,
      label: `${child.name}: ${formatBytes(child.bytes)}`,
    });
    let innerAngle = angle;
    for (const grandchild of nodes
      .map((n, id) => ({ ...n, id }))
      .filter((n) => n.parent === child.id && Number(n.bytes) > 0)) {
      const innerEnd = innerAngle + (Number(grandchild.bytes) / Math.max(1, total)) * Math.PI * 2;
      segments.push({
        id: grandchild.id,
        d: arc(innerAngle, innerEnd, 140, 180),
        color: colors[index % colors.length]!,
        label: `${grandchild.name}: ${formatBytes(grandchild.bytes)}`,
      });
      innerAngle = innerEnd;
    }
    angle = end;
  }
  const queueNode = () => {
    if (node)
      add({
        id: JSON.stringify(node.path),
        name: node.name,
        path: node.path,
        kind: 'Directory',
        bytes: node.bytes,
        modified: null,
        created: null,
        readOnly: null,
        error: null,
      });
  };
  return (
    <div className="native-storage">
      <nav className="storage-sections" aria-label="Storage sections">
        {sections.map((name) => (
          <button
            key={name}
            aria-current={section === name ? 'page' : undefined}
            onClick={() => setSection(name)}
          >
            {name}
          </button>
        ))}
      </nav>
      <div className="storage-content">
        <div className="workspace-heading">
          <div>
            <div className="eyebrow">Storage</div>
            <h1>{section}</h1>
            <p>Understand your files. Review before making changes.</p>
          </div>
          <Button
            disabled={!root || starting}
            onClick={() => {
              void startScan();
            }}
          >
            Analyze current folder
          </Button>
        </div>
        {error && <p role="alert">{error}</p>}
        {section === 'Storage Overview' ? (
          <>
            <h2>Mounted volumes</h2>
            <Button onClick={refreshVolumes} disabled={volumePhase === 'loading'}>
              Refresh volumes
            </Button>
            {volumePhase === 'unavailable' && <p role="alert">Volumes unavailable</p>}
            {volumePartial && (
              <p role="status">
                Some volumes are unavailable or could not be inspected. Reconnect them and refresh.
              </p>
            )}
            <VolumeOverview
              volumes={volumeDetails}
              labels={volumes}
              revision={`${data?.jobId}:${data?.state}`}
              scan={(path) => {
                void startScan(path);
              }}
              reveal={reveal}
            />
            {!volumes.length && <p>Refresh volumes to discover accessible storage.</p>}
          </>
        ) : section === 'Disk Analyzer' ? (
          <>
            <div className="analyzer-toolbar">
              <Button
                disabled={!node || node.parent === null}
                onClick={() => node && setFocus(node.parent ?? 0)}
              >
                Parent
              </Button>
              <span title={node?.name}>{node?.name ?? 'Choose a folder in Explorer'}</span>
              {(['Sunburst', 'Treemap'] as const).map((m) => (
                <Button key={m} aria-pressed={m === mode} onClick={() => setMode(m)}>
                  {m}
                </Button>
              ))}
            </div>
            {node ? (
              <>
                <div className="analyzer-body">
                  <div className="usage-chart">
                    {mode === 'Sunburst' ? (
                      <svg viewBox="0 0 400 400" aria-label="Directory storage sunburst">
                        {segments.slice(0, 160).map((segment) => (
                          <path
                            key={segment.id}
                            d={segment.d}
                            fill={segment.color}
                            role="button"
                            tabIndex={0}
                            aria-label={`Open ${segment.label}`}
                            onClick={() => setFocus(segment.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setFocus(segment.id);
                              }
                            }}
                          >
                            <title>{segment.label}</title>
                          </path>
                        ))}
                        <text x="200" y="194" textAnchor="middle">
                          {formatBytes(node.bytes)}
                        </text>
                        <text x="200" y="217" textAnchor="middle" className="chart-caption">
                          observed logical size
                        </text>
                      </svg>
                    ) : (
                      <StorageTreemap
                        children={children.map((child) => ({
                          id: child.id,
                          name: child.name,
                          bytes: Number(child.bytes),
                        }))}
                        total={total}
                        open={setFocus}
                      />
                    )}
                  </div>
                  <div className="usage-legend">
                    <h2>Directories</h2>
                    {children.slice(legendOffset, legendOffset + 64).map((child, i) => (
                      <button key={child.id} onClick={() => setFocus(child.id)}>
                        <i style={{ background: colors[i % colors.length] }} />
                        <span>{child.name}</span>
                        <strong>{formatBytes(child.bytes)}</strong>
                      </button>
                    ))}
                    {children.length > 64 && (
                      <div className="directory-pagination">
                        <Button
                          disabled={legendOffset === 0}
                          onClick={() => setLegendOffset(Math.max(0, legendOffset - 64))}
                        >
                          Previous directories
                        </Button>
                        <Button
                          disabled={legendOffset + 64 >= children.length}
                          onClick={() => setLegendOffset(legendOffset + 64)}
                        >
                          More directories
                        </Button>
                      </div>
                    )}
                    <p>
                      Files directly in this directory:{' '}
                      {formatBytes(
                        String(
                          Math.max(
                            0,
                            total - children.reduce((sum, c) => sum + Number(c.bytes), 0),
                          ),
                        ),
                      )}
                    </p>
                  </div>
                </div>
                <div className="analyzer-toolbar">
                  <Button onClick={() => reveal(node.path)}>Open in Explorer</Button>
                  <Button onClick={queueNode}>Add folder to review</Button>
                  {data?.jobId &&
                    !['Succeeded', 'Cancelled', 'Failed'].includes(data.state ?? '') &&
                    !data.finished && (
                      <Button
                        onClick={() => {
                          void controlTask(data.jobId!, 'Cancel').catch(() =>
                            setError('Could not cancel; check Activity.'),
                          );
                        }}
                      >
                        Cancel scan
                      </Button>
                    )}
                </div>
                <section className="storage-categories" aria-label="File category distribution">
                  <h2>File categories</h2>
                  {(data?.categories ?? []).map((category) => (
                    <div key={category.name}>
                      <span>{category.name}</span>
                      <progress
                        max={Math.max(1, Number(nodes[0]?.bytes ?? 0))}
                        value={Number(category.bytes)}
                        aria-label={`${category.name} logical bytes`}
                      />
                      <strong>{formatBytes(category.bytes)}</strong>
                      <small>{category.files} files</small>
                    </div>
                  ))}
                </section>
                <Button
                  aria-expanded={directoryTable}
                  onClick={() => setDirectoryTable(!directoryTable)}
                >
                  Largest directories
                </Button>
                {directoryTable && (
                  <div className="largest-directories">
                    {nodes
                      .map((n, id) => ({ ...n, id }))
                      .filter((n) => n.parent !== null)
                      .sort((a, b) => Number(b.bytes) - Number(a.bytes))
                      .slice(0, 128)
                      .map((n) => (
                        <button key={n.id} onClick={() => setFocus(n.id)}>
                          <span>{n.name}</span>
                          <strong>{formatBytes(n.bytes)}</strong>
                        </button>
                      ))}
                    <p className="native-hint">
                      Largest 128 observed directories; nested totals overlap.
                    </p>
                  </div>
                )}
                <p className="native-hint">
                  {data?.files} files observed · {data?.excluded} excluded entries · {data?.errors}{' '}
                  errors ·{' '}
                  {data?.finished
                    ? data.partial
                      ? 'Partial scan'
                      : 'Scan finished within selected scope'
                    : data?.state || 'Scan unfinished; check Activity for status'}
                  . Charts show up to 160 ring segments or 64 rectangles; drill down for detail.
                  Catalog: {data?.catalogCount ?? 0} files
                  {data?.catalogPartial ? ' (catalog limit reached)' : ''}. Job:{' '}
                  {data?.state || 'Unknown'}. Logical sizes include hard-link entries and are not
                  reclaimable space. Excluded trees are not traversed.
                </p>
              </>
            ) : (
              <div className="empty-state">
                <Icon name="storage" />
                <h2>No scan yet</h2>
                <p>Open a folder in Explorer, then analyze it here.</p>
              </div>
            )}
          </>
        ) : ['Large Files', 'Unused Files', 'Forgotten Downloads'].includes(section) ? (
          <StorageFiles
            key={`${data?.jobId}:${section}`}
            jobId={data?.jobId}
            mode={
              section === 'Large Files'
                ? 'large'
                : section === 'Unused Files'
                  ? 'unused'
                  : 'downloads'
            }
            revision={`${data?.files}:${data?.finished}`}
            add={add}
            reveal={reveal}
          />
        ) : section === 'Storage History' ? (
          <StorageHistory revision={`${data?.jobId}:${data?.state}`} />
        ) : section === 'Review Queue' ? (
          <>
            <p>
              References only. Adding or removing an item does not move or delete it. Reclaimable
              space is unknown until identity and protection checks are implemented.
            </p>
            <div className="review-list">
              {queue.map((entry) => (
                <div key={entry.id}>
                  <Icon name={entry.kind === 'Directory' ? 'folder' : 'document'} />
                  <span>
                    <strong>{entry.name}</strong>
                    <small>
                      {entry.error ?? 'Usage history unknown · Protection not yet verified'}
                    </small>
                  </span>
                  <span>{formatBytes(entry.bytes)}</span>
                  <Button onClick={() => onRemove(entry.id)}>Remove from queue</Button>
                </div>
              ))}
            </div>
            {!queue.length && (
              <div className="empty-state">
                <h2>Your review queue is empty</h2>
                <p>Select a file in Explorer or Gallery to add it.</p>
              </div>
            )}
          </>
        ) : section === 'Exclusions and Protected Files' ? (
          <>
            <h2>Conservative scan exclusions</h2>
            <p>
              System, Windows, Program Files, Library, AppData, recovery folders, caches,
              application bundles, generated dependencies, links, and cross-volume directories are
              skipped.
            </p>
            <p>
              Cloud-only files, links and protected roots are excluded. These rules never authorize
              deletion. Custom protection rules are still pending.
            </p>
            <dl className="exclusion-counts">
              {Object.entries(data?.exclusionReasons ?? {}).map(([reason, count]) => (
                <div key={reason}>
                  <dt>{reason}</dt>
                  <dd>{count} entries</dd>
                </div>
              ))}
            </dl>
            <p>
              Observed excluded file bytes: {formatBytes(data?.observedExcludedBytes)}. Excluded
              directory contents are not traversed, so their total storage is unknown.
            </p>
          </>
        ) : (
          <div className="empty-state">
            <Icon name="info" />
            <h2>{section} is not available yet</h2>
            <p>
              {section === 'Unused Files'
                ? 'Reliable usage history is not collected yet. Modification time alone cannot establish when a file was last opened.'
                : 'This workflow needs additional backend services and validation. No results are fabricated.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
