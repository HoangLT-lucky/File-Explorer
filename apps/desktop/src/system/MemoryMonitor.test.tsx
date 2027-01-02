import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { HostMemory, MemoryCounters, MemoryDetails } from './MemoryMonitor';
import { appendHostSample, emptyHostHistory } from './monitor-model';

it('shows only supported Windows counters and explains shared standby pages', () => {
  const sample = {
    memoryTotal: '16000000000',
    memoryAvailable: '9000000000',
    memorySystemCache: '12000000000',
  };
  const history = appendHostSample(emptyHostHistory, 1, sample);
  render(
    <>
      <HostMemory sample={sample} history={history} onDetails={() => {}} />
      <MemoryDetails sample={sample} history={history} ref={null} />
      <MemoryCounters sample={sample} onApps={undefined} />
    </>,
  );
  expect(screen.getByRole('img', { name: /Available memory history.*9 GB/ })).toBeVisible();
  expect(screen.getByText(/both include standby pages/)).toBeVisible();
  expect(screen.getByText('Swap usage unavailable')).toBeVisible();
  expect(screen.getByText('Swap capacity unavailable')).toBeVisible();
  expect(screen.queryByText('Pressure history')).toBeNull();
  expect(screen.queryByText('Wired pages')).toBeNull();
  expect(screen.queryByRole('button', { name: 'View app resident RAM' })).toBeNull();
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'memorySystemCache' } });
  expect(screen.getByRole('img', { name: /System cache history.*12 GB/ })).toBeVisible();
});

it('keeps the selected counter when the current reading is missing and clears it after history expires', () => {
  const sample = { memoryTotal: '100', memoryActive: '70', memoryWired: '20' };
  const history = appendHostSample(emptyHostHistory, 1, sample);
  const renderHost = (data: typeof history, reading: Partial<typeof sample>) => (
    <HostMemory sample={reading} history={data} onDetails={() => {}} />
  );
  const view = render(renderHost(history, sample));
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'memoryWired' } });
  const next = { memoryActive: '10' };
  view.rerender(renderHost(appendHostSample(history, 2, next), next));
  expect(screen.getByRole('combobox')).toHaveValue('memoryWired');
  expect(screen.getByText('Unavailable', { selector: 'div.memory-selector strong' })).toBeVisible();
  view.rerender(renderHost(appendHostSample(emptyHostHistory, 65, next), next));
  expect(screen.getByRole('combobox')).toHaveValue('memoryActive');
  view.rerender(renderHost(emptyHostHistory, { memoryTotal: '100' }));
  expect(screen.getByText('Capacity only')).toBeVisible();
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(screen.queryByRole('img')).toBeNull();
});
