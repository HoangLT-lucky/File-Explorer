import { TrendChart } from '@explorer/ui';
import { formatBytes } from '../features/file-format';
import { ProcessTable } from './ProcessTable';
import type { ActivityState, Field } from './application-model';

const percent = (v: number) => v.toFixed(1) + '%';
const bytes = (v: number) => formatBytes(String(Math.round(v)));
const rate = (v: number) => bytes(v) + '/s';
export function ApplicationActivity({ state, appKey }: { state: ActivityState; appKey: string }) {
  const { inventory, groups, history } = state;
  if (!inventory) return <p>Check activity to view matched processes and resource usage.</p>;
  if (!inventory.supported) return <p>Process activity is unavailable on this platform.</p>;
  const group = groups.get(appKey);
  const value = (field: Field, format: (v: number) => string) => {
    const metric = group?.metrics[field];
    return metric?.total != null
      ? format(metric.total) + (metric.known !== group?.count ? ' · partial' : '')
      : 'Unavailable';
  };
  return (
    <>
      <div className="application-observation-status">
        <strong>{group?.count ?? 0} matched processes</strong>
        <span>{inventory.complete ? 'Observed sample' : 'Partial system sample'}</span>
      </div>
      {!group && (
        <p>No accessible process matched this application. This does not prove it is closed.</p>
      )}
      <div className="application-activity-charts">
        <article className="process-detail-metric">
          <div>
            <span>Observed CPU</span>
            <strong>{value('cpuPercent', percent)}</strong>
          </div>
          <TrendChart
            label="Application CPU history"
            series={[{ label: 'CPU', tone: 'cpu', points: history.cpuPercent }]}
            format={percent}
            inspect
          />
        </article>
        <article className="process-detail-metric">
          <div>
            <span>Sum of resident RAM</span>
            <strong>{value('residentBytes', bytes)}</strong>
          </div>
          <TrendChart
            label="Application resident RAM history"
            series={[{ label: 'RAM', tone: 'memory', points: history.residentBytes }]}
            format={bytes}
            inspect
          />
        </article>
        <article className="process-detail-metric">
          <div>
            <span>Disk read</span>
            <strong>{value('readBytesPerSecond', rate)}</strong>
          </div>
          <div>
            <span>Disk write</span>
            <strong>{value('writeBytesPerSecond', rate)}</strong>
          </div>
          <TrendChart
            label="Application I/O history"
            series={[
              { label: 'Read', tone: 'disk', points: history.readBytesPerSecond },
              { label: 'Write', tone: 'write', points: history.writeBytesPerSecond },
            ]}
            format={rate}
            inspect
          />
        </article>
      </div>
      <p>
        Matched accessible processes only. Shared RAM pages may be counted more than once. Missing
        metrics leave gaps in charts.
      </p>
      <details className="application-processes" open>
        <summary>Matched process list</summary>
        <ProcessTable inventory={inventory} appKey={appKey} />
      </details>
    </>
  );
}
