import { useState, type Ref } from 'react';
import { Icon, TrendChart } from '@explorer/ui';
import { formatBytes } from '../features/file-format';
import { energyReading, gpuReading, networkReading } from './hardware-model';
import type { HostHistory } from './monitor-model';
import type { HostSample } from './overview-model';

type Props = { sample: HostSample | undefined; history: HostHistory };
const percent = (value: number) => `${value.toFixed(0)}%`;
const thermalLabels = {
  nominal: 'Normal',
  fair: 'Elevated',
  serious: 'High',
  critical: 'Critical',
} as const;
const gpuIssues = {
  unsupported: 'GPU monitoring is unsupported on this platform.',
  noAccelerator: 'No accelerator reported by the driver.',
  multipleAccelerators: 'Multiple accelerators detected. Combined utilization is unavailable.',
  counterUnavailable: 'The driver did not report a usable utilization counter.',
};
type Energy = ReturnType<typeof energyReading>;
function powerSource({ ac, battery, charging }: Energy) {
  const power =
    ac === true
      ? 'Plugged in'
      : ac === false
        ? battery
          ? 'On battery'
          : 'AC disconnected'
        : 'Power source unknown';
  if (!battery) return power;
  return (
    power +
    ' · ' +
    (charging === true
      ? 'Charging'
      : charging === false
        ? 'Not charging'
        : 'Charging state unknown')
  );
}
const saverLabel = (saver: boolean | null) =>
  saver == null ? 'Unavailable' : saver ? 'On' : 'Off';

function NetworkCard({ sample, history }: Props) {
  const [bits, setBits] = useState(false);
  const { count, receive, send } = networkReading(sample);
  const observed = receive != null || send != null;
  const rate = (value: number | null) => {
    if (value == null) return 'Unavailable';
    if (!bits) return formatBytes(String(Math.round(value))) + '/s';
    const bps = value * 8;
    const scale = bps >= 1e9 ? 3 : bps >= 1e6 ? 2 : bps >= 1000 ? 1 : 0;
    return (
      (bps / 1000 ** scale).toLocaleString(undefined, { maximumFractionDigits: 1 }) +
      ' ' +
      ['bit/s', 'kbit/s', 'Mbit/s', 'Gbit/s'][scale]
    );
  };
  return (
    <article className="monitor-card" data-metric="network" aria-label="Network activity">
      <div className="monitor-card-title">
        <span className="monitor-icon">
          <Icon name="network" />
        </span>
        <h2>Network activity</h2>
        {observed && (
          <select
            aria-label="Network rate units"
            value={bits ? 'bits' : 'bytes'}
            onChange={(e) => setBits(e.target.value === 'bits')}
          >
            <option value="bytes">Bytes/s</option>
            <option value="bits">Bits/s</option>
          </select>
        )}
      </div>
      {observed ? (
        <>
          <div className="monitor-rate-pair">
            <div>
              <span>
                <Icon name="down" /> Received
              </span>
              <strong>{rate(receive)}</strong>
            </div>
            <div>
              <span>
                <Icon name="up" /> Sent
              </span>
              <strong>{rate(send)}</strong>
            </div>
          </div>
          <TrendChart
            label="Network interface throughput history"
            series={[
              { label: 'Received', tone: 'network', points: history.receive },
              { label: 'Sent', tone: 'networkSend', points: history.send },
            ]}
            format={rate}
            inspect
          />
        </>
      ) : (
        <strong className="monitor-value">
          {!sample ? 'Waiting…' : count === 0 ? 'No active interfaces' : 'Unavailable'}
        </strong>
      )}
      <div className="monitor-caption">
        {count == null
          ? sample
            ? 'Interface counters unavailable.'
            : 'Waiting for the first interface sample.'
          : count === 0
            ? 'Loopback traffic is excluded.'
            : `${count} active interface${count === 1 ? '' : 's'} · ${observed ? 'may include virtual traffic' : 'No comparable pair of readings yet.'}`}
      </div>
    </article>
  );
}

