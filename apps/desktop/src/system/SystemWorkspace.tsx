import { ActivityState } from './ActivityState';
import { activityFailure } from '../shell/activity-issue';
import {
  activityShortcut,
  escapePanel,
  focusInspector,
  returnToSelection,
} from '../shell/activity-keys';
import { useEffect, useMemo, useState, useLayoutEffect, useRef } from 'react';
import { Button, Icon, SearchField, MetricBars, SegmentedControl } from '@explorer/ui';
import type { SystemInventoryView } from '@explorer/contracts';
import { systemInventory } from '../gateway';
import { intervals, useActivityPreferences } from '../settings/activity-preferences';
import { formatBytes, formatCount } from '../features/file-format';
import './system.css';
import { ApplicationIcon } from './ApplicationIcon';
import { ProcessMonitor } from './ProcessMonitor';
import { ProcessTable, type ProcessInventory } from './ProcessTable';
import {
  appendPoint,
  observedRate,
  topProcesses,
  topHostShares,
  appendHostSample,
  emptyHostHistory,
} from './monitor-model';
import { Recommendations } from './Recommendations';
import { Overview } from './Overview';
import { hasHostReadings, type Ranking, type Observation } from './overview-model';
import { HostMemory, MemoryCounters } from './MemoryMonitor';
import { HostCpu } from './CpuMonitor';
import { HardwareCards } from './HardwareCards';
import { DiskMonitor } from './DiskMonitor';
import { useDiskMonitor, type RateHistory } from './useDiskMonitor';
import type { DiskInventory } from './disk-model';
import { ResourceDetails, type DetailMetric } from './ResourceDetails';
import { ProcessDetails } from './ProcessDetails';
import { selectProcess, updateProcess, type ProcessSelection } from './process-model';
import { useApplicationActivity } from './useApplicationActivity';
import { ApplicationActivity } from './ApplicationActivity';
import { ApplicationRow } from './ApplicationRow';
import type { Field } from './application-model';

type Inventory = Extract<SystemInventoryView, { kind: 'applications' }>['data'];
type Size = Extract<SystemInventoryView, { kind: 'applicationSize' }>['data'];
type Sample = Extract<SystemInventoryView, { kind: 'resources' }>['data'];
const APPLICATION_PAGE_SIZE = 12;
type ApplicationInspectorView = 'details' | 'activity' | 'processes';

