import { useState, type Ref } from 'react';
import { Button, Icon, MetricBars, TrendChart } from '@explorer/ui';
import { formatBytes } from '../features/file-format';
import type { HostSample } from './overview-model';
import type { HostHistory } from './monitor-model';
import {
  memoryCounters,
  memoryReading,
  memorySeries,
  pressureLabels,
  type Counter,
} from './memory-model';

type Props = { sample: HostSample | undefined; history: HostHistory };
const bytes = (n: number) => formatBytes(String(n));
const display = (n: number | null) => (n == null ? 'Unavailable' : bytes(n));

export function HostMemory({ sample, history, onDetails }: Props & { onDetails: () => void }) {
  const [field, setField] = useState<Counter>();
  const reading = memoryReading(sample);
  const options = memoryCounters.filter(
    ([key]) => reading[key] != null || history.memory.some((row) => row[key] != null),
  );
  const selected =
    options.find(([key]) => key === field) ??
    options.find(([key]) => reading[key] != null) ??
    options[0];
  return (
    <article className="monitor-card" data-metric="memory" aria-label="Physical RAM">
      <div className="monitor-card-title">
        <span className="monitor-icon">
          <Icon name="memory" />
        </span>
        <h2>Physical RAM</h2>
        <small>Host</small>
      </div>
      <div className="monitor-headline">
        <strong className="monitor-value">{display(reading.total)}</strong>
        <Button onClick={onDetails}>
          Memory details <Icon name="forward" />
        </Button>
      </div>
      {selected ? (
        <>
          <div className="monitor-detail-heading memory-selector">
            <select
              aria-label="Memory counter for history"
              value={selected[0]}
              onChange={(event) => setField(event.target.value as Counter)}
            >
              {options.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <strong>{display(reading[selected[0]])}</strong>
          </div>
          <TrendChart
            key={selected[0]}
            label={selected[1] + ' history'}
            series={[
              {
                label: selected[1],
                tone: 'memory',
                points: memorySeries(history.memory, selected[0]),
              },
            ]}
            format={bytes}
            maximum={reading.total ?? undefined}
            inspect
          />
        </>
      ) : (
        <div className="ui-chart-empty">
          {reading.total == null ? 'No RAM history' : 'Capacity only'}
        </div>
      )}
      <div className="monitor-caption">
        Pressure · {reading.pressure ? pressureLabels[reading.pressure] : 'Unavailable'} · Swap used
        · {display(reading.swap)}
      </div>
    </article>
  );
}

export function MemoryDetails({ sample, history, ref }: Props & { ref: Ref<HTMLElement> }) {
  const { pressure, capacity, swap } = memoryReading(sample);
  const [inspect, setInspect] = useState(false);
  return (
    <article
      className="monitor-card"
      data-metric="memory"
      aria-label="Swap and memory pressure"
      ref={ref}
      tabIndex={-1}
    >
      <div className="monitor-card-title">
        <span className="monitor-icon">
          <Icon name="memory" />
        </span>
        <h2>Memory pressure &amp; swap</h2>
      </div>
      <div className="monitor-rate-pair">
        <div>
          <span>Memory pressure</span>
          <strong data-pressure={pressure ?? 'unknown'}>
            {pressure ? pressureLabels[pressure] : 'Unavailable'}
          </strong>
        </div>
        <div>
          <span>Swap used</span>
          <strong>{display(swap)}</strong>
        </div>
      </div>
      <div className="monitor-caption">
        {capacity == null ? 'Swap capacity unavailable' : 'Swap capacity · ' + bytes(capacity)}
      </div>
      {history.memory.some((row) => row.swap != null) ? (
        <TrendChart
          label="Swap usage history"
          series={[
            { label: 'Swap used', tone: 'memory', points: memorySeries(history.memory, 'swap') },
          ]}
          format={bytes}
          maximum={capacity ?? undefined}
          inspect
        />
      ) : (
        <div className="ui-chart-empty">Swap usage unavailable</div>
      )}
      <div className="monitor-caption">
        Pressure comes directly from the operating system when available.
      </div>
      {history.memory.some((row) => row.pressure != null) && (
        <details
          className="monitor-readings"
          onToggle={(event) => setInspect(event.currentTarget.open)}
        >
          <summary>Pressure history</summary>
          {inspect && (
            <ol aria-label="Pressure history, newest first" tabIndex={0}>
              {history.memory
                .slice()
                .reverse()
                .map(({ at, pressure, swap, gap }, index) => (
                  <li key={index}>
                    <span>{new Date(at).toLocaleTimeString()}</span>
                    {gap ? (
                      <span>Sampling gap</span>
                    ) : (
                      <>
                        <strong>{pressure ? pressureLabels[pressure] : 'Unavailable'}</strong>
                        <span>Swap · {display(swap)}</span>
                      </>
                    )}
                  </li>
                ))}
            </ol>
          )}
        </details>
      )}
    </article>
  );
}

export function MemoryCounters({
  sample,
  onApps,
}: {
  sample: HostSample | undefined;
  onApps: (() => void) | undefined;
}) {
  const reading = memoryReading(sample);
  const rows = memoryCounters
    .filter(([key]) => reading[key] != null)
    .map(([id, label]) => ({ id, label, value: reading[id], tone: 'memory' as const }));
  return (
    <article className="monitor-card monitor-detail" data-metric="memory">
      <div className="monitor-detail-heading">
        <h2>Memory counters</h2>
        <small>Native observations</small>
      </div>
      {rows.length ? (
        <MetricBars
          label="Independent memory counters"
          rows={rows}
          format={bytes}
          maximum={reading.total ?? undefined}
        />
      ) : (
        <div className="ui-chart-empty">Memory counters unavailable</div>
      )}
      <p className="system-footnote">
        These counters can overlap. Do not add them together.{' '}
        {reading.memorySystemCache != null &&
          'System cache and available RAM both include standby pages. '}
        {(reading.memoryFileBacked != null || reading.memoryPurgeable != null) &&
          'File-backed and purgeable pages may overlap cached data. Reclaimable cache is unknown. '}
        {onApps
          ? 'App rankings use resident RAM and may count shared pages more than once.'
          : 'App memory unavailable.'}
      </p>
      {onApps && (
        <Button onClick={onApps}>
          View app resident RAM <Icon name="forward" />
        </Button>
      )}
    </article>
  );
}
