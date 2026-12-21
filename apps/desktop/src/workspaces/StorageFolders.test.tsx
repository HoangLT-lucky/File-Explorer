import { render, screen, fireEvent, within } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import type { UsageView } from '@explorer/contracts';
import { StorageFolders } from './StorageFolders';
const root = { Unix: [47] };
const a = {
  id: 1,
  name: 'Images',
  path: { Unix: [47, 105] },
  bytes: '7000000',
  allocated: '2000',
  files: '3',
};
const b = {
  id: 2,
  name: 'Documents',
  path: { Unix: [47, 100] },
  bytes: '3000000',
  allocated: '5000',
};
const data: UsageView = {
  jobId: '1',
  nodes: [{ path: root, name: '/', bytes: '10000000' }],
  files: '4',
  errors: '0',
  excluded: '0',
  partial: false,
  finished: true,
};
it('filters and sorts the bounded ranked folders, navigates by given scan id, and protects stale actions', () => {
  const open = vi.fn();
  const reveal = vi.fn();
  const props = { data, folders: [a, b], stale: false, open, reveal };
  const { rerender } = render(<StorageFolders {...props} />);
  expect(screen.getByText('Nested folder totals overlap', { exact: false })).toBeVisible();
  const table = screen.getByRole('table', { name: 'Largest folders' });
  expect(within(table).getAllByRole('rowheader')[0]).toHaveTextContent('Images');
  fireEvent.change(screen.getByRole('combobox', { name: 'Sort folders' }), {
    target: { value: 'allocated' },
  });
  expect(within(table).getAllByRole('rowheader')[0]).toHaveTextContent('Documents');
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search largest folders' }), {
    target: { value: 'images' },
  });
  expect(within(table).getAllByRole('rowheader')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Images' }));
  expect(open).toHaveBeenCalledWith(1);
  fireEvent.click(screen.getByRole('button', { name: 'Folder size chart' }));
  expect(screen.getByRole('progressbar')).toHaveAttribute('max', '10000000');
  fireEvent.click(screen.getByRole('button', { name: 'Open folder Images' }));
  expect(reveal).toHaveBeenCalledWith(a.path);
  rerender(<StorageFolders {...props} stale />);
  expect(screen.getByRole('button', { name: 'Open folder Images' })).toBeDisabled();
  fireEvent.change(screen.getByRole('combobox', { name: 'Minimum folder size' }), {
    target: { value: '100000000' },
  });
  expect(screen.getByText('No matching folders')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(screen.getAllByRole('rowheader')).toHaveLength(2);
});
