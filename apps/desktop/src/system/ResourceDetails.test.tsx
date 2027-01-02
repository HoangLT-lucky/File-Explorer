import { useState } from 'react';
import { useDiskMonitor } from './useDiskMonitor';
import type { HostSample } from './overview-model';
import type { HostHistory } from './monitor-model';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ResourceDetails } from './ResourceDetails';
import { appendHostSample, emptyHostHistory } from './monitor-model';

function TestDetails({ sample, history }: { sample: HostSample; history: HostHistory }) {
  const [id, select] = useState<string>();
  const disk = useDiskMonitor({ sample, history, selected: id, select });
  return <ResourceDetails sample={sample} history={history} disk={disk} />;
}

it('expands actual core and memory metrics; selects independent device histories', async () => {
  const sample = {
    corePercent: [0, 100, null],
    memoryPressure: 'warning' as const,
    swapUsed: '0',
    swapTotal: '1000000000',
    diskDevices: [
      { id: 'a', name: 'disk0', readBytesPerSecond: '1000', writeBytesPerSecond: '0' },
      { id: 'b', name: 'disk4', readBytesPerSecond: '2000', writeBytesPerSecond: '3000' },
    ],
  };
  render(<TestDetails sample={sample} history={appendHostSample(emptyHostHistory, 1, sample)} />);
  expect(screen.queryByRole('article', { name: 'Logical CPU cores' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByText('Resource details', { exact: false }));
  const cores = await screen.findByRole('article', { name: 'Logical CPU cores' });
  expect(within(cores).getByRole('progressbar', { name: 'Core 1 utilization' })).toHaveAttribute(
    'value',
    '0',
  );
  expect(within(cores).getByRole('progressbar', { name: 'Core 2 utilization' })).toHaveAttribute(
    'value',
    '100',
  );
  expect(
    within(cores).queryByRole('progressbar', { name: 'Core 3 utilization' }),
  ).not.toBeInTheDocument();
  expect(screen.getByText('Warning')).toBeVisible();
  fireEvent.change(screen.getByRole('combobox', { name: 'Select disk device' }), {
    target: { value: 'b' },
  });
  expect(screen.getByRole('img', { name: /disk4 physical disk throughput history/ })).toBeVisible();
});

it('inspects one logical CPU at a time and resets the selector after topology changes', async () => {
  const sample = {
    cpuPercent: 45,
    cpuUserPercent: 40,
    cpuSystemPercent: 5,
    corePercent: [0, 90, null],
  };
  const history = appendHostSample(emptyHostHistory, 1, sample);
  const view = render(<TestDetails sample={sample} history={history} />);
  fireEvent.click(screen.getByText(/Resource details/));
  const panel = within(await screen.findByRole('article', { name: 'Logical CPU cores' }));
  expect(panel.getByRole('img', { name: /Host CPU time history.*40.0%.*5.0%/ })).toBeVisible();
  const field = () => panel.getByRole('combobox', { name: 'Logical CPU for history' });
  fireEvent.change(field(), { target: { value: '1' } });
  expect(panel.getByRole('img', { name: /Core 2 CPU history.*90.0%/ })).toBeVisible();
  expect(panel.queryByRole('img', { name: /Core 1 CPU history/ })).toBeNull();
  fireEvent.change(field(), { target: { value: '2' } });
  expect(panel.getByText('No observations yet')).toBeVisible();
  const next = { corePercent: [0] };
  view.rerender(<TestDetails sample={next} history={appendHostSample(history, 2, next)} />);
  expect(field()).toHaveValue('0');
  expect(panel.getByRole('img', { name: /Core 1 CPU history.*1 readings.*0.0%/ })).toBeVisible();
});

it('keeps unsupported counters explicit without inventing core identities', async () => {
  render(<TestDetails sample={{ cpuPercent: 25 }} history={emptyHostHistory} />);
  fireEvent.click(screen.getByText(/Resource details/));
  expect(await screen.findByText('Per-core counters unavailable')).toBeVisible();
  expect(screen.getByText('User and system counters unavailable')).toBeVisible();
  expect(screen.queryByRole('combobox', { name: 'Logical CPU for history' })).toBeNull();
});
