import { useState, type Ref } from 'react';
import { Button, Icon, TrendChart } from '@explorer/ui';
import { coreHistory, cpuMetrics, logicalCpus, type HostHistory } from './monitor-model';
import type { HostSample } from './overview-model';

type CpuProps = {
  sample: HostSample | undefined;
  history: HostHistory;
  ref: Ref<HTMLElement>;
};
const percent = (value: number) => value.toFixed(1) + '%';
const display = (value: number | null) => (value === null ? '—' : percent(value));

export function HostCpu({ sample, history, ref, onDetails }: CpuProps & { onDetails: () => void }) {
  const { busy, user, system, idle } = cpuMetrics(sample);
  return (
    <article
      className="monitor-card"
      data-metric="cpu"
      ref={ref}
      tabIndex={-1}
      aria-label="Host CPU"
    >
      <div className="monitor-card-title">
        <span className="monitor-icon">
          <Icon name="cpu" />
        </span>
        <h2>CPU utilization</h2>
        <small>Host</small>
      </div>
      <div className="monitor-headline">
        <strong className="monitor-value">{busy == null ? 'Unavailable' : percent(busy)}</strong>
        <Button onClick={onDetails}>
          CPU details <Icon name="forward" />
        </Button>
      </div>
      <dl className="cpu-shares">
        <div>
          <dt>User</dt>
          <dd>{display(user)}</dd>
        </div>
        <div>
          <dt>System</dt>
          <dd>{display(system)}</dd>
        </div>
        <div>
          <dt>Idle</dt>
          <dd>{display(idle)}</dd>
        </div>
      </dl>
      <TrendChart
        label="CPU utilization history"
        series={[{ label: 'CPU', tone: 'cpu', points: history.cpu }]}
        format={percent}
        maximum={100}
        inspect
      />
      <div className="monitor-caption">100% means all logical CPUs are busy.</div>
    </article>
  );
}

export function CpuDetails({ sample, history, ref }: CpuProps) {
  const values = logicalCpus(sample);
  return (
    <article
      ref={ref}
      className="monitor-card cpu-details"
      data-metric="cpu"
      aria-label="Logical CPU cores"
      tabIndex={-1}
    >
      <div className="monitor-card-title">
        <span className="monitor-icon">
          <Icon name="cpu" />
        </span>
        <h2>Logical CPU cores</h2>
        <small>{values.length || 'Unavailable'}</small>
      </div>
      <div className="cpu-panels">
        <div>
          <div className="monitor-detail-heading">
            <h3>Host CPU time</h3>
          </div>
          {history.cpuUser.some((point) => point.value != null) ? (
            <TrendChart
              label="Host CPU time history"
              series={[
                { label: 'User', tone: 'cpu', points: history.cpuUser },
                { label: 'System', tone: 'memory', points: history.cpuSystem },
              ]}
              format={percent}
              maximum={100}
              inspect
            />
          ) : (
            <div className="ui-chart-empty">User and system counters unavailable</div>
          )}
          <div className="monitor-caption">
            User and system time together make up the busy share of the host. Idle time is excluded.
          </div>
        </div>
        {values.length ? (
          <CoreReadings key={values.length} values={values} history={history} />
        ) : (
          <div className="ui-chart-empty">Per-core counters unavailable</div>
        )}
      </div>
    </article>
  );
}

function CoreReadings({ values, history }: { values: (number | null)[]; history: HostHistory }) {
  const [index, setIndex] = useState(0);
  return (
    <>
      <div>
        <div className="monitor-detail-heading">
          <h3>Core history</h3>
          <select
            aria-label="Logical CPU for history"
            value={index}
            onChange={(event) => setIndex(Number(event.target.value))}
          >
            {values.map((_, i) => (
              <option key={i} value={i}>
                Core {i + 1}
              </option>
            ))}
          </select>
        </div>
        <TrendChart
          key={index}
          label={'Core ' + (index + 1) + ' CPU history'}
          series={[{ label: 'Busy', tone: 'cpu', points: coreHistory(history, index) }]}
          format={percent}
          maximum={100}
          inspect
        />
        <div className="monitor-caption">
          Each logical CPU ranges from 0 to 100% busy. A gap means the reading was unavailable.
        </div>
      </div>
      <div>
        <div className="monitor-detail-heading">
          <h3>Latest readings</h3>
        </div>
        <div className="monitor-core-grid">
          {values.map((value, i) => (
            <div className="monitor-core" key={i} data-selected={i === index}>
              <span>Core {i + 1}</span>
              <strong>{value == null ? 'Unavailable' : percent(value)}</strong>
              {value != null && (
                <progress aria-label={'Core ' + (i + 1) + ' utilization'} value={value} max={100} />
              )}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
