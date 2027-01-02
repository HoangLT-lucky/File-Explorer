import { CreativeActivity } from './CreativeActivity';
import { TrendChart } from '@explorer/ui';
import { formatBytes } from '../features/file-format';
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
    return (
      <strong>
        <span>{metric?.total != null ? format(metric.total) : 'Unavailable'}</span>
        {group && metric && (
          <small>
            {metric.known} of {group.count} reporting
          </small>
        )}
      </strong>
    );
  };
  return (
    <>
      <div className="application-observation-status">
        <strong>
          {group?.count ?? 0} matched {group?.count === 1 ? 'process' : 'processes'}
        </strong>
        <span>{inventory.complete ? 'Observed sample' : 'Partial system sample'}</span>
      </div>
      {!group && (
        <p>No accessible process matched this application. This does not prove it is closed.</p>
      )}
      {group && (
        <CreativeActivity processes={inventory.processes.filter((p) => p.appKey === appKey)} />
      )}
      <details className="application-method">
        <summary>How totals work</summary>
        <p>
          Each sample groups accessible processes, including helpers, by the closest discovered app
          bundle containing their executable. Names alone never count as a match.
        </p>
        <p>
          Totals sum the processes reporting each metric. Membership can change. A missing reading
          leaves a gap in that chart. A partial system sample can omit entire processes.
        </p>
        <p>
          100% CPU equals one logical core, so the sum can exceed 100%. Shared pages can count
          toward several processes’ resident RAM. Read and write rates cover process I/O across
          drives.
        </p>
      </details>
      <div className="application-activity-charts">
        <article className="process-detail-metric">
          <div>
            <span>Observed CPU</span>
            {value('cpuPercent', percent)}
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
            {value('residentBytes', bytes)}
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
            {value('readBytesPerSecond', rate)}
          </div>
          <div>
            <span>Disk write</span>
            {value('writeBytesPerSecond', rate)}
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
    </>
  );
}
