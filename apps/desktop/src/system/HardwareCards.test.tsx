import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { HardwareCards } from './HardwareCards';
import { appendHostSample, emptyHostHistory } from './monitor-model';

it('renders real rates, battery charge, power status and pressure without suggesting Celsius', () => {
  const sample = {
    gpuPercent: 24,
    networkReceiveBytesPerSecond: '12000',
    networkSendBytesPerSecond: '0',
    networkInterfaceCount: 2,
    batteryPresent: true,
    batteryPercent: 80,
    batteryCharging: false,
    onAcPower: true,
    thermalState: 'serious' as const,
  };
  render(<HardwareCards sample={sample} history={appendHostSample(emptyHostHistory, 1, sample)} />);
  const network = screen.getByRole('article', { name: 'Network activity' });
  expect(within(network).getAllByText('12 KB/s')[0]).toBeVisible();
  expect(within(network).getAllByText('0 B/s').length).toBeGreaterThan(0);
  const battery = screen.getByRole('article', { name: 'Battery and power' });
  expect(within(battery).getByText('80%')).toBeVisible();
  expect(within(battery).getByText('Plugged in · Not charging')).toBeVisible();
  expect(screen.getByText('OS thermal state, not a temperature reading.')).toBeVisible();
  expect(
    screen.getByRole('img', { name: /GPU driver utilization history.*latest 24%/ }),
  ).toBeVisible();
});
it('does not fabricate readings for absent or invalid sensors', () => {
  const sample = { batteryPresent: false, batteryPercent: 80, gpuPercent: 101 };
  const history = appendHostSample(emptyHostHistory, 1, sample);
  expect(history.battery[0]?.value).toBeNull();
  expect(history.gpu[0]?.value).toBeNull();
  expect(history.receive[0]?.value).toBeNull();
  render(<HardwareCards sample={sample} history={history} />);
  expect(screen.getByText('No battery')).toBeVisible();
  expect(screen.getByText('No supported single-accelerator counter')).toBeVisible();
  expect(screen.queryByRole('img', { name: /Battery charge history/ })).not.toBeInTheDocument();
  expect(
    screen.queryByRole('img', { name: /Network interface throughput history/ }),
  ).not.toBeInTheDocument();
});

it('distinguishes a zero rate, an empty interface list and a missing baseline', () => {
  const active = { networkInterfaceCount: 1, networkReceiveBytesPerSecond: '0' };
  const history = appendHostSample(emptyHostHistory, 1, active);
  const view = render(<HardwareCards sample={active} history={history} />);
  const panel = within(screen.getByRole('article', { name: 'Network activity' }));
  expect(
    panel.getByRole('img', { name: /Received: .*latest 0 B.*Sent: unavailable/ }),
  ).toBeVisible();
  expect(panel.getByText(/1 active interface ·/)).toBeVisible();
  const empty = { ...active, networkInterfaceCount: 0 };
  const next = appendHostSample(history, 2, empty);
  expect(next.receive.at(-1)?.value).toBeNull();
  view.rerender(<HardwareCards sample={empty} history={next} />);
  expect(panel.getByText('No active interfaces')).toBeVisible();
  expect(panel.queryByRole('img')).toBeNull();
  view.rerender(<HardwareCards sample={{ networkInterfaceCount: 1 }} history={next} />);
  expect(panel.getByText(/No comparable pair/)).toBeVisible();
  view.rerender(<HardwareCards sample={{}} history={next} />);
  expect(panel.getByText('Interface counters unavailable.')).toBeVisible();
  expect(panel.queryByRole('combobox')).toBeNull();
});

it('hides old GPU and thermal charts when reporting support changes', () => {
  const available = { gpuPercent: 0, thermalState: 'nominal' as const };
  const history = appendHostSample(emptyHostHistory, 1, available);
  const view = render(<HardwareCards sample={available} history={history} />);
  const gpu = within(screen.getByRole('article', { name: 'GPU utilization' }));
  expect(gpu.getByRole('img', { name: /latest 0%/ })).toBeVisible();
  for (const [gpuIssue, reason] of [
    ['multipleAccelerators', /Multiple accelerators/],
    ['noAccelerator', /No accelerator/],
    ['unsupported', /unsupported/],
    ['counterUnavailable', /usable utilization counter/],
  ] as const) {
    const sample = { ...available, gpuIssue, thermalSupported: false };
    const next = appendHostSample(history, 2, sample);
    expect(next.gpu.at(-1)?.value).toBeNull();
    expect(next.energy.at(-1)?.thermal).toBeNull();
    view.rerender(<HardwareCards sample={sample} history={next} />);
    expect(gpu.queryByRole('img')).toBeNull();
    expect(gpu.getByText(reason)).toBeVisible();
    expect(screen.getByText(/Thermal monitoring is unsupported/)).toBeVisible();
    expect(screen.queryByText('Normal')).toBeNull();
  }
});

it('keeps power source and saver independent of unknown battery presence', () => {
  const sample = { onAcPower: false, powerSaver: false, batteryCharging: true, batteryPercent: 75 };
  render(<HardwareCards sample={sample} history={appendHostSample(emptyHostHistory, 1, sample)} />);
  const panel = within(screen.getByRole('article', { name: 'Battery and power' }));
  expect(panel.getByText('AC disconnected')).toBeVisible();
  expect(panel.getByText('Power saver · Off')).toBeVisible();
  expect(panel.getByText('Battery presence unknown.')).toBeVisible();
  expect(panel.queryByText(/Charging|On battery|75%/)).toBeNull();
});

it('bounds energy history and keeps sampling gaps separate from unavailable sensors', () => {
  let history = emptyHostHistory;
  for (let i = 0; i < 70; i++)
    history = appendHostSample(history, i, {
      batteryPresent: true,
      batteryPercent: 0,
      powerSaver: true,
      thermalState: 'serious',
    });
  history = appendHostSample(history, 70);
  history = appendHostSample(history, 71, {});
  expect(history.energy).toHaveLength(60);
  expect(history.energy[0]).toMatchObject({ at: 12, charge: 0, saver: true, thermal: 'serious' });
  expect(history.energy.at(-2)).toMatchObject({ gap: true, charge: null, saver: null });
  expect(history.energy.at(-1)).toMatchObject({ gap: false, charge: null, saver: null });
});

it('never charts invalid byte rates or impossible interface counts', () => {
  for (const networkInterfaceCount of [0, -1, 1.5, 4097, null]) {
    const history = appendHostSample(emptyHostHistory, 1, {
      networkInterfaceCount,
      networkReceiveBytesPerSecond: '10',
    });
    expect(history.receive[0]?.value).toBeNull();
  }
  for (const value of ['-1', '1e3', '9007199254740992', '']) {
    const history = appendHostSample(emptyHostHistory, 1, {
      networkInterfaceCount: 1,
      networkSendBytesPerSecond: value,
    });
    expect(history.send[0]?.value).toBeNull();
  }
});
