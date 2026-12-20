import { Button, Icon, TrendChart } from '@explorer/ui';
import { formatBytes } from '../features/file-format';
import type { ProcessSelection } from './process-model';
import { numberValue } from './monitor-model';

const cpu = (n: number) => n.toFixed(1) + '%';
const bytes = (n: number) => formatBytes(String(Math.round(n)));
const rate = (n: number) => bytes(n) + '/s';
const display = (value: number | string | null | undefined, format: (n: number) => string) => {
  const n = numberValue(value);
  return n == null ? 'Unavailable' : format(n);
};
const status = {
  observed: 'Last observed sample',
  gap: 'Sampling interrupted · last observed values',
  notObserved: 'Not observed in latest sample · may have exited or become inaccessible',
  replaced: 'PID has been reused · tracking stopped',
  unverified: 'Instance identity unavailable · tracking stopped',
};
export function ProcessDetails({
  selection,
  onClose,
}: {
  selection: ProcessSelection;
  onClose: () => void;
}) {
  const { last, history } = selection;
  return (
    <aside className="process-inspector" aria-label="Process details">
      <header className="process-inspector-heading">
        <span className="system-app-icon">
          <Icon name="activity" />
        </span>
        <div>
          <h3 title={last.name}>{last.name}</h3>
          <small>
            PID {last.pid} · {last.appName ?? 'No matched application'}
          </small>
        </div>
        <Button onClick={onClose} aria-label="Close process details">
          <Icon name="close" />
        </Button>
      </header>
      <p className="process-sample-status" data-status={selection.status}>
        {status[selection.status]} · {new Date(selection.at).toLocaleTimeString()}
      </p>
      {!last.instanceId && selection.status === 'observed' && (
        <p className="system-footnote">Snapshot only. Instance identity unavailable.</p>
      )}
      <div className="process-detail-charts">
        <article className="process-detail-metric">
          <div>
            <span>CPU usage</span>
            <strong>{display(last.cpuPercent, cpu)}</strong>
          </div>
          <TrendChart
            label="Selected process CPU history"
            series={[{ label: 'CPU', tone: 'cpu', points: history.cpu }]}
            format={cpu}
            inspect
          />
        </article>
        <article className="process-detail-metric">
          <div>
            <span>Resident RAM</span>
            <strong>{display(last.residentBytes, bytes)}</strong>
          </div>
          <TrendChart
            label="Selected process RAM history"
            series={[{ label: 'RAM', tone: 'memory', points: history.memory }]}
            format={bytes}
            inspect
          />
        </article>
        <article className="process-detail-metric">
          <div>
            <span>Disk read</span>
            <strong>{display(last.readBytesPerSecond, rate)}</strong>
          </div>
          <div>
            <span>Disk write</span>
            <strong>{display(last.writeBytesPerSecond, rate)}</strong>
          </div>
          <TrendChart
            label="Selected process I/O history"
            series={[
              { label: 'Read', tone: 'disk', points: history.read },
              { label: 'Write', tone: 'write', points: history.write },
            ]}
            format={rate}
            inspect
          />
        </article>
      </div>
      <p className="system-footnote">
        Read-only. History begins at selection; up to 60 samples. CPU can exceed 100%.
      </p>
    </aside>
  );
}
