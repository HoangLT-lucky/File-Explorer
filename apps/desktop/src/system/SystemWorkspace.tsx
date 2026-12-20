import { useEffect, useMemo, useState } from 'react';
import { Button, Icon, SearchField, TrendChart, MetricBars, type ChartPoint } from '@explorer/ui';
import { type SystemInventoryView, errorMessage } from '@explorer/contracts';
import { systemInventory } from '../gateway';
import { formatBytes } from '../features/file-format';
import './system.css';
import { ProcessTable, type ProcessInventory } from './ProcessTable';
import {
  appendPoint,
  numberValue,
  observedRate,
  topProcesses,
  appendHostSample,
  emptyHostHistory,
} from './monitor-model';
import { HardwareCards } from './HardwareCards';
import { ResourceDetails } from './ResourceDetails';
import { ProcessDetails } from './ProcessDetails';
import { selectProcess, updateProcess, type ProcessSelection } from './process-model';

type Inventory = Extract<SystemInventoryView, { kind: 'applications' }>['data'];
type Size = Extract<SystemInventoryView, { kind: 'applicationSize' }>['data'];
type Sample = Extract<SystemInventoryView, { kind: 'resources' }>['data'];

export function ApplicationsWorkspace() {
  const [inventory, setInventory] = useState<Inventory>();
  const [revision, refresh] = useState(0);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState('');
  const [index, setIndex] = useState(0);
  const [selected, select] = useState<string>();
  const [size, setSize] = useState<{ key: string; value: Size }>();
  const [measuring, setMeasuring] = useState(false);
  const [activity, setActivity] = useState<ProcessInventory>();
  const [sampling, setSampling] = useState(false);
  const [activityError, setActivityError] = useState('');
  const [activityTime, setActivityTime] = useState<Date>();
  const refreshActivity = async () => {
    setSampling(true);
    setActivityError('');
    try {
      const result = await systemInventory('processes');
      if (result.kind === 'processes') {
        setActivity(result.data);
        setActivityTime(new Date());
      }
    } catch (e) {
      setActivityError(errorMessage(e));
    } finally {
      setSampling(false);
    }
  };
  const [sizeError, setSizeError] = useState<{ key: string; message: string }>();
  useEffect(() => {
    let alive = true;
    void systemInventory('applications')
      .then((result) => {
        if (alive && result.kind === 'applications') setInventory(result.data);
      })
      .catch((e) => {
        if (alive) setError(errorMessage(e));
      })
      .finally(() => {
        if (alive) setBusy(false);
      });
    return () => {
      alive = false;
    };
  }, [revision]);
  const filtered = useMemo(
    () =>
      (inventory?.applications ?? []).filter(
        (app) =>
          (!scope || app.scope === scope) &&
          (app.name + ' ' + app.location).toLowerCase().includes(query.toLowerCase()),
      ),
    [inventory, scope, query],
  );
  const app = inventory?.applications.find((a) => a.key === selected);
  const measure = async () => {
    if (!app || measuring) return;
    const key = app.key;
    setSize(undefined);
    setSizeError(undefined);
    setMeasuring(true);
    try {
      const result = await systemInventory('applicationSize', key);
      if (result.kind === 'applicationSize') setSize({ key, value: result.data });
    } catch (e) {
      setSizeError({ key, message: errorMessage(e) });
    } finally {
      setMeasuring(false);
    }
  };
  return (
    <section className="system-workspace" aria-label="Applications inventory">
      <header className="system-heading">
        <div>
          <h1>Applications</h1>
          <p>
            {inventory?.supported
              ? `${inventory.applications.length} discovered applications${inventory.complete ? '' : ' · Partial inventory'}`
              : 'Installed application inventory'}
          </p>
        </div>
        <Button
          disabled={busy || measuring || sampling}
          onClick={() => {
            setBusy(true);
            setError('');
            setSize(undefined);
            setActivity(undefined);
            setActivityTime(undefined);
            setActivityError('');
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
        <p role="alert" className="system-notice">
          {error}
        </p>
      )}
      {busy && <p role="status">Reading application locations…</p>}
      {inventory && !inventory.supported ? (
        <div className="system-empty">
          <Icon name="app" />
          <h2>Inventory unavailable on this platform</h2>
          <p>Native application discovery is not yet supported here.</p>
        </div>
      ) : (
        inventory && (
          <>
            <div className="system-toolbar">
              <SearchField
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
            </div>
            <div className="system-layout">
              <div className="system-list">
                <div className="system-list-heading">
                  <span>Application</span>
                  <span>Location</span>
                </div>
                {filtered.slice(index, index + 50).map((a) => (
                  <button
                    key={a.key}
                    className="system-app-row"
                    aria-pressed={selected === a.key}
                    onClick={() => {
                      select(a.key);
                      setSizeError(undefined);
                    }}
                  >
                    <span className="system-app-icon">
                      <Icon name="app" />
                    </span>
                    <span className="system-app-name">
                      <strong>{a.name}</strong>
                      <small title={a.location}>{a.location}</small>
                    </span>
                    <span className="system-scope">{a.scope}</span>
                  </button>
                ))}
                {!filtered.length && <p className="system-notice">No matching applications.</p>}
                <footer className="system-pages">
                  <span>
                    {filtered.length ? index + 1 : 0}–{Math.min(index + 50, filtered.length)} of{' '}
                    {filtered.length}
                  </span>
                  <Button disabled={!index} onClick={() => setIndex((n) => n - 50)}>
                    <Icon name="back" />
                    Previous
                  </Button>
                  <Button
                    disabled={index + 50 >= filtered.length}
                    onClick={() => setIndex((n) => n + 50)}
                  >
                    Next
                    <Icon name="forward" />
                  </Button>
                </footer>
              </div>
              <aside className="system-inspector" aria-label="Application details">
                {app ? (
                  <>
                    <span className="system-app-icon large">
                      <Icon name="app" />
                    </span>
                    <h2>{app.name}</h2>
                    <dl>
                      <dt>Location</dt>
                      <dd>{app.location}</dd>
                      <dt>Installation scope</dt>
                      <dd>{app.scope === 'System' ? 'System · OS-managed location' : app.scope}</dd>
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
                    <Button disabled={measuring || busy || sampling} onClick={() => void measure()}>
                      <Icon name="analyze" />
                      {measuring ? 'Measuring…' : 'Measure bundle size'}
                    </Button>
                    <p>
                      Logical file bytes, not reclaimable space. Links are skipped. App data and
                      caches outside the bundle are not counted.
                    </p>
                    <div className="system-activity">
                      <h3>Running processes</h3>
                      <Button
                        disabled={sampling || measuring || busy}
                        onClick={() => void refreshActivity()}
                      >
                        <Icon name="activity" />
                        {sampling ? 'Sampling…' : 'Check activity'}
                      </Button>
                      {activityError && <p role="alert">{activityError}</p>}
                      {activityTime && <p>Sampled {activityTime.toLocaleTimeString()}</p>}
                      {activity && <ProcessTable inventory={activity} appKey={app.key} />}
                    </div>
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
              Scans standard macOS application folders and one nested folder level. Apps installed
              elsewhere may not appear.
            </p>
          </>
        )
      )}
    </section>
  );
}

const percent = (value: number) => `${value.toFixed(1)}%`;
const bytes = (value: number) => formatBytes(String(Math.round(value)));
const rate = (value: number | null) => (value == null ? 'Unavailable' : bytes(value) + '/s');

type DiskHistory = { read: ChartPoint[]; write: ChartPoint[] };

export function SystemMonitorWorkspace() {
  const [sample, setSample] = useState<Sample>();
  const [last, setLast] = useState<Date>();
  const [error, setError] = useState('');
  const [paused, setPaused] = useState(false);
  const [intervalMs, setIntervalMs] = useState(3000);
  const [history, setHistory] = useState(emptyHostHistory);
  const [diskHistory, setDiskHistory] = useState<DiskHistory>({ read: [], write: [] });
  const [processes, setProcesses] = useState<ProcessInventory>();
  const [processError, setProcessError] = useState('');
  const [processTime, setProcessTime] = useState<Date>();
  const [selectedProcess, setSelectedProcess] = useState<ProcessSelection>();
  const [ranking, setRanking] = useState<'cpuPercent' | 'residentBytes'>('cpuPercent');
  useEffect(() => {
    if (paused) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const visible = () => document.visibilityState !== 'hidden';
    const tick = async () => {
      if (visible()) {
        try {
          const result = await systemInventory('resources');
          if (alive && result.kind === 'resources') {
            const at = Date.now();
            setSample(result.data);
            setLast(new Date(at));
            setError('');
            setHistory((old) => appendHostSample(old, at, result.data));
          }
        } catch (e) {
          if (alive) {
            const at = Date.now();
            setError(errorMessage(e));
            setHistory((old) => appendHostSample(old, at));
          }
        }
        if (alive && visible()) {
          try {
            const result = await systemInventory('processes');
            if (alive && result.kind === 'processes') {
              const at = Date.now();
              setProcesses(result.data);
              setProcessTime(new Date(at));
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
            if (alive) {
              const at = Date.now();
              setProcessError(errorMessage(e));
              setSelectedProcess((old) => updateProcess(old, at));
              setDiskHistory((old) => ({
                read: appendPoint(old.read, at, null),
                write: appendPoint(old.write, at, null),
              }));
            }
          }
        }
      }
      if (alive) timer = setTimeout(() => void tick(), intervalMs);
    };
    void tick();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [paused, intervalMs]);

  const cpu = numberValue(sample?.cpuPercent);
  const ram = numberValue(sample?.memoryTotal);
  const available = numberValue(sample?.memoryAvailable);
  const free = numberValue(sample?.memoryFree);
  const active = numberValue(sample?.memoryActive);
  const memory = [
    { label: 'Available memory', value: available },
    { label: 'Active pages', value: numberValue(sample?.memoryActive) },
    { label: 'Inactive pages', value: numberValue(sample?.memoryInactive) },
    { label: 'Wired pages', value: numberValue(sample?.memoryWired) },
    { label: 'Compressed physical pages', value: numberValue(sample?.memoryCompressed) },
    { label: 'Free pages', value: free },
  ].filter((row) => row.value != null);
  const read = observedRate(processes, 'readBytesPerSecond');
  const write = observedRate(processes, 'writeBytesPerSecond');
  const rank = useMemo(() => topProcesses(processes, ranking), [processes, ranking]);
  const status = paused
    ? 'Sampling paused'
    : error || processError
      ? 'Last successful sample'
      : last
        ? 'Live sampling'
        : 'Waiting for native sample…';

  return (
    <section className="system-workspace monitor-workspace" aria-label="System monitor">
      <header className="system-heading monitor-heading">
        <div>
          <h1>System Monitor</h1>
          <p>
            <span
              className="monitor-status"
              data-state={
                paused ? 'paused' : error || processError ? 'error' : last ? 'live' : 'waiting'
              }
            >
              <i />
              {status}
            </span>
            {last && <span className="monitor-timestamp"> · {last.toLocaleTimeString()}</span>}
          </p>
        </div>
        <div className="monitor-sampling-controls">
          <label>
            Update every{' '}
            <select
              aria-label="Sampling interval"
              value={intervalMs}
              onChange={(e) => setIntervalMs(Number(e.target.value))}
            >
              <option value={3000}>3 sec</option>
              <option value={5000}>5 sec</option>
              <option value={10000}>10 sec</option>
            </select>
          </label>
          <Button
            onClick={() => {
              if (!paused) {
                const at = Date.now();
                setHistory((old) => appendHostSample(old, at));
                setSelectedProcess((old) => updateProcess(old, at));
                setDiskHistory((old) => ({
                  read: appendPoint(old.read, at, null),
                  write: appendPoint(old.write, at, null),
                }));
              }
              setPaused(!paused);
            }}
          >
            <Icon name={paused ? 'play' : 'pause'} />
            {paused ? 'Resume' : 'Pause'}
          </Button>
        </div>
      </header>
      {error && (
        <p className="system-notice" role="alert">
          {error}
          {sample && ' Showing the last successful sample.'}
        </p>
      )}
      <div className="monitor-metrics">
        <article className="monitor-card" data-metric="cpu">
          <div className="monitor-card-title">
            <span className="monitor-icon">
              <Icon name="activity" />
            </span>
            <h2>CPU utilization</h2>
            <small>Host</small>
          </div>
          <strong className="monitor-value">{cpu == null ? 'Unavailable' : percent(cpu)}</strong>
          <div className="monitor-caption">System-wide CPU busy time</div>
          <TrendChart
            label="CPU utilization history"
            series={[{ label: 'CPU', tone: 'cpu', points: history.cpu }]}
            format={percent}
            maximum={100}
            inspect
          />
        </article>
        <article className="monitor-card" data-metric="memory">
          <div className="monitor-card-title">
            <span className="monitor-icon">
              <Icon name="desktop" />
            </span>
            <h2>Physical RAM</h2>
            <small>Host</small>
          </div>
          <strong className="monitor-value">{ram == null ? 'Unavailable' : bytes(ram)}</strong>
          <div className="monitor-caption">
            {available != null
              ? `Available · ${bytes(available)}`
              : active != null
                ? `Active pages · ${bytes(active)}${free != null ? ` · Free ${bytes(free)}` : ''}`
                : free != null
                  ? `Free pages · ${bytes(free)}`
                  : 'Capacity only'}
          </div>
          <TrendChart
            label={
              available != null
                ? 'Available memory history'
                : active != null
                  ? 'Active memory pages history'
                  : 'Free memory pages history'
            }
            series={[
              {
                label:
                  available != null
                    ? 'Available memory'
                    : active != null
                      ? 'Active pages'
                      : 'Free pages',
                tone: 'memory',
                points:
                  available != null
                    ? history.available
                    : active != null
                      ? history.active
                      : history.free,
              },
            ]}
            format={bytes}
            maximum={ram ?? undefined}
            inspect
          />
        </article>
        <article className="monitor-card" data-metric="disk">
          <div className="monitor-card-title">
            <span className="monitor-icon">
              <Icon name="drive" />
            </span>
            <h2>Observed disk I/O</h2>
            <small>Processes</small>
          </div>
          <div className="monitor-rate-pair">
            <div>
              <span>
                <Icon name="down" /> Read
              </span>
              <strong>{rate(read.value)}</strong>
            </div>
            <div>
              <span>
                <Icon name="up" /> Write
              </span>
              <strong>{rate(write.value)}</strong>
            </div>
          </div>
          <TrendChart
            label="Observed process disk throughput history"
            series={[
              { label: 'Read', tone: 'disk', points: diskHistory.read },
              { label: 'Write', tone: 'write', points: diskHistory.write },
            ]}
            format={rate}
            inspect
          />
          <div className="monitor-caption">
            {processes?.supported
              ? `Read: ${read.known}/${read.count} · Write: ${write.known}/${write.count} accessible processes`
              : 'Process I/O unavailable'}
          </div>
        </article>
      </div>
      <HardwareCards sample={sample} history={history} />
      <ResourceDetails sample={sample} history={history} />
      <div className="monitor-analysis">
        <article className="monitor-card monitor-detail" data-metric="memory">
          <div className="monitor-detail-heading">
            <h2>Memory counters</h2>
            <small>Native observations</small>
          </div>
          {memory.length ? (
            <MetricBars
              label="Independent memory counters"
              rows={memory.map((row) => ({ id: row.label, ...row, tone: 'memory' }))}
              format={bytes}
              maximum={ram ?? undefined}
            />
          ) : (
            <div className="ui-chart-empty">Memory counters unavailable</div>
          )}
          <p className="system-footnote">
            Independent OS counters may overlap; not a complete RAM breakdown.
          </p>
        </article>
        <article
          className="monitor-card monitor-detail"
          data-metric={ranking === 'cpuPercent' ? 'cpu' : 'memory'}
        >
          <div className="monitor-detail-heading">
            <h2>Top processes</h2>
            <select
              aria-label="Rank processes by"
              value={ranking}
              onChange={(e) => setRanking(e.target.value as typeof ranking)}
            >
              <option value="cpuPercent">CPU</option>
              <option value="residentBytes">Resident RAM</option>
            </select>
          </div>
          {rank.length ? (
            <MetricBars
              label="Top observed processes"
              rows={rank.map(({ process, value }) => ({
                id: String(process.pid),
                label: process.name,
                detail: `PID ${process.pid}`,
                value,
                tone: ranking === 'cpuPercent' ? 'cpu' : 'memory',
              }))}
              format={ranking === 'cpuPercent' ? percent : bytes}
            />
          ) : (
            <div className="ui-chart-empty">No process metrics available</div>
          )}
          <p className="system-footnote">
            {ranking === 'cpuPercent'
              ? '100% equals one logical core; multi-core processes can exceed 100%.'
              : 'Resident RAM may include shared pages; values are not additive.'}
          </p>
        </article>
      </div>
      <section className="system-process-section" aria-label="Process activity">
        <div className="system-process-heading">
          <h2>Process activity</h2>
          {processTime && <small>Sampled {processTime.toLocaleTimeString()}</small>}
        </div>
        {processError && (
          <p role="alert" className="system-notice">
            {processError}
            {processes && ' Showing the last successful sample.'}
          </p>
        )}
        {processes ? (
          <div className={selectedProcess ? 'process-split has-inspector' : 'process-split'}>
            <ProcessTable
              inventory={processes}
              selected={selectedProcess?.status === 'observed' ? selectedProcess.last : undefined}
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
            {selectedProcess && (
              <ProcessDetails
                selection={selectedProcess}
                onClose={() => setSelectedProcess(undefined)}
              />
            )}
          </div>
        ) : (
          <p className="system-footnote">Waiting for process sample…</p>
        )}
      </section>
      <p className="system-footnote">
        Read-only · Last 60 samples per chart, in memory · Sampling every {intervalMs / 1000}{' '}
        seconds after each cycle while visible. Disk rates cover observed accessible processes, not
        whole-drive activity.
      </p>
    </section>
  );
}