export function ApplicationsWorkspace() {
  const applications = useRef<HTMLElement>(null);
  const [inventory, setInventory] = useState<Inventory>();
  const [revision, refresh] = useState(0);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState('');
  const [index, setIndex] = useState(0);
  const [selected, select] = useState<string>();
  const [expanded, setExpanded] = useState<string>();
  const [inspectorView, setInspectorView] = useState<ApplicationInspectorView>('details');
  const [size, setSize] = useState<{ key: string; value: Size }>();
  const [measuring, setMeasuring] = useState(false);
  const activity = useApplicationActivity(busy || measuring);
  const [observedOnly, setObservedOnly] = useState(false);
  const [sort, setSort] = useState<'name' | Field>('name');
  const sampling = activity.sampling;
  const [sizeError, setSizeError] = useState<{ key: string; message: string }>();
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const load = async (attempt: number) => {
      try {
        const result = await systemInventory('applications');
        if (result.kind !== 'applications') throw Error();
        if (alive) setInventory(result.data);
      } catch (e) {
        if (!alive) return;
        // The departing monitor may still hold the host's single inventory permit.
        if (attempt < 4 && e && typeof e === 'object' && 'code' in e && e.code === 'Busy') {
          timer = setTimeout(() => void load(attempt + 1), 150 * 2 ** attempt);
          return;
        }
        setError(activityFailure(e, 'Application inventory unavailable.'));
      }
      if (alive) setBusy(false);
    };
    void load(0);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [revision]);
  const filtered = useMemo(
    () =>
      (inventory?.applications ?? [])
        .filter(
          (app) =>
            (!scope || app.scope === scope) &&
            (!observedOnly || activity.state.groups.has(app.key)) &&
            (app.name + ' ' + app.location).toLowerCase().includes(query.toLowerCase()),
        )
        .sort((a, b) => {
          if (sort !== 'name') {
            const difference =
              (activity.state.groups.get(b.key)?.metrics[sort].total ?? -1) -
              (activity.state.groups.get(a.key)?.metrics[sort].total ?? -1);
            if (difference) return difference;
          }
          return a.name.localeCompare(b.name);
        }),
    [inventory, scope, query, observedOnly, sort, activity.state.groups],
  );
  const pageIndex = Math.min(
    index,
    Math.max(0, Math.floor((filtered.length - 1) / APPLICATION_PAGE_SIZE) * APPLICATION_PAGE_SIZE),
  );
  const app = inventory?.applications.find((a) => a.key === selected);
  const closeApplication = () => {
    returnToSelection(applications.current, '.system-app-row[aria-pressed="true"]');
    select(undefined);
    activity.select('');
  };
  const measure = async () => {
    if (!app || measuring || sampling || activity.live) return;
    const key = app.key;
    setSize(undefined);
    setSizeError(undefined);
    setMeasuring(true);
    try {
      const result = await systemInventory('applicationSize', key);
      if (result.kind === 'applicationSize') setSize({ key, value: result.data });
    } catch (e) {
      setSizeError({
        key,
        message: activityFailure(e, 'Bundle size unavailable. Try measuring again.'),
      });
    } finally {
      setMeasuring(false);
    }
  };
  return (
    <section
      ref={applications}
      className="system-workspace applications-workspace"
      aria-label="Applications inventory"
    >
      <header className="system-heading">
        <div>
          <h1>Applications</h1>
          <p>
            {inventory?.supported
              ? `${formatCount(inventory.applications.length, 'discovered application')}${inventory.complete ? '' : ' · Partial inventory'}`
              : 'Installed application inventory'}
          </p>
        </div>
        <Button
          data-activity-refresh=""
          aria-keyshortcuts={activityShortcut('R')}
          disabled={busy || measuring || sampling || activity.live}
          onClick={() => {
            setBusy(true);
            setInventory(undefined);
            setError('');
            setSize(undefined);
            activity.reset();
            setExpanded(undefined);
            setObservedOnly(false);
            if (selected) activity.select(selected);
            setSizeError(undefined);
            setIndex(0);
            refresh((n) => n + 1);
          }}
        >
          <Icon name="refresh" />
          Refresh
        </Button>
      </header>
      {error && (
        <ActivityState
          kind="error"
          title={error}
          detail="Refresh to try reading application locations again."
        />
      )}
      {busy && <ActivityState kind="loading" title="Reading application locations…" />}
      {inventory && !inventory.supported ? (
        <ActivityState
          kind="unavailable"
          title="Inventory unavailable on this platform"
          detail="Native application discovery is not yet supported here."
        />
      ) : inventory && !inventory.applications.length ? (
        <ActivityState
          kind={inventory.complete ? 'empty' : 'unavailable'}
          title={
            inventory.complete ? 'No applications found.' : 'Application inventory incomplete.'
          }
          detail={
            inventory.complete
              ? 'No apps were found in the inspected locations.'
              : 'No apps could be listed. Some locations could not be checked. Refresh to try again.'
          }
        />
      ) : (
        inventory && (
          <>
            <div className="system-toolbar">
              <SearchField
                aria-keyshortcuts={activityShortcut('F')}
                label="Filter applications"
                placeholder="Find an application"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setIndex(0);
                }}
              />
              <select
                aria-label="Application location"
                value={scope}
                onChange={(e) => {
                  setScope(e.target.value);
                  setIndex(0);
                }}
              >
                <option value="">All locations</option>
                <option value="Local">Local applications</option>
                <option value="System">System applications</option>
                <option value="User">User applications</option>
              </select>
              <select
                aria-label="Sort applications by"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value as typeof sort);
                  setIndex(0);
                }}
              >
                <option value="name">Name</option>
                <option value="cpuPercent">CPU usage</option>
                <option value="residentBytes">Resident RAM</option>
                <option value="readBytesPerSecond">Disk read</option>
                <option value="writeBytesPerSecond">Disk write</option>
              </select>
              <label className="process-check">
                <input
                  type="checkbox"
                  disabled={!activity.state.inventory?.supported && !observedOnly}
                  checked={observedOnly}
                  onChange={(e) => {
                    setObservedOnly(e.target.checked);
                    setIndex(0);
                  }}
                />{' '}
                Observed only
              </label>
            </div>
            <div className="application-monitor-bar">
              <div>
                <strong>
                  {activity.state.inventory?.supported
                    ? formatCount(
                        inventory.applications.filter((a) => activity.state.groups.has(a.key))
                          .length,
                        'observed application',
                      )
                    : 'Application activity'}
                </strong>
                <small>
                  {activity.live ? 'Live · ' : ''}
                  {activity.state.inventory?.supported &&
                    !activity.state.inventory.complete &&
                    'Partial system sample · '}
                  {activity.state.inventory &&
                    !activity.state.inventory.supported &&
                    'Process activity unavailable · '}
                  {activity.state.at
                    ? `Sampled ${new Date(activity.state.at).toLocaleTimeString()}`
                    : 'Sampling is off by default'}
                </small>
              </div>
              <Button
                disabled={sampling || measuring || busy || activity.live}
                onClick={() => {
                  if (app) setInspectorView('activity');
                  activity.refresh();
                }}
              >
                <Icon name="activity" />
                {sampling ? 'Sampling…' : 'Check activity'}
              </Button>
              <Button
                disabled={sampling || measuring || busy}
                onClick={() => {
                  if (app && !activity.live) setInspectorView('activity');
                  activity.toggle();
                }}
              >
                <Icon name={activity.live ? 'pause' : 'play'} />
                {activity.live ? 'Pause live' : 'Start live'}
              </Button>
            </div>
            {activity.error && (
              <p role="alert" className="system-notice">
                {activity.error}
                {activity.state.inventory && ' · Last successful sample retained.'}
              </p>
            )}
            <div className="system-layout">
              <div className="system-list">
                <div className="system-list-heading">
                  <span>Application</span>
                  <span>
                    {activity.state.inventory?.supported
                      ? `Location · ${sort === 'name' ? 'CPU' : sort === 'cpuPercent' ? 'CPU' : sort === 'residentBytes' ? 'Resident RAM' : sort === 'readBytesPerSecond' ? 'Disk read' : 'Disk write'}`
                      : 'Location'}
                  </span>
                </div>
                {filtered.slice(pageIndex, pageIndex + APPLICATION_PAGE_SIZE).map((a) => (
                  <ApplicationRow
                    key={a.key}
                    app={a}
                    field={sort === 'name' ? 'cpuPercent' : sort}
                    inventory={activity.state.inventory}
                    group={activity.state.groups.get(a.key)}
                    selected={selected === a.key}
                    expanded={expanded === a.key}
                    onExpand={() => setExpanded(expanded === a.key ? undefined : a.key)}
                    onSelect={(keyboard) => {
                      if (keyboard)
                        requestAnimationFrame(() =>
                          focusInspector(
                            applications.current?.querySelector<HTMLElement>(
                              '.system-inspector[tabindex]',
                            ) ?? null,
                          ),
                        );
                      if (selected === a.key) return;
                      select(a.key);
                      setInspectorView(activity.state.inventory ? 'activity' : 'details');
                      activity.select(a.key);
                      setSizeError(undefined);
                    }}
                  />
                ))}
                {!filtered.length ? (
                  <div className="system-notice">
                    <p role="status">No matching applications.</p>
                    <Button
                      onClick={() => {
                        setQuery('');
                        setScope('');
                        setObservedOnly(false);
                        setIndex(0);
                        applications.current
                          ?.querySelector<HTMLInputElement>('input[type="search"]')
                          ?.focus();
                      }}
                    >
                      Clear filters
                    </Button>
                  </div>
                ) : (
                  <footer className="system-pages">
                    <span>
                      {filtered.length ? pageIndex + 1 : 0}–
                      {Math.min(pageIndex + APPLICATION_PAGE_SIZE, filtered.length)} of{' '}
                      {filtered.length}
                    </span>
                    <Button
                      disabled={!pageIndex}
                      onClick={() => setIndex(pageIndex - APPLICATION_PAGE_SIZE)}
                    >
                      <Icon name="back" />
                      Previous
                    </Button>
                    <Button
                      disabled={pageIndex + APPLICATION_PAGE_SIZE >= filtered.length}
                      onClick={() => setIndex(pageIndex + APPLICATION_PAGE_SIZE)}
                    >
                      Next
                      <Icon name="forward" />
                    </Button>
                  </footer>
                )}
              </div>
              <aside
                className="system-inspector"
                aria-label="Application details"
                tabIndex={app ? -1 : undefined}
                aria-describedby={app ? 'activity-app-name' : undefined}
                onKeyDown={(e) => {
                  if (app) escapePanel(e, closeApplication);
                }}
              >
                {app ? (
                  <>
                    <div className="application-inspector-header">
                      <ApplicationIcon appKey={app.key} large />
                      <h2 id="activity-app-name">{app.name}</h2>
                      <Button
                        aria-label="Close application details"
                        aria-keyshortcuts="Escape"
                        onClick={closeApplication}
                      >
                        <Icon name="close" />
                      </Button>
                    </div>
                    <SegmentedControl<ApplicationInspectorView>
                      label="Application inspector view"
                      options={[
                        { value: 'details', label: 'Details' },
                        { value: 'activity', label: 'Activity' },
                        { value: 'processes', label: 'Processes' },
                      ]}
                      value={inspectorView}
                      onChange={setInspectorView}
                    />
                    {inspectorView === 'details' && (
                      <>
                        <dl>
                          <dt>Location</dt>
                          <dd>{app.location}</dd>
                          <dt>Installation scope</dt>
                          <dd>
                            {app.scope === 'System' ? 'System · OS-managed location' : app.scope}
                          </dd>
                          <dt>Bundle logical size</dt>
                          <dd>
                            {size?.key === app.key
                              ? formatBytes(size.value.logicalBytes)
                              : 'Not measured'}
                          </dd>
                        </dl>
                        {size?.key === app.key && (
                          <p>
                            {size.value.files.toLocaleString()} files ·{' '}
                            {size.value.complete ? 'Complete traversal' : 'Partial measurement'}
                          </p>
                        )}
                        {sizeError?.key === app.key && <p role="alert">{sizeError.message}</p>}
                        <Button
                          disabled={measuring || busy || sampling || activity.live}
                          onClick={() => void measure()}
                        >
                          <Icon name="analyze" />
                          {measuring ? 'Measuring…' : 'Measure bundle size'}
                        </Button>
                        <p>
                          Logical file bytes, not reclaimable space. Links are skipped. App data and
                          caches outside the bundle are not counted.
                        </p>
                      </>
                    )}
                    {inspectorView === 'activity' && (
                      <div className="system-activity">
                        {activity.live && (
                          <p>
                            Live · every 5 seconds after each sample. Pause live to measure bundle
                            size.
                          </p>
                        )}
                        <ApplicationActivity
                          key={app.key}
                          state={activity.state}
                          appKey={app.key}
                        />
                      </div>
                    )}
                    {inspectorView === 'processes' && (
                      <div className="application-processes">
                        {activity.state.inventory?.supported ? (
                          <ProcessTable inventory={activity.state.inventory} appKey={app.key} />
                        ) : (
                          <p>
                            {activity.state.inventory
                              ? 'Process activity is unavailable on this platform.'
                              : 'Check activity to view matched processes.'}
                          </p>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="system-empty">
                    <Icon name="inspect" />
                    <h2>Select an application</h2>
                    <p>View its location and measure bundle size.</p>
                  </div>
                )}
              </aside>
            </div>
            <p className="system-footnote">
              Only accessible processes inside discovered bundles are matched. Discovery covers
              standard macOS application folders and one nested folder level.
            </p>
          </>
        )
      )}
    </section>
  );
}

