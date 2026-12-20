import { useState, type CSSProperties } from 'react';
import './charts.css';

import { chartRuns, seriesPoints, valid, type ChartTone, type ChartSeries } from './chart-model';
export type { ChartPoint, ChartTone, ChartSeries } from './chart-model';

const percentage = (n: number) => Math.min(100, Math.max(0, n));
const clock = (value: number) =>
  new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export function TrendChart({
  label,
  series,
  format,
  maximum,
  gapMs = 15000,
  inspect = false,
}: {
  label: string;
  series: readonly ChartSeries[];
  format: (value: number) => string;
  maximum?: number | undefined;
  gapMs?: number;
  inspect?: boolean;
}) {
  const [inspectOpen, setInspectOpen] = useState(false);
  const [selectedAt, setSelectedAt] = useState<number | null>(null);
  const points = series.flatMap(seriesPoints);
  const observed = points.filter((point) => valid(point.value));
  if (!observed.length) return <div className="ui-chart-empty">No observations yet</div>;
  const end = Math.max(...points.map((p) => p.at));
  const start = Math.min(...points.map((p) => p.at));
  const timestamps = [...new Set(points.map((p) => p.at))].sort((a, b) => a - b);
  const chosen = selectedAt != null && timestamps.includes(selectedAt) ? selectedAt : end;
  const duration = Math.max(1, end - start);
  const peak = Math.max(0, ...observed.map((p) => p.value!));
  const max =
    maximum && Number.isFinite(maximum) && maximum > 0
      ? Math.max(maximum, peak)
      : Math.max(1, peak);
  const middleLabel = format(max / 2);
  const x = (at: number) => (start === end ? 50 : 1 + ((at - start) / duration) * 98);
  const y = (value: number) => 98 - percentage((value / max) * 100) * 0.96;
  const summary = series
    .map((item) => {
      const data = seriesPoints(item).filter((point) => valid(point.value));
      return data.length
        ? `${item.label}: ${data.length} readings, latest ${format(data.at(-1)!.value!)}, peak ${format(Math.max(...data.map((p) => p.value!)))}`
        : `${item.label}: unavailable`;
    })
    .join('; ');
  return (
    <div className="ui-trend">
      <div className="ui-trend-chart" role="img" aria-label={`${label}. ${summary}`}>
        <div className="ui-chart-axis" aria-hidden="true">
          <span>{format(max)}</span>
          <span>{middleLabel === format(max) || middleLabel === format(0) ? '' : middleLabel}</span>
          <span>{format(0)}</span>
        </div>
        <div className="ui-chart-plot" aria-hidden="true">
          {series.map((item) =>
            chartRuns(seriesPoints(item), gapMs).map((run, i) => {
              const coordinates = run.map((p) => [x(p.at), y(p.value)] as const);
              const first = coordinates[0]!;
              const last = coordinates.at(-1)!;
              const css = (pairs: readonly (readonly [number, number])[]) =>
                pairs.map(([px, py]) => `${px.toFixed(3)}% ${py.toFixed(3)}%`).join(', ');
              return (
                <div key={`${item.label}-${i}`} className="ui-chart-series" data-tone={item.tone}>
                  {run.length > 1 && (
                    <>
                      <span
                        className="ui-chart-area"
                        style={{
                          clipPath: `polygon(${css([...coordinates, [last[0], 100], [first[0], 100]])})`,
                        }}
                      />
                      <span
                        className="ui-chart-line"
                        style={{
                          clipPath: `polygon(${css([
                            ...coordinates.map(([px, py]) => [px, percentage(py - 0.8)] as const),
                            ...coordinates
                              .slice()
                              .reverse()
                              .map(([px, py]) => [px, percentage(py + 0.8)] as const),
                          ])})`,
                        }}
                      />
                    </>
                  )}
                  <span
                    className="ui-chart-dot"
                    style={{ left: `${last[0]}%`, top: `${last[1]}%` }}
                  />
                </div>
              );
            }),
          )}
        </div>
      </div>
      <div className="ui-chart-time" aria-hidden="true">
        <span>{clock(start)}</span>
        {start !== end && <span>{clock(end)}</span>}
      </div>
      {inspect && (
        <details
          className="ui-chart-inspect"
          onToggle={(e) => setInspectOpen(e.currentTarget.open)}
        >
          <summary>Inspect readings</summary>
          {inspectOpen && (
            <>
              <label>
                Sample time
                <select
                  aria-label={`${label} sample time`}
                  value={
                    selectedAt != null && timestamps.includes(selectedAt)
                      ? String(chosen)
                      : 'latest'
                  }
                  onChange={(e) =>
                    setSelectedAt(e.target.value === 'latest' ? null : Number(e.target.value))
                  }
                >
                  <option value="latest">Latest · {clock(end)}</option>
                  {timestamps.map((at) => (
                    <option key={at} value={at}>
                      {clock(at)}
                    </option>
                  ))}
                </select>
              </label>
              <dl>
                {series.map((item) => {
                  const value = seriesPoints(item).find((p) => p.at === chosen)?.value ?? null;
                  return (
                    <div key={item.label}>
                      <dt>{item.label}</dt>
                      <dd>{valid(value) ? format(value) : 'Unavailable'}</dd>
                    </div>
                  );
                })}
              </dl>
            </>
          )}
        </details>
      )}
      {series.length > 1 && (
        <div className="ui-chart-legend">
          {series.map((item) => (
            <span key={item.label} data-tone={item.tone}>
              <i />
              {item.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export type ChartBar = {
  id: string;
  label: string;
  value: number | null;
  tone: ChartTone;
  detail?: string;
};
/** Independent values on a common scale. Not a stacked/part-to-whole chart. */
export function MetricBars({
  label,
  rows,
  format,
  maximum,
}: {
  label: string;
  rows: readonly ChartBar[];
  format: (value: number) => string;
  maximum?: number | undefined;
}) {
  const shown = rows.slice(0, 20);
  const scale = Math.max(
    1,
    maximum && Number.isFinite(maximum) ? maximum : 0,
    ...shown.map((row) => (valid(row.value) ? row.value : 0)),
  );
  return (
    <ul className="ui-metric-bars" aria-label={label}>
      {shown.map((row) => (
        <li
          key={row.id}
          data-tone={row.tone}
          style={
            {
              '--chart-fill': valid(row.value) ? `${percentage((row.value / scale) * 100)}%` : '0%',
            } as CSSProperties
          }
        >
          <div className="ui-bar-label">
            <span title={row.label}>
              {row.label}
              {row.detail && <small>{row.detail}</small>}
            </span>
            <strong>{valid(row.value) ? format(row.value) : 'Unavailable'}</strong>
          </div>
          <div className="ui-bar-track" aria-hidden="true">
            <span />
          </div>
        </li>
      ))}
    </ul>
  );
}
