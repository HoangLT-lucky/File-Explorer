import { ActivityState } from './ActivityState';
import { activityFailure } from '../shell/activity-issue';
import { activityShortcut } from '../shell/activity-keys';
import { CopyPreview } from './CopyPreview';
import { useEffect, useRef, useState } from 'react';
import { Button, Icon, SearchField } from '@explorer/ui';
import { systemInventory } from '../gateway';
import { formatBytes } from '../features/file-format';
import { hasHostReadings } from './overview-model';
import { ProcessFiles } from './ProcessFiles';
import { cellText } from './process-columns';
import { processFileKey, type Process } from './process-model';
import { redactedReport, relatives, type Diagnostics } from './diagnostic-model';
import './system.css';
import './diagnostics.css';

const pageSize = 10;
const percent = (n?: number | null) => (n == null ? '—' : n.toFixed(1) + '%');
const rate = (n?: string | null) => (n == null ? '—' : formatBytes(n) + '/s');

function ExportReport({ report }: { report: string }) {
  return (
    <details className="diagnostic-export">
      <summary>Export redacted JSON</summary>
      <p>
        Review the exact text before copying. The report includes system readings, process counts
        and any selected process metrics. Names, paths, identifiers and open file details are
        omitted. Missing values appear as null.
      </p>
      <CopyPreview report={report} label="Redacted JSON" copyLabel="redacted JSON" />
    </details>
  );
}

function Inspection({
  rows,
  selected,
  clear,
}: {
  rows: Process[];
  selected: Process;
  clear: () => void;
}) {
  const { parent, children } = relatives(rows, selected);
  const fileKey = processFileKey(selected);
  return (
    <section className="system-card" aria-label="Process snapshot">
      <div className="diagnostic-title">
        <h2>
          <bdi>{selected.name}</bdi> · PID {selected.pid}
        </h2>
        <Button aria-label="Clear process selection" onClick={clear}>
          <Icon name="close" />
        </Button>
      </div>
      <dl className="process-facts">
        {(
          [
            ['Status', 'status'],
            ['Owner', 'owner'],
            ['CPU', 'cpuPercent'],
            ['Resident RAM', 'residentBytes'],
            ['Threads', 'threadCount'],
            ['Disk read', 'readBytesPerSecond'],
            ['Disk write', 'writeBytesPerSecond'],
          ] as const
        ).map(([label, key]) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>{cellText(selected, key)}</dd>
          </div>
        ))}
      </dl>
      <h3>Process hierarchy</h3>
      <p>
        Parent ·{' '}
        {parent ? (
          <>
            <bdi>{parent.name}</bdi> · PID {parent.pid}
          </>
        ) : (
          'No matching parent in this sample'
        )}
      </p>
      <p>Direct children observed · {children.length}</p>
      {children.length > 0 && (
        <ul>
          {children.slice(0, 10).map((child) => (
            <li key={child.pid}>
              <bdi>{child.name}</bdi> · PID {child.pid}
            </li>
          ))}
        </ul>
      )}
      {children.length > 10 && <p>Showing the first 10 children.</p>}
      <p>These links use sampled PIDs and may be incomplete.</p>
      <h3>Open files</h3>
      {fileKey ? (
        <ProcessFiles fileKey={fileKey} />
      ) : (
        <p>File inspection requires an eligible, verified process owned by the current user.</p>
      )}
    </section>
  );
}

