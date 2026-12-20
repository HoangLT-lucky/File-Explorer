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
