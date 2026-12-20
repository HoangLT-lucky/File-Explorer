import { Icon, TrendChart } from '@explorer/ui';
import type { SystemInventoryView } from '@explorer/contracts';
import { formatBytes } from '../features/file-format';
import { type HostHistory, numberValue, validBattery, validGpu } from './monitor-model';

type Sample = Extract<SystemInventoryView, { kind: 'resources' }>['data'];
const rate = (value: number | null) =>
  value == null ? 'Unavailable' : formatBytes(String(Math.round(value))) + '/s';
const percent = (value: number) => `${value.toFixed(0)}%`;
const thermalLabels = {
  nominal: 'Normal',
  fair: 'Elevated',
  serious: 'High',
  critical: 'Critical',
} as const;
export function HardwareCards({
  sample,
  history,
}: {
  sample: Sample | undefined;
  history: HostHistory;
}) {
  const charge = validBattery(sample);
  const gpu = validGpu(sample);
  const power =
    sample?.onAcPower === true
      ? 'Plugged in'
      : sample?.onAcPower === false
        ? 'On battery'
        : 'Power source unknown';
  const charging =
    sample?.batteryCharging === true
      ? 'Charging'
      : sample?.batteryCharging === false
        ? 'Not charging'
        : 'Charging state unknown';
  const thermal = sample?.thermalState;
  return (
    <div className="monitor-metrics monitor-hardware" aria-label="Hardware and connectivity">
      <article className="monitor-card" data-metric="network" aria-label="Network activity">
        <div className="monitor-card-title">
          <span className="monitor-icon">
            <Icon name="network" />
          </span>
          <h2>Network activity</h2>
          <small>Interfaces</small>
        </div>
        <div className="monitor-rate-pair">
          <div>
            <span>
              <Icon name="down" /> Received
            </span>
            <strong>{rate(numberValue(sample?.networkReceiveBytesPerSecond))}</strong>
          </div>
          <div>
            <span>
              <Icon name="up" /> Sent
            </span>
            <strong>{rate(numberValue(sample?.networkSendBytesPerSecond))}</strong>
          </div>
        </div>
        <TrendChart
          label="Network interface throughput history"
          series={[
            { label: 'Received', tone: 'network', points: history.receive },
            { label: 'Sent', tone: 'networkSend', points: history.send },
          ]}
          format={rate}
        />
        <div className="monitor-caption">
          {sample?.networkInterfaceCount != null
            ? `${sample.networkInterfaceCount} active interfaces · may include virtual traffic`
            : 'Interface sample unavailable'}
        </div>
      </article>
      <article className="monitor-card" data-metric="gpu" aria-label="GPU utilization">
        <div className="monitor-card-title">
          <span className="monitor-icon">
            <Icon name="gpu" />
          </span>
          <h2>GPU utilization</h2>
          <small>Driver</small>
        </div>
        <strong className="monitor-value">{gpu == null ? 'Unavailable' : percent(gpu)}</strong>
        <div className="monitor-caption">
          {gpu == null
            ? 'No supported single-accelerator counter'
            : 'Driver-reported utilization · best effort'}
        </div>
        <TrendChart
          label="GPU driver utilization history"
          series={[{ label: 'GPU', tone: 'gpu', points: history.gpu }]}
          format={percent}
          maximum={100}
        />
      </article>
      <article className="monitor-card" data-metric="battery" aria-label="Battery and power">
        <div className="monitor-card-title">
          <span className="monitor-icon">
            <Icon name="battery" />
          </span>
          <h2>Battery &amp; power</h2>
          <small>Host</small>
        </div>
        <strong className="monitor-value">
          {sample?.batteryPresent === false
            ? 'No battery'
            : charge == null
              ? 'Unavailable'
              : percent(charge)}
        </strong>
        <div className="monitor-caption">
          {power}
          {sample?.batteryPresent === true ? ` · ${charging}` : ''}
        </div>
        {sample?.batteryPresent === false ? (
          <p className="monitor-caption">No internal battery reported.</p>
        ) : (
          <TrendChart
            label="Battery charge history"
            series={[{ label: 'Charge', tone: 'battery', points: history.battery }]}
            format={percent}
            maximum={100}
          />
        )}
      </article>
      <article
        className="monitor-card monitor-hardware-status"
        data-metric="thermal"
        aria-label="Thermal pressure"
      >
        <div className="monitor-card-title">
          <span className="monitor-icon">
            <Icon name="thermal" />
          </span>
          <h2>Thermal pressure</h2>
          <small>Host</small>
        </div>
        <strong className="monitor-value" data-thermal={thermal ?? 'unknown'}>
          {thermal ? thermalLabels[thermal] : 'Unavailable'}
        </strong>
        <div className="monitor-thermal-levels" aria-label="Thermal pressure levels">
          {Object.entries(thermalLabels).map(([key, label]) => (
            <span key={key} data-level={key} data-active={thermal === key}>
              {label}
            </span>
          ))}
        </div>
        <div className="monitor-caption">OS thermal state, not a temperature reading.</div>
      </article>
    </div>
  );
}