const percent = (value: number) => `${value.toFixed(1)}%`;
const bytes = (value: number) => formatBytes(String(Math.round(value)));

export function SystemMonitorWorkspace({
  processesOnly = false,
  inventory,
}: {
  processesOnly?: boolean;
  inventory?: DiskInventory;
}) {
  const container = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (container.current) container.current.scrollTop = 0;
  }, [processesOnly]);
  const [sample, setSample] = useState<Sample>();
  const [last, setLast] = useState<Date>();
  const [error, setError] = useState('');
  const [paused, setPaused] = useState(false);
  const [awaitingRefresh, setAwaitingRefresh] = useState(false);
  const {
    preferences: { intervalMs, background },
    update,
    failed: saveFailed,
  } = useActivityPreferences();
  const previousInterval = useRef(intervalMs);
  const [history, setHistory] = useState(emptyHostHistory);
  const [diskKey, setDiskKey] = useState<string>();
  const [diskHistory, setDiskHistory] = useState<RateHistory>({ read: [], write: [] });
  const [processes, setProcesses] = useState<ProcessInventory>();
  const [processError, setProcessError] = useState('');
  const activeSample = useRef<Promise<void> | null>(null);
  const sampleNow = useRef<() => void>(null);
  const [sampling, setSampling] = useState(false);
  const processSection = useRef<HTMLElement>(null);
  const [processTime, setProcessTime] = useState<Date>();
  const [processCores, setProcessCores] = useState<number>();
  const [selectedProcess, setSelectedProcess] = useState<ProcessSelection>();
  const [ranking, setRanking] = useState<Ranking | 'hostShare'>('cpuPercent');
  const breakHistory = () => {
    const at = Date.now();
    setHistory((old) => appendHostSample(old, at));
    setSelectedProcess((old) => updateProcess(old, at));
    setDiskHistory((old) => ({
      read: appendPoint(old.read, at, null),
      write: appendPoint(old.write, at, null),
    }));
  };
  const cpuCard = useRef<HTMLElement>(null);
  const thermalCard = useRef<HTMLElement>(null);
  const showDetails = useRef<(metric: DetailMetric) => void>(null);
  const reviewAppRam = useRef<() => void>(null);
  const processRanking = useRef<HTMLSelectElement>(null);
  const review = (metric: Observation['metric']) => {
    if (metric === 'memory') return showDetails.current?.('memory');
    let target = metric === 'thermal' ? thermalCard.current : cpuCard.current;
    if (
      metric === 'cpu' &&
      !processError &&
      processes?.supported &&
      processes.processes.some((p) => p.cpuPercent != null)
    ) {
      setRanking('cpuPercent');
      target = processRanking.current;
    }
    target?.focus({ preventScroll: true });
    target?.scrollIntoView?.({ block: 'center' });
  };
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    if (previousInterval.current !== intervalMs && !paused) breakHistory();
    previousInterval.current = intervalMs;
    const visible = () => document.visibilityState !== 'hidden';
    let interruptions = 0;
    const read = async () => {
      const cycle = interruptions;
      let sampledCores: number | undefined;
      const current = () => alive && cycle === interruptions && (visible() || background);
      if (visible() || background) {
        try {
          const result = await systemInventory('resources');
          if (result.kind !== 'resources' || !hasHostReadings(result.data)) throw Error();
          if (current()) {
            const at = Date.now();
            sampledCores = result.data.corePercent?.length;
            setSample(result.data);
            // Pin the initial device. A replacement with the same display name needs a new selection.
            setDiskKey((currentKey) => currentKey ?? result.data.diskDevices?.[0]?.id);
            setLast(new Date(at));
            setError('');
            setHistory((old) => appendHostSample(old, at, result.data));
          }
        } catch (e) {
          if (current()) {
            const at = Date.now();
            setError(activityFailure(e, 'System readings unavailable.'));
            setHistory((old) => appendHostSample(old, at));
          }
        }
        if (current() && visible()) {
          try {
            const result = await systemInventory('processes');
            if (result.kind !== 'processes') throw Error();
            if (current()) {
              const at = Date.now();
              setProcessCores(result.data.supported ? sampledCores : undefined);
              setProcesses(result.data);
              setProcessTime(result.data.supported ? new Date(at) : undefined);
              setSelectedProcess((old) => updateProcess(old, at, result.data));
              setProcessError('');
              setDiskHistory((old) => ({
                read: appendPoint(
                  old.read,
                  at,
                  observedRate(result.data, 'readBytesPerSecond').value,
                ),
                write: appendPoint(
                  old.write,
                  at,
                  observedRate(result.data, 'writeBytesPerSecond').value,
                ),
              }));
            }
          } catch (e) {
            if (current()) {
              const at = Date.now();
              setProcessError(activityFailure(e, 'Process sample unavailable.'));
              // A stale process row must not offer commands or an old identity for inspection.
              setProcesses(undefined);
              setSelectedProcess((old) => updateProcess(old, at));
              setDiskHistory((old) => ({
                read: appendPoint(old.read, at, null),
                write: appendPoint(old.write, at, null),
              }));
            }
          }
        }
      }
      if (current() && visible()) setAwaitingRefresh(false);
    };
    const schedule = () => {
      clearTimeout(timer);
      if (!alive || paused) return;
      if (visible()) timer = setTimeout(tick, intervalMs);
      else if (background) timer = setTimeout(tick, 10000);
    };
    const tick = () => {
      if (!alive || activeSample.current || (!visible() && !background)) return;
      clearTimeout(timer);
      setSampling(true);
      activeSample.current = read().finally(() => {
        activeSample.current = null;
        setSampling(false);
        schedule();
      });
    };
    const interrupt = () => {
      if (paused && !activeSample.current) return;
      if (!visible() || background) {
        interruptions++;
        breakHistory();
        setAwaitingRefresh(true);
      }
      if (!activeSample.current) {
        if (background && visible() && !paused) tick();
        else schedule();
      }
    };
    document.addEventListener('visibilitychange', interrupt);
    sampleNow.current = tick;
    // A pause, resume or interval change can retire an effect during native I/O.
    // Wait for that read to release its inventory slot before starting another.
    if (!paused) {
      const start = () => {
        if (visible()) tick();
        else schedule();
      };
      if (activeSample.current) void activeSample.current.then(start);
      else start();
    }
    return () => {
      alive = false;
      sampleNow.current = null;
      document.removeEventListener('visibilitychange', interrupt);
      clearTimeout(timer);
    };
  }, [paused, intervalMs, background]);

  const hasAppRam =
    !processesOnly &&
    !awaitingRefresh &&
    !processError &&
    processes?.supported &&
    processes.processes.some((p) => p.appKey && p.appName && p.residentBytes != null);
  const disk = useDiskMonitor({
    sample,
    history,
    selected: diskKey,
    select: setDiskKey,
    inventory,
    processes: processesOnly ? undefined : processes,
    processHistory: diskHistory,
  });
  const cores =
    !error && !processError && !awaitingRefresh && processCores === sample?.corePercent?.length
      ? processCores
      : undefined;
  const cpuRank = ranking !== 'residentBytes';
  const rank = useMemo(
    () =>
      processesOnly
        ? []
        : ranking === 'hostShare'
          ? topHostShares(processes, cores)
          : topProcesses(processes, ranking),
    [processesOnly, processes, ranking, cores],
  );
  const timestamp = processesOnly ? processTime : last;
  const failed = processError || (!processesOnly && error);
  const unsupported = processesOnly && processes && !processes.supported;
  const status = paused
    ? 'Sampling paused'
    : awaitingRefresh
      ? 'Waiting for fresh readings…'
      : unsupported
        ? 'Process sampling unavailable'
        : failed
          ? timestamp
            ? 'Last successful sample'
            : 'Sample unavailable'
          : timestamp
            ? 'Live sampling'
            : 'Waiting for native sample…';

  return (
    <section
      ref={container}
      className="system-workspace monitor-workspace"
      aria-label={processesOnly ? 'Processes' : 'System monitor'}
    >
      <header className="system-heading monitor-heading">
        <div>
          <h1>{processesOnly ? 'Processes' : 'System Overview'}</h1>
          <p>
            <span
              role="status"
              className="monitor-status"
              data-state={
                paused
                  ? 'paused'
                  : awaitingRefresh
                    ? 'waiting'
                    : failed || unsupported
                      ? 'error'
                      : timestamp
                        ? 'live'
                        : 'waiting'
              }
            >
              <i />
              {status}
            </span>
            {timestamp && (
              <span className="monitor-timestamp"> · {timestamp.toLocaleTimeString()}</span>
            )}
          </p>
        </div>
        {saveFailed && <p role="alert">The sampling interval could not be saved.</p>}
        <div className="monitor-sampling-controls">
          <label>
            Update every{' '}
            <select
              aria-label="Sampling interval"
              value={intervalMs}
              onChange={(e) => {
                update({ intervalMs: Number(e.target.value) });
              }}
            >
              {intervals.map((ms) => (
                <option key={ms} value={ms}>
                  {ms / 1000} sec
                </option>
              ))}
            </select>
          </label>
          {processError && !processTime && (
            <Button
              data-activity-refresh=""
              aria-keyshortcuts={activityShortcut('R')}
              disabled={sampling}
              onClick={() => sampleNow.current?.()}
            >
              <Icon name="refresh" />
              {sampling ? 'Retrying…' : 'Retry sample'}
            </Button>
          )}
          <Button
            onClick={() => {
              if (paused) setAwaitingRefresh(true);
              else breakHistory();
              setPaused(!paused);
            }}
          >
            <Icon name={paused ? 'play' : 'pause'} />
            {paused ? 'Resume' : 'Pause'}
          </Button>
        </div>
      </header>
      {!processesOnly && error && (
        <ActivityState
          kind="error"
          title={error}
          detail={
            sample
              ? 'Showing the last successful host sample.'
              : 'System readings could not be collected.'
          }
        />
      )}
      {!processesOnly && (
        <>
          <Overview
            reviewAppRam={reviewAppRam}
            sample={awaitingRefresh ? undefined : sample}
            history={history}
            intervalMs={intervalMs}
            paused={paused}
            hostFailed={!!error}
            processes={awaitingRefresh ? undefined : processes}
            processFailed={!!processError}
            onReview={review}
          />
          {!paused && !awaitingRefresh && !error && sample && (
            <Recommendations
              history={history}
              interval={intervalMs}
              disk={disk}
              review={(item) => {
                if (item.metric === 'disk') {
                  disk.select(item.volume);
                  showDetails.current?.('disk');
                } else if (item.metric === 'swap') showDetails.current?.('memory');
                else review(item.metric);
              }}
            />
          )}
          <div className="monitor-metrics">
            <HostCpu
              sample={sample}
              history={history}
              ref={cpuCard}
              onDetails={() => showDetails.current?.('cpu')}
            />
            <HostMemory
              sample={sample}
              history={history}
              onDetails={() => showDetails.current?.('memory')}
            />
            <DiskMonitor view={disk} onDetails={() => showDetails.current?.('disk')} />
          </div>
          <HardwareCards
            thermalRef={thermalCard}
            sample={sample ?? (error || paused ? {} : undefined)}
            history={history}
          />
          <ResourceDetails
            disk={disk}
            showDetails={showDetails}
            sample={sample}
            history={history}
          />
          <div className="monitor-analysis">
            <MemoryCounters
              sample={sample}
              onApps={hasAppRam ? () => reviewAppRam.current?.() : undefined}
            />
            <article
              className="monitor-card monitor-detail"
              data-metric={cpuRank ? 'cpu' : 'memory'}
            >
              <div className="monitor-detail-heading">
                <h2>Top processes</h2>
                <select
                  ref={processRanking}
                  aria-label="Rank processes by"
                  value={ranking}
                  onChange={(e) => setRanking(e.target.value as typeof ranking)}
                >
                  <option value="cpuPercent">CPU · one core</option>
                  <option value="hostShare" disabled={!cores}>
                    CPU · host share
                  </option>
                  <option value="residentBytes">Resident RAM</option>
                </select>
              </div>
              {rank.length ? (
                <MetricBars
                  label="Top observed processes"
                  maximum={ranking === 'hostShare' ? 100 : undefined}
                  rows={rank.map(({ process, value }) => ({
                    id: String(process.pid),
                    label: process.name,
                    detail: `PID ${process.pid}`,
                    value,
                    tone: cpuRank ? 'cpu' : 'memory',
                  }))}
                  format={cpuRank ? percent : bytes}
                />
              ) : (
                <div className="ui-chart-empty">
                  {!processes && !processError && !paused
                    ? 'Waiting for process metrics…'
                    : 'No process metrics available'}
                </div>
              )}
              <p className="system-footnote">
                {ranking === 'hostShare'
                  ? cores
                    ? 'Estimated host share divides process CPU by ' +
                      cores +
                      ' logical CPUs. The host and process samples are taken separately.'
                    : 'A current logical CPU count and process sample are required.'
                  : cpuRank
                    ? '100% equals one logical CPU. A process using several cores can exceed 100%.'
                    : 'Resident RAM may include shared pages. Values are not additive.'}
              </p>
            </article>
          </div>
        </>
      )}
      <section
        ref={processSection}
        className="system-process-section"
        aria-label="Process activity"
      >
        {!processesOnly && (
          <div className="system-process-heading">
            <h2>Process activity</h2>
            {processTime && <small>Sampled {processTime.toLocaleTimeString()}</small>}
          </div>
        )}
        {processError && (
          <ActivityState
            kind="error"
            title={processError}
            detail="Process details and actions are unavailable until a fresh sample succeeds."
          />
        )}
        {/* Keep filters and pending command feedback mounted through a failed refresh. */}
        {processes || processTime ? (
          <div
            className={
              selectedProcess && processes ? 'process-split has-inspector' : 'process-split'
            }
          >
            <ProcessMonitor
              inventory={processes}
              selected={
                selectedProcess?.status === 'observed' || selectedProcess?.status === 'gap'
                  ? selectedProcess.last
                  : undefined
              }
              sampling={sampling}
              onSample={() => sampleNow.current?.()}
              focusDetails={() =>
                requestAnimationFrame(() => {
                  focusInspector(
                    processSection.current?.querySelector<HTMLElement>('.process-inspector') ??
                      null,
                  );
                })
              }
              onSelect={(p) =>
                setSelectedProcess((old) =>
                  old?.status === 'observed' &&
                  p.instanceId &&
                  p.instanceId === old.last.instanceId &&
                  p.pid === old.last.pid
                    ? old
                    : selectProcess(p, processTime?.getTime() ?? Date.now()),
                )
              }
            />
            {selectedProcess && processes && (
              <ProcessDetails
                key={
                  selectedProcess.last.pid + ':' + (selectedProcess.last.instanceId ?? 'snapshot')
                }
                selection={selectedProcess}
                onClose={() => {
                  returnToSelection(
                    processSection.current,
                    '.process-name-button[aria-pressed="true"]',
                  );
                  setSelectedProcess(undefined);
                }}
              />
            )}
          </div>
        ) : (
          !processError &&
          (paused && !sampling ? (
            <ActivityState
              title="Sampling paused before the first process reading."
              detail="Resume monitoring to collect a sample."
            />
          ) : (
            <ActivityState kind="loading" title="Waiting for process sample…" />
          ))
        )}
      </section>
      <p className="system-footnote">
        Last 60 samples per chart, in memory · Sampling every {intervalMs / 1000} seconds after each
        cycle while visible.{' '}
        {background && 'While hidden, only host readings update every 10 seconds. '}Disk rates cover
        observed accessible processes, not whole-drive activity.
      </p>
    </section>
  );
}
