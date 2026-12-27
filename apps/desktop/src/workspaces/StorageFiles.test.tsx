import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { UsageFilesPage } from '@explorer/contracts';
import { storageFiles } from '../gateway';
import { StorageFiles } from './StorageFiles';

vi.mock('../gateway', () => ({ storageFiles: vi.fn(), revealStorageFile: vi.fn() }));
const folder = { Unix: [47, 97] };
const page: UsageFilesPage = {
  jobId: 'scan',
  offset: 0,
  partial: false,
  total: 129,
  items: [
    {
      entry: { id: 'a', name: 'photo.jpg', kind: 'File', path: folder, bytes: '100' },
      parentPath: folder,
      category: 'Images',
      usage: 'InferredInactivity',
    },
  ],
};
const props = { jobId: 'scan', revision: '1', add: vi.fn(), reveal: vi.fn() };

it('discards obsolete evidence and actions immediately on a filter change', async () => {
  vi.mocked(storageFiles).mockResolvedValue(page);
  render(<StorageFiles {...props} mode="unused" />);
  fireEvent.click(await screen.findByRole('button', { name: /photo.jpg/ }));
  expect(screen.getByRole('region', { name: 'Usage evidence' })).toBeVisible();
  vi.mocked(storageFiles).mockResolvedValue({ ...page, total: 0, items: [] });
  fireEvent.change(screen.getByRole('combobox', { name: 'Inactivity threshold' }), {
    target: { value: '730' },
  });
  expect(screen.queryByRole('region', { name: 'Usage evidence' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Add to review' })).toBeNull();
  expect(await screen.findByText('No matching observations')).toBeVisible();
});

it('shows labeled relative size bars and clears evidence on pagination', async () => {
  vi.mocked(storageFiles).mockResolvedValue(page);
  render(<StorageFiles {...props} mode="large" />);
  await screen.findByRole('rowheader');
  fireEvent.click(screen.getByRole('button', { name: 'File size chart' }));
  const chart = screen.getByLabelText('File size chart', { selector: 'div' });
  expect(within(chart).getByRole('progressbar')).toHaveAttribute('value', '100');
  fireEvent.click(within(chart).getByRole('button', { name: 'Inspect photo.jpg' }));
  expect(screen.getByRole('region', { name: 'Usage evidence' })).toBeVisible();
  vi.mocked(storageFiles).mockResolvedValue({ ...page, offset: 128, items: [] });
  fireEvent.click(screen.getByRole('button', { name: 'Next files' }));
  expect(screen.queryByRole('region', { name: 'Usage evidence' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Add to review' })).toBeNull();
  expect(await screen.findByText('129–129 of 129')).toBeVisible();
});

it('filters the entire retained catalog before pagination and immediately invalidates prior evidence', async () => {
  vi.mocked(storageFiles).mockResolvedValue(page);
  render(<StorageFiles {...props} mode="large" />);
  fireEvent.click(await screen.findByRole('button', { name: /photo.jpg/ }));
  expect(screen.getByRole('region', { name: 'Usage evidence' })).toBeVisible();
  vi.mocked(storageFiles).mockResolvedValue({ ...page, total: 0, items: [] });
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search large files' }), {
    target: { value: 'holiday' },
  });
  fireEvent.change(screen.getByRole('combobox', { name: 'File type' }), {
    target: { value: 'Images' },
  });
  fireEvent.change(screen.getByRole('combobox', { name: 'Minimum file size' }), {
    target: { value: '1000000' },
  });
  expect(screen.queryByRole('region', { name: 'Usage evidence' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Add to review' })).toBeNull();
  expect(await screen.findByText('No matching observations')).toBeVisible();
  expect(storageFiles).toHaveBeenLastCalledWith('scan', 'large', 180, 0, {
    query: 'holiday',
    category: 'Images',
    minBytes: '1000000',
  });
  vi.mocked(storageFiles).mockResolvedValue(page);
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(await screen.findByRole('rowheader')).toHaveTextContent('photo.jpg');
  expect(storageFiles).toHaveBeenLastCalledWith('scan', 'large', 180, 0, {});
});
it('rejects mismatched scan response identity and offers retry', async () => {
  vi.mocked(storageFiles).mockResolvedValue({ ...page, jobId: 'old' });
  render(<StorageFiles {...props} mode="large" />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Scan results changed');
  expect(screen.queryByRole('button', { name: 'Add to review' })).toBeNull();
  vi.mocked(storageFiles).mockResolvedValue(page);
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByRole('rowheader')).toHaveTextContent('photo.jpg');
});

it('scales bars relative to the largest file even if it arrives after the first row', async () => {
  const first = page.items[0]!;
  vi.mocked(storageFiles).mockResolvedValue({
    ...page,
    total: 2,
    items: [
      first,
      { ...first, entry: { ...first.entry, id: 'b', name: 'large.jpg', bytes: '400' } },
    ],
  });
  render(<StorageFiles {...props} mode="large" />);
  const row = await screen.findByRole('row', { name: /photo.jpg/ });
  expect(row.querySelector('.usage-share-track span')).toHaveStyle({ width: '25%' });
  fireEvent.click(screen.getByRole('button', { name: 'File size chart' }));
  const bar = screen.getByRole('progressbar', { name: 'photo.jpg relative size' });
  expect(bar).toHaveAttribute('max', '400');
  expect(bar).toHaveAttribute('value', '100');
});
