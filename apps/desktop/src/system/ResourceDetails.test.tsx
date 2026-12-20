import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ResourceDetails } from './ResourceDetails';
import { appendHostSample, emptyHostHistory } from './monitor-model';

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
  render(
    <ResourceDetails sample={sample} history={appendHostSample(emptyHostHistory, 1, sample)} />,
  );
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
