import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { UsageView } from '@explorer/contracts';
import { OverviewDistribution, ScanSummary } from './ScanSummary';
import { ScanComparison } from './ScanComparison';

describe('Storage accounting', () => {
  it('keeps cancellation and permission errors visible without guessing allocation', () => {
    render(
      <ScanSummary
        data={{
          nodes: [{ name: 'test', path: { Unix: [47] }, parent: null, bytes: '1000' }],
          files: '1',
          state: 'Cancelled',
          partial: true,
          finished: false,
          excluded: '2',
          errors: '1',
          permissionErrors: '1',
          issues: ['PermissionDenied · /test/private'],
        }}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Partial scan');
    expect(screen.getByText(/PermissionDenied/)).toBeVisible();
    expect(screen.getAllByText('Unknown')).toHaveLength(2);
  });
  it('compares large integer byte counts exactly, flags unequal coverage and changes the baseline', () => {
    const base = {
      id: 'one',
      root: { Unix: [47] },
      label: '/',
      startedAt: 1,
      bytes: '9007199254740992',
      files: '1',
      excluded: '0',
      partial: false,
      state: 'Completed',
    };
    render(
      <ScanComparison
        scans={[
          base,
          { ...base, id: 'two', bytes: '9007199254740993', partial: true, startedAt: 3 },
        ]}
      />,
    );
    expect(screen.getByText('+1 B')).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('Coverage may differ');
    fireEvent.change(screen.getByRole('combobox', { name: 'From scan' }), {
      target: { value: 'two' },
    });
    expect(screen.getByText('Choose two different scans.')).toBeVisible();
  });
});

const data: UsageView = {
  nodes: [{ path: { Unix: [47] }, name: '/', bytes: '1000', allocated: '800' }],
  files: '4',
  errors: '0',
  excluded: '1',
  partial: true,
  finished: true,
  state: 'Succeeded',
  categories: [
    { name: 'Documents', bytes: '300', files: '2' },
    { name: 'Images', bytes: '700', files: '2' },
  ],
  ages: [{ name: 'Under 30 days', bytes: '1000', files: '4' }],
};
it('switches alternative observed distributions without treating them as additive capacity', () => {
  render(<OverviewDistribution data={data} />);
  expect(screen.getAllByRole('progressbar')).toHaveLength(2);
  expect(
    screen.getByRole('progressbar', { name: 'Images share of observed logical bytes' }),
  ).toHaveAttribute('max', '1000');
  fireEvent.click(screen.getByRole('radio', { name: 'Modified age' }));
  expect(screen.queryByText('Images')).not.toBeInTheDocument();
  expect(screen.getAllByRole('progressbar')).toHaveLength(1);
  expect(
    screen.getByRole('progressbar', { name: 'Under 30 days share of observed logical bytes' }),
  ).toHaveAttribute('value', '1000');
});
it('keeps unknown private allocation separate from physical capacity and cleanup', () => {
  render(<ScanSummary data={data} />);
  expect(screen.getByText('Partial scan')).toBeVisible();
  expect(screen.getByText('Estimated private bytes')).toHaveTextContent('Unknown');
  expect(screen.queryByText('Estimated reclaimable')).not.toBeInTheDocument();
});

it('does not misdiagnose a failed scan as a history write failure', () => {
  render(<ScanSummary data={{ ...data, state: 'Failed' }} />);
  expect(screen.getByRole('status')).toHaveTextContent('Scan failed');
  expect(screen.getByRole('status')).toHaveTextContent('Partial scan');
});
