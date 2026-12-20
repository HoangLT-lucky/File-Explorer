import { useEffect, useMemo, useState } from 'react';
import { Button, Icon, SearchField } from '@explorer/ui';
import { type SystemInventoryView, errorMessage } from '@explorer/contracts';
import { systemInventory } from '../gateway';
import { formatBytes } from '../features/file-format';
import './system.css';
import { ProcessTable, type ProcessInventory } from './ProcessTable';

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

export function SystemMonitorWorkspace() {
  const [sample, setSample] = useState<Sample>();
  const [last, setLast] = useState<Date>();
  const [error, setError] = useState('');
  const [paused, setPaused] = useState(false);
  const [history, setHistory] = useState<number[]>([]);
  const [processes, setProcesses] = useState<ProcessInventory>();
  const [processError, setProcessError] = useState('');
  const [processTime, setProcessTime] = useState<Date>();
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
            setSample(result.data);
            setLast(new Date());
            setError('');
            if (result.data.cpuPercent != null)
              setHistory((old) => [...old.slice(-29), result.data.cpuPercent!]);
          }
        } catch (e) {
          if (alive) setError(errorMessage(e));
        }
        if (alive && visible()) {
          try {
            const result = await systemInventory('processes');
            if (alive && result.kind === 'processes') {
              setProcesses(result.data);
              setProcessTime(new Date());
              setProcessError('');
            }
          } catch (e) {
            if (alive) setProcessError(errorMessage(e));
          }
        }
      }
      if (alive) timer = setTimeout(() => void tick(), 3000);
    };
    void tick();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [paused]);
  const cpu = sample?.cpuPercent;
  const memory = [
    ['Available memory', sample?.memoryAvailable],
    ['Active pages', sample?.memoryActive],
    ['Wired pages', sample?.memoryWired],
    ['Compressed physical pages', sample?.memoryCompressed],
    ['Free pages', sample?.memoryFree],
  ] as const;
  const shown = memory.filter(([, value]) => value != null);
  return (
    <section className="system-workspace" aria-label="System monitor">
      <header className="system-heading">
        <div>
          <h1>System Monitor</h1>
          <p>
            {paused
              ? 'Sampling paused'
              : last
                ? `Last sampled ${last.toLocaleTimeString()}`
                : 'Waiting for native sample…'}
          </p>
        </div>
        <Button onClick={() => setPaused((v) => !v)}>
          <Icon name={paused ? 'play' : 'pause'} />
          {paused ? 'Resume' : 'Pause'}
        </Button>
      </header>
      {error && (
        <p className="system-notice" role="alert">
          {error}
          {sample && ' Showing the last successful sample.'}
        </p>
      )}
      <div className="system-metrics">
        <article className="system-card">
          <div className="metric-title">
            <Icon name="activity" />
            CPU utilization
          </div>
          <strong>{cpu == null ? 'Unavailable' : `${cpu.toFixed(1)}%`}</strong>
          {cpu != null && (
            <>
              <progress value={cpu} max={100} aria-label="CPU utilization" />
              <div className="cpu-history" aria-label="Recent CPU samples">
                {history.map((value, i) => (
                  <span
                    key={i}
                    style={{ height: `${Math.max(1, value)}%` }}
                    title={`${value.toFixed(1)}%`}
                  />
                ))}
              </div>
            </>
          )}
          <p>System CPU busy time reported by the OS. Sampled over 250 ms.</p>
        </article>
        <article className="system-card">
          <div className="metric-title">
            <Icon name="desktop" />
            Physical RAM
          </div>
          <strong>
            {sample?.memoryTotal == null ? 'Unavailable' : formatBytes(sample.memoryTotal)}
          </strong>
          <dl className="memory-values">
            {shown.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{formatBytes(value)}</dd>
              </div>
            ))}
          </dl>
          <p>
            {shown.length
              ? 'Native memory counters. These are not a complete RAM allocation breakdown.'
              : 'Memory detail is not available.'}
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
          <ProcessTable inventory={processes} />
        ) : (
          <p className="system-footnote">Waiting for process sample…</p>
        )}
      </section>
      <p className="system-footnote">
        Read-only. Refreshes 3 seconds after each sampling cycle while visible. No process controls.
      </p>
    </section>
  );
}
