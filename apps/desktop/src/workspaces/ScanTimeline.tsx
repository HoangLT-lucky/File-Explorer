import { useState } from 'react';
import type { UsageHistory } from '@explorer/contracts';
import { formatBytes, formatCount } from '../features/file-format';
import { materialPlatform } from '../shell/material';

type Timeline = { scans: UsageHistory['scans']; from?: string; to?: string };
function endpoint(id: string, from?: string, to?: string) {
  if (id === from && id === to) return 'Both';
  if (id === from) return 'From';
  if (id === to) return 'To';
}
export function HistoryPlot({ scans, from, to }: Timeline) {
  const mac = materialPlatform(navigator.platform) === 'mac';
  const [cursor, setCursor] = useState<number>();
  const inspected = cursor == null ? undefined : scans[cursor];
  const max = Math.max(1, ...scans.map((scan) => Number(scan.bytes)));
  const points = scans.map((scan, i) => ({
    scan,
    x: scans.length === 1 ? 300 : 20 + (i / (scans.length - 1)) * 560,
    y: 140 - (Number(scan.bytes) / max) * 120,
    mark: mac ? endpoint(scan.id, from, to) : undefined,
  }));
  return (
    <div className="storage-history-plot">
      <header className="storage-panel-heading">
        <h2>Observed logical size</h2>
        <strong aria-live="polite">
          {mac && (
            <small>
              {inspected
                ? new Date(inspected.startedAt * 1000).toLocaleString() +
                  (inspected.partial ? ' · Partial' : '')
                : 'Latest'}{' '}
            </small>
          )}
          {formatBytes((inspected ?? scans.at(-1))?.bytes)}
        </strong>
      </header>
      <svg
        className="history-chart"
        viewBox="0 0 600 160"
        role="img"
        tabIndex={mac && scans.length > 1 ? 0 : undefined}
        aria-description={
          mac && scans.length > 1
            ? 'Use Left and Right to inspect scans. Home and End jump to the first and last scans.'
            : undefined
        }
        onPointerMove={
          mac
            ? (event) => {
                const bounds = event.currentTarget.getBoundingClientRect();
                const fraction = (((event.clientX - bounds.left) / bounds.width) * 600 - 20) / 560;
                setCursor(Math.round(Math.max(0, Math.min(1, fraction)) * (scans.length - 1)));
              }
            : undefined
        }
        onPointerLeave={() => setCursor(undefined)}
        onBlur={() => setCursor(undefined)}
        onKeyDown={
          mac
            ? (event) => {
                const last = scans.length - 1;
                const index = cursor ?? last;
                if (event.key === 'ArrowLeft') setCursor(Math.max(0, index - 1));
                else if (event.key === 'ArrowRight') setCursor(Math.min(last, index + 1));
                else if (event.key === 'Home') setCursor(0);
                else if (event.key === 'End') setCursor(last);
                else return;
                event.preventDefault();
                event.stopPropagation();
              }
            : undefined
        }
        aria-label={`Observed logical storage across ${scans.length} scans`}
      >
        {mac && [20, 80, 140].map((y) => <line key={y} x1="20" x2="580" y1={y} y2={y} />)}
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          points={points.map((p) => p.x + ',' + p.y).join(' ')}
        />
        {points.map(({ scan, x, y, mark }) => (
          <circle key={scan.id} cx={x} cy={y} r={mark ? 7 : 4} data-endpoint={mark}>
            <title>
              {mark && mark + ' · '}
              {new Date(scan.startedAt * 1000).toLocaleString()} · {formatBytes(scan.bytes)}
              {scan.partial ? ' · Partial' : ''}
            </title>
          </circle>
        ))}
        {points.map(({ scan, x, y }) =>
          scan === inspected ? (
            <circle
              key={'hover' + scan.id}
              className="history-cursor"
              aria-hidden="true"
              cx={x}
              cy={y}
              r={11}
            />
          ) : null,
        )}
      </svg>
      {mac && (
        <div className="history-axis">
          {points
            .filter((_, i) => i === 0 || i === points.length - 1)
            .map(({ scan }) => (
              <time key={scan.id}>{new Date(scan.startedAt * 1000).toLocaleString()}</time>
            ))}
        </div>
      )}
    </div>
  );
}

export function HistoryEntries({ scans, from, to }: Timeline) {
  const mac = materialPlatform(navigator.platform) === 'mac';
  return (
    <div className="history-list">
      {[...scans].reverse().map((scan) => {
        const mark = mac ? endpoint(scan.id, from, to) : undefined;
        return (
          <div key={scan.id} data-endpoint={mark}>
            <time>{new Date(scan.startedAt * 1000).toLocaleString()}</time>
            <strong>{formatBytes(scan.bytes)}</strong>
            <span>{formatCount(scan.files, 'file')}</span>
            <span>{scan.partial ? 'Partial coverage' : 'Within scan scope'}</span>
            {mac && <span className="history-marker">{mark}</span>}
          </div>
        );
      })}
    </div>
  );
}