function EnergyHistory({ points }: { points: HostHistory['energy'] }) {
  const [open, setOpen] = useState(false);
  if (!points.some((p) => p.thermal != null || p.ac != null || p.saver != null || p.charge != null))
    return null;
  return (
    <details
      className="monitor-readings energy-readings"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>
        <Icon name="battery" /> Power and thermal history
      </summary>
      {open && (
        <ol tabIndex={0} aria-label="Power and thermal readings, newest first">
          {points
            .slice()
            .reverse()
            .map((p, index) => (
              <li key={index}>
                <span>{new Date(p.at).toLocaleTimeString()}</span>
                {p.gap ? (
                  <span>Sampling gap</span>
                ) : (
                  <>
                    <span>{powerSource(p)}</span>
                    <span>
                      {p.battery === false
                        ? 'No battery'
                        : 'Charge · ' + (p.charge == null ? 'Unavailable' : percent(p.charge))}
                    </span>
                    <span>Power saver · {saverLabel(p.saver)}</span>
                    <span>Thermal · {p.thermal ? thermalLabels[p.thermal] : 'Unavailable'}</span>
                  </>
                )}
              </li>
            ))}
        </ol>
      )}
    </details>
  );
}

export function HardwareCards({
  sample,
  history,
  thermalRef,
}: Props & { thermalRef?: Ref<HTMLElement> }) {
  const energy = energyReading(sample);
  const { charge, thermal } = energy;
  const gpu = gpuReading(sample);
  const unknown = sample ? 'Unavailable' : 'Waiting…';
  return (
    <div className="monitor-metrics monitor-hardware" aria-label="Hardware and connectivity">
      <NetworkCard sample={sample} history={history} />
      <article className="monitor-card" data-metric="gpu" aria-label="GPU utilization">
        <div className="monitor-card-title">
          <span className="monitor-icon">
            <Icon name="gpu" />
          </span>
          <h2>GPU utilization</h2>
          <small>Driver</small>
        </div>
        <strong className="monitor-value">{gpu == null ? unknown : percent(gpu)}</strong>
        {sample && (
          <div className="monitor-caption">
            {gpu != null
              ? 'Driver-reported utilization · best effort'
              : sample.gpuIssue
                ? gpuIssues[sample.gpuIssue]
                : 'No supported single-accelerator counter'}
          </div>
        )}
        {gpu != null && (
          <TrendChart
            label="GPU driver utilization history"
            series={[{ label: 'GPU', tone: 'gpu', points: history.gpu }]}
            format={percent}
            maximum={100}
            inspect
          />
        )}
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
          {energy.battery === false ? 'No battery' : charge == null ? unknown : percent(charge)}
        </strong>
        {sample && (
          <>
            <div className="monitor-caption">{powerSource(energy)}</div>
            <div className="monitor-caption">Power saver · {saverLabel(energy.saver)}</div>
          </>
        )}
        {charge != null ? (
          <TrendChart
            label="Battery charge history"
            series={[{ label: 'Charge', tone: 'battery', points: history.battery }]}
            format={percent}
            maximum={100}
            inspect
          />
        ) : (
          sample && (
            <div className="monitor-caption">
              {energy.battery === false
                ? 'No internal battery reported.'
                : energy.battery
                  ? 'Charge level unavailable.'
                  : 'Battery presence unknown.'}
            </div>
          )
        )}
      </article>
      <article
        className="monitor-card monitor-hardware-status"
        data-metric="thermal"
        aria-label="Thermal pressure"
        ref={thermalRef}
        tabIndex={-1}
      >
        <div className="monitor-card-title">
          <span className="monitor-icon">
            <Icon name="thermal" />
          </span>
          <h2>Thermal pressure</h2>
          <small>Host</small>
        </div>
        <strong className="monitor-value" data-thermal={thermal ?? 'unknown'}>
          {thermal ? thermalLabels[thermal] : unknown}
        </strong>
        {thermal ? (
          <>
            <div className="monitor-thermal-levels" aria-label="Thermal pressure levels">
              {Object.entries(thermalLabels).map(([key, label]) => (
                <span key={key} data-level={key} data-active={thermal === key}>
                  {label}
                </span>
              ))}
            </div>
            <div className="monitor-caption">OS thermal state, not a temperature reading.</div>
          </>
        ) : (
          sample && (
            <div className="monitor-caption">
              {sample.thermalSupported === false
                ? 'Thermal monitoring is unsupported on this platform.'
                : 'No thermal state reported by the operating system.'}
            </div>
          )
        )}
      </article>
      <EnergyHistory points={history.energy} />
    </div>
  );
}
