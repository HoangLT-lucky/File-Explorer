import { ScheduledMaintenance } from './ScheduledMaintenance';
import { CloudOptimization } from './CloudOptimization';
import { Migration } from './Migration';
import { ApplicationAdvisor } from './ApplicationAdvisor';
import { NativeMaintenance } from '../cleanup/NativeMaintenance';
import { Uninstaller } from '../cleanup/Uninstaller';
import { CleanupCapacity } from '../cleanup/CleanupResults';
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
import { StorageFolders } from './StorageFolders';
import { StorageHistory } from './StorageHistory';
import { StorageTreemap } from './StorageTreemap';
import { storageColor, storageShare } from './storage-geometry';
import { useEffect, useRef, useState } from 'react';
import { useScanPreferences, cleanupExclusionsInvalid } from '../settings/scan-preferences';
import { ScanExclusionsEditor } from '../settings/ScanExclusionsEditor';
import { Button, Icon } from '@explorer/ui';
import type { BrowsePage, UsageView, ShellVolumes } from '@explorer/contracts';
import { storageUsage, controlTask } from '../gateway';
import type { NativeEntry } from './NativeDirectory';
import { formatCount, formatBytes, displayPath } from '../features/file-format';
import { materialPlatform } from '../shell/material';
import { StorageOverviewActions } from './StorageOverviewActions';
import './mac-analyzer.css';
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
  managed,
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
  managed?: ShellVolumes['managed'];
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
  const analysisSection = ![
    'Duplicate Files',
    'Review Queue',
    'Cleanup Review',
    'Recovery Planner',
    'Uninstaller',
    'Native Maintenance',
    'Scheduled Maintenance',
    'Cleanup History',
    'Storage History',
    'Storage Growth',
    'Application Advisor',
    'Migration and Archive',
    'Cloud Optimization',
  ].includes(section);
  const [data, setData] = useState<UsageView>();
  const [mode, setMode] = useState<'Sunburst' | 'Treemap'>('Sunburst');
  const mac = materialPlatform(navigator.platform) === 'mac';
  const [hovered, setHovered] = useState<number>();
  const [focused, setFocused] = useState<number>();
  const activeId = hovered ?? focused;
  const [requestedFocus, updateFocus] = useState(0);
  const [legendOffset, setLegendOffset] = useState(0);
  const setFocus = (id: number) => {
    setHovered(undefined);
    setFocused(undefined);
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
  // The outer ring represents grandchildren. Its legend entry belongs to the parent.
  const highlighted = activeId == null ? undefined : nodes.find((n) => n.id === activeId);
  const caption = highlighted ? Array.from(highlighted.name) : [];
  const activeDirectory = highlighted?.parent === focus ? activeId : highlighted?.parent;
  const highlight = (id: number) => ({
    'data-highlighted': activeId === id || undefined,
    onMouseEnter: () => setHovered(id),
    onMouseLeave: () => setHovered(undefined),
    onFocus: () => {
      setHovered(undefined);
      setFocused(id);
    },
    onBlur: () => setFocused(undefined),
  });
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
    if (
      storageShare(Number(child.bytes), total) == null ||
      Number(child.bytes) <= 0 ||
      angle >= Math.PI * 2
    )
      continue;
    const end = Math.min(Math.PI * 2, angle + (Number(child.bytes) / total) * Math.PI * 2);
    segments.push({
      id: child.id,
      d: arc(angle, end, 88, 137),
      color: storageColor(index),
      label: `${child.name}: ${formatBytes(child.bytes)}`,
    });
    let innerAngle = angle;
    for (const grandchild of nodes.filter((n) => n.parent === child.id && Number(n.bytes) > 0)) {
      const innerEnd = Math.min(end, innerAngle + (Number(grandchild.bytes) / total) * Math.PI * 2);
      if (innerEnd <= innerAngle) break;
      segments.push({
        id: grandchild.id,
        d: arc(innerAngle, innerEnd, 140, 180),
        color: storageColor(index),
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
            <h1 className="storage-title">{section}</h1>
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
              <Icon name="analyze" />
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
          section !== 'Storage Growth' &&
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
            <Icon name="gauge" />
            <span>{BigInt(data?.observed || '0').toLocaleString()} entries checked</span>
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
            <StorageOverviewActions open={setSection} reviewedCount={queue.length} />
          </>
        ) : section === 'Cloud Optimization' ? (
          <CloudOptimization
            key={JSON.stringify(location)}
            location={location}
            managed={managed ?? []}
          />
        ) : section === 'Migration and Archive' ? (
          <Migration key={JSON.stringify(location)} location={location} />
        ) : section === 'Application Advisor' ? (
          <ApplicationAdvisor />
        ) : section === 'Scheduled Maintenance' ? (
          <ScheduledMaintenance
            volumes={inventoryReady ? volumeDetails : undefined}
            refresh={refreshVolumes}
          />
        ) : section === 'Native Maintenance' ? (
          <NativeMaintenance />
        ) : section === 'Uninstaller' ? (
          <Uninstaller />
        ) : section === 'Recovery Planner' ? (
          <section className="storage-cleanup-panel" aria-label="Recovery planner">
            <CleanupDashboard
              planner
              key={JSON.stringify(location)}
              location={location}
              folders={queue.filter((entry) => entry.kind === 'Directory')}
              exclusions={exclusions}
              invalid={invalid || cleanupExclusionsInvalid(exclusions)}
            />
          </section>
        ) : section === 'Cleanup Review' ? (
          <section className="storage-cleanup-panel" aria-label="Cleanup review">
            <CleanupCapacity
              volumes={volumeDetails}
              ready={inventoryReady}
              selected={selectedVolume}
              choose={setSelectedVolume}
              refresh={refreshVolumes}
            />
            <p className="storage-muted">
              Disk selection updates capacity and analysis. Only the folder below is scanned for
              cleanup.
            </p>
            <CleanupDashboard
              key={JSON.stringify(location)}
              location={location}
              folders={queue.filter((entry) => entry.kind === 'Directory')}
              exclusions={exclusions}
              invalid={invalid || cleanupExclusionsInvalid(exclusions)}
            />
          </section>
        ) : section === 'Disk Analyzer' ? (
          <section className="storage-detail-panel disk-analysis" aria-label="Disk analysis">
            {data && <ScanSummary data={data} />}
            <div className="analyzer-toolbar">
              <Button
                disabled={!node || node.parent === null}
                onClick={() => node && setFocus(node.parent ?? 0)}
              >
                {mac && <Icon name="up" />} Parent
              </Button>
              <Button disabled={!node || node.parent == null} onClick={() => setFocus(0)}>
                {mac && <Icon name="home" />} Scan root
              </Button>
              <span
                className="analyzer-focus-path"
                title={node ? displayPath(node.path) : undefined}
              >
                <strong>
                  {node
                    ? node.parent == null
                      ? 'Analyzed folder'
                      : node.name
                    : 'No folder analyzed'}
                </strong>
                <small>{node ? displayPath(node.path) : 'Select an analysis scope'}</small>
              </span>
              <div className="analyzer-view-switch" role="group" aria-label="Chart view">
                {(['Sunburst', 'Treemap'] as const).map((m) => (
                  <Button
                    key={m}
                    aria-pressed={m === mode}
                    onClick={() => {
                      setHovered(undefined);
                      setFocused(undefined);
                      setMode(m);
                    }}
                  >
                    {m}
                  </Button>
                ))}
              </div>
            </div>
            {node ? (
              <>
                <div className="analyzer-body">
                  <div className="usage-chart">
                    {total <= 0 ? (
                      <div className="usage-empty">
                        <Icon name="storage" />
                        <strong>No observed file bytes</strong>
                        <small>Empty folders can still be opened from the directory list.</small>
                      </div>
                    ) : mode === 'Sunburst' ? (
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
                        {segments.map((segment) => (
                          <path
                            key={segment.id}
                            {...highlight(segment.id)}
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
                          {formatBytes(highlighted?.bytes ?? node.bytes)}
                        </text>
                        <text x="200" y="217" textAnchor="middle" className="chart-caption">
                          {highlighted
                            ? caption.length > 16
                              ? caption.slice(0, 15).join('') + '…'
                              : highlighted.name
                            : 'observed logical size'}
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
                        highlight={highlight}
                        largeLabels={mac}
                      />
                    )}
                  </div>
                  <div className="usage-legend">
                    <h2>
                      Directories <small>{childCount}</small>
                    </h2>
                    {children.map((child, i) => {
                      const share = storageShare(Number(child.bytes), total);
                      return (
                        <button
                          className="usage-directory-row"
                          {...highlight(child.id)}
                          data-highlighted={activeDirectory === child.id || undefined}
                          key={child.id}
                          onClick={() => setFocus(child.id)}
                        >
                          <i style={{ background: storageColor(i) }} />
                          <span className="usage-directory-label">
                            <strong title={child.name}>{child.name}</strong>
                            <span className="usage-share-track" aria-hidden="true">
                              <span
                                style={{ width: `${share ?? 0}%`, background: storageColor(i) }}
                              />
                            </span>
                          </span>
                          <span className="usage-directory-size">
                            <strong>{formatBytes(child.bytes)}</strong>
                            <small>{share == null ? '—' : `${share.toFixed(1)}%`}</small>
                          </span>
                        </button>
                      );
                    })}
                    {!children.length && (
                      <p className="storage-muted">No subdirectories observed.</p>
                    )}
                    {total > 0 && (
                      <p className="storage-muted">
                        <i className="usage-remainder-key" /> Gray represents direct files and
                        directories outside this page. Shares use the focused folder's logical size.
                      </p>
                    )}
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
                <h2>{running || starting ? 'Preparing scan' : 'No scan yet'}</h2>
                <p>
                  {running || starting
                    ? 'Results appear as entries are observed.'
                    : 'Select a folder or volume above, then start an analysis.'}
                </p>
              </div>
            )}
          </section>
        ) : section === 'Largest Folders' ? (
          <StorageFolders
            key={data?.jobId ?? 'no-scan'}
            data={data}
            folders={data?.largest ?? nodes.filter((n) => n.parent != null)}
            stale={resultStale}
            reveal={reveal}
            open={(id) => {
              setFocus(id);
              setSection('Disk Analyzer');
            }}
          />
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
        ) : section === 'Storage History' || section === 'Storage Growth' ? (
          <StorageHistory
            growth={section === 'Storage Growth'}
            revision={`${data?.jobId}:${data?.state}`}
          />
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
              <ScanExclusionsEditor
                value={excluded}
                change={setExcluded}
                label="Additional file or folder names to skip"
              />
            </section>
            <section className="storage-detail-panel">
              <h2>Latest scan exclusions</h2>
              {!data && <p>No disk analysis has been run in this session.</p>}
              {data && !Object.keys(data.exclusionReasons ?? {}).length && (
                <p>No exclusions reported yet.</p>
              )}
              <dl className="exclusion-counts">
                {Object.entries(data?.exclusionReasons ?? {}).map(([reason, count]) => (
                  <div key={reason}>
                    <dt>{reason}</dt>
                    <dd>{count} entries</dd>
                  </div>
                ))}
              </dl>
              {data && (
                <p>
                  Observed excluded file bytes: {formatBytes(data?.observedExcludedBytes)}. Excluded
                  directory contents are not traversed, so their total storage is unknown.
                </p>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
