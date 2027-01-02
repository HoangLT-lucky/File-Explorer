import { useMemo, useState, useRef, useImperativeHandle, type Ref } from 'react';
import { Icon } from '@explorer/ui';
import { formatBytes } from '../features/file-format';
import { ApplicationIcon } from './ApplicationIcon';
import { ProcessTable, type ProcessInventory } from './ProcessTable';
import type { HostHistory } from './monitor-model';
import {
  observations,
  topApplications,
  type HostSample,
  type Observation,
  type Ranking,
} from './overview-model';

type Props = {
  reviewAppRam: Ref<() => void>;
  sample: HostSample | undefined;
  history: HostHistory;
  intervalMs: number;
  paused: boolean;
  hostFailed: boolean;
  processes: ProcessInventory | undefined;
  processFailed: boolean;
  onReview: (metric: Observation['metric']) => void;
};

export function Overview({
  reviewAppRam,
  sample,
  history,
  intervalMs,
  paused,
  hostFailed,
  processes,
  processFailed,
  onReview,
}: Props) {
  const [field, setField] = useState<Ranking>('cpuPercent');
  const [expanded, setExpanded] = useState<string>();
  const ranking = useRef<HTMLSelectElement>(null);
  useImperativeHandle(
    reviewAppRam,
    () => () => {
      setField('residentBytes');
      setExpanded(undefined);
      ranking.current?.focus({ preventScroll: true });
      ranking.current?.scrollIntoView?.({ block: 'center' });
    },
    [],
  );
  // Pausing appends one gap to each chart. Keep the preceding observation visible until resume.
  const cpu = paused ? history.cpu.slice(0, -1) : history.cpu;
  const notes = sample && !hostFailed ? observations(sample, cpu, intervalMs) : [];
  const rows = useMemo(
    () => (processes?.supported && !processFailed ? topApplications(processes, field) : []),
    [processes, field, processFailed],
  );
  const empty = processFailed
    ? 'Application activity could not be refreshed.'
    : !processes
      ? paused
        ? 'No process sample recorded.'
        : 'Waiting for process activity…'
      : !processes.supported
        ? 'Application activity is unavailable on this platform.'
        : 'No matched applications reported this metric.';
  return (
    <div className="overview-summary">
      <section className="monitor-card" aria-label="Observations">
        <div className="monitor-detail-heading">
          <h2>Observations</h2>
          <small>{paused ? 'Paused' : 'Host'}</small>
        </div>
        {notes.length ? (
          notes.map(({ metric, elevated, evidence }) => (
            <button
              type="button"
              key={metric}
              className="overview-row"
              data-elevated={elevated}
              onClick={() => onReview(metric)}
            >
              <span className="monitor-icon">
                <Icon name={elevated ? 'warning' : metric} />
              </span>
              <strong>{evidence}</strong>
              <span className="overview-action">
                {metric === 'memory'
                  ? 'Review memory'
                  : metric === 'thermal'
                    ? 'View thermal state'
                    : 'Review CPU'}
              </span>
              <Icon name="forward" />
            </button>
          ))
        ) : (
          <p className="system-footnote">
            {hostFailed
              ? 'Host observations could not be refreshed.'
              : !sample && !paused
                ? 'Waiting for host readings…'
                : 'No CPU or pressure observations for this sample.'}
          </p>
        )}
      </section>
      <section className="monitor-card" aria-label="Top applications">
        <div className="monitor-detail-heading">
          <h2>Top applications</h2>
          <select
            ref={ranking}
            aria-label="Rank applications by"
            value={field}
            onChange={(event) => {
              setField(event.target.value as Ranking);
              setExpanded(undefined);
            }}
          >
            <option value="cpuPercent">CPU</option>
            <option value="residentBytes">Resident RAM</option>
          </select>
        </div>
        {rows.length && processes ? (
          <>
            {rows.map(({ key, name, total, known, count }) => (
              <div key={key}>
                <button
                  className="overview-row"
                  type="button"
                  aria-expanded={expanded === key}
                  onClick={() => setExpanded(expanded === key ? undefined : key)}
                >
                  <ApplicationIcon appKey={key} />
                  <strong title={name}>{name}</strong>
                  <span className="overview-total">
                    {known < count && 'Partial · '}
                    {field === 'cpuPercent'
                      ? total.toFixed(1) + '%'
                      : formatBytes(String(Math.round(total)))}
                  </span>
                  <Icon name={expanded === key ? 'down' : 'forward'} />
                </button>
                {expanded === key && <ProcessTable inventory={processes} appKey={key} />}
              </div>
            ))}
            <p className="system-footnote">
              {!processes.complete && 'Partial sample · '}Matched processes only.{' '}
              {field === 'cpuPercent'
                ? '100% equals one logical core.'
                : 'Shared pages may be counted more than once.'}
            </p>
          </>
        ) : (
          <p className="system-footnote">{empty}</p>
        )}
      </section>
    </div>
  );
}
