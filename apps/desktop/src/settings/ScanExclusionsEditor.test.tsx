import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ScanExclusionsEditor } from './ScanExclusionsEditor';

it('distinguishes invalid paths from valid analysis names exceeding cleanup limits', () => {
  const { rerender } = render(<ScanExclusionsEditor value="a/b" change={() => {}} />);
  expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByRole('alert')).toHaveTextContent('Invalid exclusion names');
  rerender(<ScanExclusionsEditor value={'界'.repeat(43)} change={() => {}} />);
  expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'false');
  expect(screen.getByRole('alert')).toHaveTextContent('Disk analysis remains available');
  rerender(<ScanExclusionsEditor value={'node_modules\n.cache'} change={() => {}} />);
  expect(screen.getByText('2 / 64 names')).toBeVisible();
  expect(screen.queryByRole('alert')).toBeNull();
});
