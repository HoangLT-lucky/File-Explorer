import { DuplicateWorkspace } from '../duplicates/DuplicateWorkspace';
import { CleanupDashboard, CleanupHistory } from '../cleanup/CleanupDashboard';
import type { Location } from '../features/explorer-model';
import { Distribution, OverviewDistribution, ScanSummary } from './ScanSummary';
import { VolumeChoices } from '../features/VolumeChoices';
import {
  pathKey,
  volumeAvailability,
  volumeKey,
  type MountedVolume,
} from '../features/volume-model';
import { VolumeOverview } from './VolumeOverview';
import { StorageFiles } from './StorageFiles';
import { StorageHistory } from './StorageHistory';
import { StorageTreemap } from './StorageTreemap';
import { useEffect, useRef, useState } from 'react';
import { useScanPreferences } from '../settings/scan-preferences';
import { Button, Icon } from '@explorer/ui';
import type { BrowsePage, UsageView, ShellVolumes } from '@explorer/contracts';
import { storageUsage, controlTask } from '../gateway';
import type { NativeEntry } from './NativeDirectory';
import { formatCount, formatBytes, displayPath } from '../features/file-format';
import { storageViews } from '../features/storage-views';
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
  section: controlledSection,
  onSectionChange,
  location,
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
  section?: string;
  onSectionChange?: (section: string) => void;
  location: Location;
}) {
  const [localSection, setLocalSection] = useState(initialSection);
  const section = controlledSection ?? localSection;
  const setSection = (next: string) => {
    if (onSectionChange) onSectionChange(next);
    else setLocalSection(next);
  };
  const analysisSection = !['Duplicate Files', 'Review Queue', 'Cleanup History'].includes(section);
  const [data, setData] = useState<UsageView>();
  const [mode, setMode] = useState<'Sunburst' | 'Treemap'>('Sunburst');
  const [requestedFocus, updateFocus] = useState(0);
  const [legendOffset, setLegendOffset] = useState(0);
  const setFocus = (id: number) => {
    updateFocus(id);
    setLegendOffset(0);
  };
  const { conservative, setConservative, excluded, setExcluded, exclusions, invalid } =
    useScanPreferences();
  const scanId = data?.jobId ?? null;
  const running =
    !!scanId &&
    !data?.finished &&
    !['Succeeded', 'Cancelled', 'Failed', 'Unknown'].includes(data?.state ?? '');
  const [statusUnavailable, setStatusUnavailable] = useState(false);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  const [selectedVolume, setSelectedVolume] = useState<MountedVolume>();
  const selectedKey = selectedVolume ? volumeKey(selectedVolume) : '';
  const inventoryReady = volumePhase === 'ready';
  const currentMount = volumeDetails?.find((v) => volumeKey(v) === selectedKey);
  const scopeRoot = selectedVolume ? currentMount?.mount : root;
  const scopeReady = selectedVolume ? inventoryReady && !!currentMount?.mountIdentity : !!root;
  const resultRoot = data?.nodes[0]?.path;
  const resultAvailability =
    data?.volumeIdentity && resultRoot
      ? volumeAvailability(
          resultRoot,
          data.volumeIdentity,
          volumeDetails,
          volumePhase,
          volumePartial,
        )
      : 'mounted';
  const resultStale = resultAvailability !== 'mounted';
  const scopeDiffers =
    !!resultRoot &&
    (!scopeRoot ||
      pathKey(resultRoot) !== pathKey(scopeRoot) ||
      (selectedVolume && data?.volumeIdentity !== selectedVolume.mountIdentity));
  const cancellation = useRef<string | null>(null);
  useEffect(() => {
    if (resultAvailability !== 'missing' || !running || !scanId || cancellation.current === scanId)
      return;
    cancellation.current = scanId;
    void controlTask(scanId, 'Cancel').catch(() =>
      setError('Volume disconnected. Check Activity for scan status.'),
    );
  }, [resultAvailability, running, scanId]);
  useEffect(() => {
    if (starting) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const result = await storageUsage(null, {
          scanId,
          focus: requestedFocus,
          offset: legendOffset,
        });
        if (!stopped) {
          setStatusUnavailable(false);
          setData(result);
          if (result.jobId !== scanId) {
            updateFocus(0);
            setLegendOffset(0);
          }
        }
      } catch {
        if (!stopped) setStatusUnavailable(true);
      }
      if (!stopped)
        timer = setTimeout(
          () => {
            void poll();
          },
          running ? 600 : 3000,
        );
    };
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [requestedFocus, legendOffset, scanId, starting, running]);
  const nodes = (data?.nodes ?? []).map((n, i) => ({ ...n, id: n.id ?? i }));
  const focus = data?.focus ?? requestedFocus;
  const node = nodes.find((n) => n.id === focus) ?? nodes[0];
  const children = nodes
    .filter((n) => n.parent === focus)
    .sort((a, b) => Number(b.bytes) - Number(a.bytes));
  const childCount = data?.childCount ?? children.length;
  const total = Number(node?.bytes ?? 0);
  const startScan = async (volume = selectedVolume) => {
    const mount = volume && volumeDetails?.find((v) => volumeKey(v) === volumeKey(volume));
    if (volume && (!inventoryReady || !mount?.mountIdentity)) return;
    const scanRoot = volume ? mount?.mount : root;
    if (!scanRoot || starting || running) return;
    if (invalid) {
      setSection('Exclusions and Protected Files');
      return;
    }
    setStarting(true);
    setError('');
    try {
      setSelectedVolume(volume);
      setData(
        await storageUsage(scanRoot, {
          conservative,
          exclusions,
          ...(mount?.mountIdentity ? { expectedRootIdentity: mount.mountIdentity } : {}),
        }),
      );
      setFocus(0);
      setSection('Disk Analyzer');
    } catch {
      setError('Could not start the scan. Check Activity for another scan.');
    } finally {
      setStarting(false);
    }
  };
  let angle = 0;
  const segments: { id: number; d: string; color: string; label: string }[] = [];
  for (const [index, child] of children.entries()) {
    if (Number(child.bytes) <= 0) continue;
    const end = angle + (Number(child.bytes) / Math.max(1, total)) * Math.PI * 2;
    segments.push({
      id: child.id,
      d: arc(angle, end, 88, 137),
      color: colors[index % colors.length]!,
      label: `${child.name}: ${formatBytes(child.bytes)}`,
    });
    let innerAngle = angle;
    for (const grandchild of nodes.filter((n) => n.parent === child.id && Number(n.bytes) > 0)) {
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
    if (node && !resultStale)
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
      <div className="storage-content">
        <div className="workspace-heading">
          <div>
            <div className="storage-view">
              <h1>{section}</h1>
              <Icon name="down" />
              <select
                aria-label="Storage view"
                title="Change storage view"
                value={section}
                onChange={(event) => setSection(event.target.value)}
              >
                {Object.entries(storageViews).map(([group, names]) => (
                  <optgroup key={group} label={group}>
                    {names.map((name) => (
                      <option key={name}>{name}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
            {(running || conservative || exclusions.length > 0) && (
              <p>
                {[
                  running ? 'Scanning ' + (data?.nodes[0]?.name ?? 'folder') : '',
                  conservative ? 'Conservative scan' : '',
                  exclusions.length ? exclusions.length + ' custom exclusions' : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
          </div>
          {analysisSection && (
            <Button
              disabled={!scopeReady || starting || running || invalid}
              onClick={() => {
                void startScan();
              }}
            >
              {selectedVolume ? 'Analyze selected volume' : 'Analyze current folder'}
            </Button>
          )}
        </div>
        {analysisSection && (
          <div className="storage-scope">
            <label htmlFor="disk-scope">Analysis scope</label>
            <select
              id="disk-scope"
              aria-label="Disk analysis scope"
              value={selectedKey}
              onChange={(event) => {
                if (!event.target.value) setSelectedVolume(undefined);
                else if (inventoryReady)
                  setSelectedVolume(
                    volumeDetails?.find((v) => volumeKey(v) === event.target.value),
                  );
              }}
            >
              <option value="">
                Current folder{root ? ' · ' + displayPath(root) : ' · unavailable'}
              </option>
              {selectedVolume && !currentMount && (
                <option value={selectedKey}>
                  {selectedVolume.label} · Not currently identified
                </option>
              )}
              {inventoryReady ? (
                <VolumeChoices volumes={volumeDetails} analysis />
              ) : currentMount && selectedVolume ? (
                <option value={selectedKey}>{selectedVolume.label} · awaiting refresh</option>
              ) : null}
            </select>
            <Button disabled={volumePhase === 'loading'} onClick={refreshVolumes}>
              Refresh volumes
            </Button>
          </div>
        )}
        {analysisSection && selectedVolume && !scopeReady && (
          <p role="status">
            Selected volume is not verified. Refresh volumes or select another scope.
          </p>
        )}
        {analysisSection &&
          section !== 'Storage Overview' &&
          section !== 'Storage History' &&
          section !== 'Exclusions and Protected Files' &&
          resultRoot &&
          data?.jobId && (
            <p className="storage-result-scope">
              Results: {displayPath(resultRoot)}
              {scopeDiffers ? ' · Previous scan, not selected target' : ''}
            </p>
          )}
        {analysisSection && resultStale && (
          <p role="status">
            {resultAvailability === 'missing'
              ? 'Volume disconnected or replaced.'
              : 'Volume identity cannot currently be verified.'}{' '}
            Results are historical; file actions are disabled.
          </p>
        )}
        {running && scanId && (
          <div className="storage-file-controls">
            <progress aria-label="Scan in progress" />
            <span>{data?.observed ?? 0} entries checked</span>
            <Button
              onClick={() => {
                void controlTask(scanId, 'Cancel').catch(() =>
                  setError('Could not cancel. Check Activity.'),
                );
              }}
            >
              Cancel scan
            </Button>
          </div>
        )}
        {statusUnavailable && <p role="alert">Storage status is unavailable. Retrying…</p>}
        {error && <p role="alert">{error}</p>}
        {analysisSection && invalid && (
          <p role="alert">
            Use up to 64 individual names of at most 255 bytes each. Remove path separators and
            relative paths.
          </p>
        )}
        {section === 'Storage Overview' ? (
          <>
            {volumePhase === 'unavailable' && <p role="alert">Volumes unavailable</p>}
            {volumePartial && (
              <p role="status">
                Some volumes are unavailable or could not be inspected. Reconnect them and refresh.
              </p>
            )}
            <VolumeOverview
              volumes={volumeDetails}
              labels={volumes}
              selected={selectedVolume}
              revision={`${data?.jobId}:${data?.state}`}
              inventoryReady={inventoryReady}
              onSelect={setSelectedVolume}
              reveal={reveal}
            />
            <section className="storage-observations-panel" aria-label="Disk analysis results">
              <header className="storage-panel-heading">
                <div>
                  <h2>{data?.nodes.length ? 'Latest disk analysis' : 'Disk analysis'}</h2>
                  {data?.nodes.length ? (
                    <p className="storage-muted">
                      {displayPath(data.nodes[0]!.path)}
                      {scopeDiffers ? ' · Previous scan, not selected target' : ''}
                    </p>
                  ) : null}
                </div>
                {data?.nodes.length ? (
                  <Button onClick={() => setSection('Disk Analyzer')}>Open disk analyzer</Button>
                ) : null}
              </header>
              {data?.nodes.length ? (
                <>
                  <ScanSummary data={data} />
                  <OverviewDistribution data={data} />
                </>
              ) : (
                <p className="storage-muted">
                  Analyze a folder or volume to see observed file categories, age and directory
                  sizes.
                </p>
              )}
            </section>
            <section className="storage-cleanup-panel" aria-label="Cleanup review">
              <header className="storage-panel-heading">
                <h2>Cleanup review</h2>
              </header>
              <p className="storage-muted">
                Cleanup scope uses the current folder and review queue, independent of disk
                analysis. Review candidates before moving anything.
              </p>
              <CleanupDashboard
                key={JSON.stringify(location)}
                location={location}
                folders={queue.filter((entry) => entry.kind === 'Directory')}
                exclusions={exclusions}
                invalid={invalid}
              />
            </section>
          </>
        ) : section === 'Disk Analyzer' ? (
          <section className="storage-detail-panel" aria-label="Disk analysis">
            {data && <ScanSummary data={data} />}
            <div className="analyzer-toolbar">
              <Button
                disabled={!node || node.parent === null}
                onClick={() => node && setFocus(node.parent ?? 0)}
              >
                Parent
              </Button>
              <span title={node ? displayPath(node.path) : undefined}>
                {node ? displayPath(node.path) : 'Choose a folder in Explorer'}
              </span>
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
                        {angle < Math.PI * 2 - 0.0001 && total > 0 && (
                          <path
                            d={arc(angle, Math.PI * 2, 88, 137)}
                            fill="var(--separator)"
                            role="img"
                            aria-label="Files here and other directories"
                          >
                            <title>Files here and other directories</title>
                          </path>
                        )}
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
                    {children.map((child, i) => (
                      <button key={child.id} onClick={() => setFocus(child.id)}>
                        <i style={{ background: colors[i % colors.length] }} />
                        <span>{child.name}</span>
                        <strong>{formatBytes(child.bytes)}</strong>
                      </button>
                    ))}
                    {childCount > 64 && (
                      <div className="directory-pagination">
                        <Button
                          disabled={legendOffset === 0}
                          onClick={() => setLegendOffset(Math.max(0, legendOffset - 64))}
                        >
                          Previous directories
                        </Button>
                        <Button
                          disabled={legendOffset + 64 >= childCount}
                          onClick={() => setLegendOffset(legendOffset + 64)}
                        >
                          More directories
                        </Button>
                      </div>
                    )}
                    <p>
                      Files directly in this directory:{' '}
                      {node.directBytes != null
                        ? formatBytes(node.directBytes)
                        : childCount <= children.length
                          ? formatBytes(
                              String(
                                Math.max(
                                  0,
                                  total - children.reduce((sum, c) => sum + Number(c.bytes), 0),
                                ),
                              ),
                            )
                          : 'Unknown'}
                    </p>
                    <p>
                      {formatCount(node.files, 'file')} · {formatCount(node.directories, 'folder')}
                    </p>
                    <p>
                      Allocated · {node.allocated == null ? 'Unknown' : formatBytes(node.allocated)}
                    </p>
                    {childCount > 64 && (
                      <p>
                        Folders {legendOffset + 1}–{Math.min(legendOffset + 64, childCount)} of{' '}
                        {childCount}. Gray includes other pages.
                      </p>
                    )}
                  </div>
                </div>
                <div className="analyzer-toolbar">
                  <Button disabled={resultStale} onClick={() => reveal(node.path)}>
                    Open in Explorer
                  </Button>
                  <Button disabled={resultStale} onClick={queueNode}>
                    Add folder to review
                  </Button>
                  <Button onClick={() => setSection('Largest Folders')}>Largest directories</Button>
                </div>
                {data && <Distribution data={data} />}
              </>
            ) : (
              <div className="empty-state">
                <Icon name="storage" />
                <h2>No scan yet</h2>
                <p>Open a folder in Explorer, then analyze it here.</p>
              </div>
            )}
          </section>
        ) : section === 'Largest Folders' ? (
          <section className="storage-detail-panel" aria-label="Folder size results">
            <p>
              Up to 128 folders by logical size. Nested totals overlap. Choose a folder to explore
              its contents.
            </p>
            <div className="storage-table-scroll">
              <table className="usage-table" aria-label="Largest folders">
                <thead>
                  <tr>
                    <th>Folder</th>
                    <th>Logical</th>
                    <th>Allocated</th>
                    <th>Files</th>
                    <th>Folders</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.largest ?? nodes.filter((n) => n.parent != null)).map((n) => (
                    <tr key={n.id}>
                      <th scope="row">
                        <button
                          onClick={() => {
                            setFocus(n.id ?? 0);
                            setSection('Disk Analyzer');
                          }}
                        >
                          {n.name}
                          <small className="scan-path">{displayPath(n.path)}</small>
                        </button>
                      </th>
                      <td>{formatBytes(n.bytes)}</td>
                      <td>{formatBytes(n.allocated)}</td>
                      <td>{n.files}</td>
                      <td>{n.directories}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!data?.largest?.length && (
              <div className="empty-state">
                <Icon name="folder" />
                <h2>No folders recorded yet</h2>
                <p>Analyze a folder or volume to see ranked directories.</p>
              </div>
            )}
          </section>
        ) : section === 'File Types and Age' ? (
          data?.jobId ? (
            <section className="storage-detail-panel" aria-label="File breakdown">
              <Distribution data={data} />
            </section>
          ) : (
            <div className="storage-detail-panel empty-state">
              <Icon name="storage" />
              <h2>Analyze a folder or volume first</h2>
            </div>
          )
        ) : ['Large Files', 'Unused Files', 'Forgotten Downloads'].includes(section) ? (
          <StorageFiles
            key={`${data?.jobId}:${section}:${resultStale}`}
            jobId={resultStale ? undefined : data?.jobId}
            mode={
              section === 'Large Files'
                ? 'large'
                : section === 'Unused Files'
                  ? 'unused'
                  : 'downloads'
            }
            revision={`${data?.files}:${data?.finished}:${data?.partial}`}
            add={add}
            reveal={reveal}
          />
        ) : section === 'Duplicate Files' ? (
          <DuplicateWorkspace key={JSON.stringify(location)} location={location} embedded />
        ) : section === 'Cleanup History' ? (
          <div className="storage-detail-panel">
            <CleanupHistory />
          </div>
        ) : section === 'Storage History' ? (
          <StorageHistory revision={`${data?.jobId}:${data?.state}`} />
        ) : section === 'Review Queue' ? (
          <section className="storage-detail-panel" aria-label="Queued references">
            <header className="storage-panel-heading">
              <h2>{formatCount(String(queue.length), 'reference')}</h2>
            </header>
            <p>
              References only. Adding or removing an item does not move or delete it. Review entries
              alone cannot establish reclaimable space.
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
          </section>
        ) : (
          <div className="storage-protection-layout">
            <section className="storage-detail-panel">
              <h2>Cleanup protection</h2>
              <p>
                Cleanup always skips hidden files, app bundles, system locations and app support
                data, including Library and AppData. Cache folders and empty directories are review
                only. These protections stay on regardless of disk analysis settings.
              </p>
            </section>
            <section className="storage-detail-panel">
              <h2>Disk analysis settings</h2>
              <p>
                Scans stay on the selected filesystem. Symbolic links, reparse points, special files
                and cloud placeholders are always skipped.
              </p>
              <label>
                <input
                  type="checkbox"
                  checked={conservative}
                  onChange={(e) => setConservative(e.target.checked)}
                />{' '}
                Skip system folders, caches, app bundles and generated dependencies
              </label>
              <p>Leave this off for a full accessible volume scan. Only metadata is requested.</p>
              <label>
                Additional file or folder names to skip
                <textarea
                  className="scan-exclusions"
                  value={excluded}
                  rows={5}
                  maxLength={16400}
                  onChange={(e) => setExcluded(e.target.value)}
                  placeholder={'node_modules\n.cache'}
                />
              </label>
              <p>
                One exact name per line, ignoring ASCII case. Applies at any depth below the
                selected root for both scans. Use up to 128 bytes per name for cleanup.
              </p>
            </section>
            <section className="storage-detail-panel">
              <h2>Latest scan exclusions</h2>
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
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
