import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ScanSummary } from './ScanSummary';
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
