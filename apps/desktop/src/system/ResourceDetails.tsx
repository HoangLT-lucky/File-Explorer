import { useState } from 'react';
import { Icon, TrendChart } from '@explorer/ui';
import type { SystemInventoryView } from '@explorer/contracts';
import { formatBytes } from '../features/file-format';
import { numberValue, type HostHistory } from './monitor-model';

type Sample = Extract<SystemInventoryView, { kind: 'resources' }>['data'];
const bytes = (n: number) => formatBytes(String(Math.round(n)));
const rate = (n: number | null) => (n == null ? 'Unavailable' : bytes(n) + '/s');
const pressureLabels = { normal: 'Normal', warning: 'Warning', critical: 'Critical' } as const;
export function ResourceDetails({
  sample,
  history,
}: {
  sample: Sample | undefined;
  history: HostHistory;
}) {
  const [open, setOpen] = useState(false);
  const [deviceId, setDeviceId] = useState('');
  const devices = sample?.diskDevices ?? [];
  const selected = devices.find((device) => device.id === deviceId) ?? devices[0];
  const deviceHistory = selected ? history.devices[selected.id] : undefined;
  const coreValues = sample?.corePercent ?? [];
  const swap = numberValue(sample?.swapUsed);
  const swapTotal = numberValue(sample?.swapTotal);
  const pressure = sample?.memoryPressure;
  return (
    <details className="monitor-advanced" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>
        <Icon name="analyze" /> Resource details <span>CPU cores · Memory · Disk devices</span>
      </summary>
      {open && (
        <div className="monitor-advanced-grid">
          <article className="monitor-card" data-metric="cpu" aria-label="Logical CPU cores">
            <div className="monitor-card-title">
              <span className="monitor-icon">
                <Icon name="activity" />
              </span>
              <h2>Logical CPU cores</h2>
              <small>{coreValues.length || 'Unavailable'}</small>
            </div>
            {coreValues.length ? (
              <div className="monitor-core-grid">
                {coreValues.map((value, index) => {
                  const valid =
                    value != null && Number.isFinite(value) && value >= 0 && value <= 100;
                  return (
                    <div className="monitor-core" key={index}>
                      <span>Core {index + 1}</span>
                      <strong>{valid ? value.toFixed(0) + '%' : '—'}</strong>
                      <progress
                        aria-label={`Core ${index + 1} utilization`}
                        value={valid ? value : undefined}
                        max={100}
                        hidden={!valid}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="ui-chart-empty">Per-core counters unavailable</div>
            )}
            <div className="monitor-caption">Individual logical processors, 0–100% busy time.</div>
          </article>
          <article
            className="monitor-card"
            data-metric="memory"
            aria-label="Swap and memory pressure"
          >
            <div className="monitor-card-title">
              <span className="monitor-icon">
                <Icon name="desktop" />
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
                <strong>{swap == null ? 'Unavailable' : bytes(swap)}</strong>
              </div>
            </div>
            <div className="monitor-caption">
              {swapTotal == null
                ? 'Swap capacity unavailable'
                : `Swap capacity · ${bytes(swapTotal)}`}
            </div>
            <TrendChart
              label="Swap usage history"
              series={[{ label: 'Swap used', tone: 'memory', points: history.swap }]}
              format={bytes}
              maximum={swapTotal ?? undefined}
              inspect
            />
            <div className="monitor-caption">
              OS-reported pressure, not inferred from free memory.
            </div>
          </article>
          <article
            className="monitor-card monitor-device-detail"
            data-metric="disk"
            aria-label="Physical disk I/O"
          >
            <div className="monitor-card-title">
              <span className="monitor-icon">
                <Icon name="drive" />
              </span>
              <h2>Physical disk I/O</h2>
              <small>{devices.length} observed</small>
            </div>
            {selected ? (
              <>
                <select
                  aria-label="Select disk device"
                  value={selected.id}
                  onChange={(e) => setDeviceId(e.target.value)}
                >
                  {devices.map((device) => (
                    <option key={device.id} value={device.id}>
                      {device.name}
                    </option>
                  ))}
                </select>
                <div className="monitor-rate-pair">
                  <div>
                    <span>
                      <Icon name="down" /> Read
                    </span>
                    <strong>{rate(numberValue(selected.readBytesPerSecond))}</strong>
                  </div>
                  <div>
                    <span>
                      <Icon name="up" /> Write
                    </span>
                    <strong>{rate(numberValue(selected.writeBytesPerSecond))}</strong>
                  </div>
                </div>
                <TrendChart
                  label={`${selected.name} physical disk throughput history`}
                  series={[
                    { label: 'Read', tone: 'disk', points: deviceHistory?.read ?? [] },
                    { label: 'Write', tone: 'write', points: deviceHistory?.write ?? [] },
                  ]}
                  format={rate}
                  inspect
                />
              </>
            ) : (
              <div className="ui-chart-empty">Physical device counters unavailable</div>
            )}
            <div className="monitor-caption">
              Whole-device driver counters, not per-volume or per-process traffic.
            </div>
          </article>
        </div>
      )}
    </details>
  );
}