function Snapshot({ data, at }: { data: Diagnostics; at: Date }) {
  const { inventory, host } = data;
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Process>();
  const rows = inventory.processes;
  const needle = query.trim().toLowerCase();
  const matches = rows.filter(
    (row) => row.name.toLowerCase().includes(needle) || String(row.pid).includes(needle),
  );
  const report = redactedReport(data, selected);
  return (
    <>
      <section className="system-card diagnostic-report" aria-label="System snapshot">
        <div className="diagnostic-title">
          <h2>System snapshot</h2>
          <span>{at.toLocaleTimeString()}</span>
        </div>
        <dl className="diagnostic-metrics">
          {[
            ['CPU', percent(host.cpuPercent)],
            ['Physical RAM', formatBytes(host.memoryTotal)],
            ['Available RAM', formatBytes(host.memoryAvailable)],
            ['Swap used', formatBytes(host.swapUsed)],
            ['GPU', percent(host.gpuPercent)],
            ['Received', rate(host.networkReceiveBytesPerSecond)],
            ['Sent', rate(host.networkSendBytesPerSecond)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p>
          {!hasHostReadings(host) && 'No host readings were reported. '}A dash means the reading is
          unavailable. System and process readings are taken in sequence.
        </p>
        <ExportReport key={selected ? rows.indexOf(selected) : -1} report={report} />
      </section>
      <div className="diagnostic-columns">
        <section className="system-card" aria-label="Sampled processes">
          <h2>Processes</h2>
          {!inventory.supported ? (
            <p>Process inspection is unavailable on this platform.</p>
          ) : (
            <>
              <p>
                {rows.length} observed{!inventory.complete && ' · Partial sample'}
                {inventory.unavailable > 0 &&
                  ' · ' + inventory.unavailable + ' inaccessible or exited'}
              </p>
              <SearchField
                aria-keyshortcuts={activityShortcut('F')}
                label="Find a process by name or PID"
                placeholder="Name or PID"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
              />
              {matches.length === 0 && (
                <ActivityState
                  title={
                    inventory.processes.length
                      ? 'No matching processes.'
                      : inventory.complete
                        ? 'No processes were reported.'
                        : 'No accessible processes in this sample.'
                  }
                  detail={
                    inventory.processes.length
                      ? 'Clear the search to see the captured processes.'
                      : 'Capture again to check for processes.'
                  }
                />
              )}
              <div className="diagnostic-list">
                {matches.slice(page * pageSize, (page + 1) * pageSize).map((row, i) => (
                  <button key={i} aria-pressed={selected === row} onClick={() => setSelected(row)}>
                    <bdi>{row.name}</bdi>
                    <span>PID {row.pid}</span>
                  </button>
                ))}
              </div>
              {matches.length > pageSize && (
                <footer className="system-pages">
                  <Button disabled={!page} onClick={() => setPage(page - 1)}>
                    Previous
                  </Button>
                  <span>
                    Page {page + 1} of {Math.ceil(matches.length / pageSize)}
                  </span>
                  <Button
                    disabled={(page + 1) * pageSize >= matches.length}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                  </Button>
                </footer>
              )}
            </>
          )}
        </section>
        {selected ? (
          <Inspection
            key={rows.indexOf(selected)}
            rows={rows}
            selected={selected}
            clear={() => setSelected(undefined)}
          />
        ) : (
          <section className="system-card">
            <h2>Process details</h2>
            <p>
              {inventory.supported && inventory.processes.length > 0
                ? 'Select a process to inspect its resource use and family links. Eligible open files are checked only on request.'
                : 'No process sample is available.'}
            </p>
          </section>
        )}
      </div>
    </>
  );
}

export function DiagnosticsWorkspace() {
  const [snapshot, setSnapshot] = useState<{ data: Diagnostics; at: Date }>();
  const [phase, setPhase] = useState<'idle' | 'pending' | { error: string }>('idle');
  const pending = useRef<symbol | undefined>(undefined);
  function clear() {
    pending.current = undefined;
    setPhase('idle');
    setSnapshot(undefined);
  }
  useEffect(() => {
    const hide = () => {
      if (document.hidden) clear();
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      pending.current = undefined;
      document.removeEventListener('visibilitychange', hide);
    };
  }, []);
  async function capture() {
    if (pending.current || document.hidden) return;
    const id = Symbol();
    pending.current = id;
    setSnapshot(undefined);
    setPhase('pending');
    try {
      const reply = await systemInventory('diagnostics');
      if (reply.kind !== 'diagnostics') throw Error();
      if (pending.current === id && !document.hidden) {
        setSnapshot({ data: reply.data, at: new Date() });
        setPhase('idle');
      }
    } catch (error) {
      if (pending.current === id)
        setPhase({ error: activityFailure(error, 'Snapshot unavailable.') });
    } finally {
      if (pending.current === id) pending.current = undefined;
    }
  }
  return (
    <section className="system-workspace diagnostics" aria-label="Diagnostics Center">
      <header className="system-heading">
        <div>
          <h1>Diagnostics Center</h1>
          <p>Capture one read-only snapshot. Leaving or hiding this view clears it.</p>
        </div>
        <div className="system-pages">
          {(snapshot || phase === 'pending') && <Button onClick={clear}>Clear snapshot</Button>}
          <Button disabled={phase === 'pending'} onClick={() => void capture()}>
            <Icon name="inspect" />
            {snapshot ? 'Capture again' : 'Capture snapshot'}
          </Button>
        </div>
      </header>
      {phase === 'pending' && (
        <ActivityState kind="loading" title="Sampling system resources and processes…" />
      )}
      {typeof phase === 'object' && (
        <ActivityState
          kind="error"
          title={phase.error}
          detail="No snapshot was saved. Choose Capture snapshot to try again."
        />
      )}
      {snapshot ? (
        <Snapshot {...snapshot} />
      ) : (
        phase === 'idle' && (
          <div className="system-card">
            <h2>System and process readings</h2>
            <p>
              Review CPU, memory and network activity. Where supported, select a process to inspect
              its parent, children and open files.
            </p>
            <p>Preview and copy a redacted JSON report after capture.</p>
          </div>
        )
      )}
      <p className="system-footnote">
        Signature details, crash reports, loaded libraries and individual network connections are
        unavailable.
      </p>
    </section>
  );
}
