import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi, beforeEach } from 'vitest';
import { manageArchive } from '../gateway';
import { emptySelection, PageCache } from '../features/explorer-model';
import { ArchiveDialog } from './ArchiveDialog';
import type { ArchivePage } from '@explorer/contracts';

vi.mock('../gateway', () => ({ manageArchive: vi.fn() }));
const page: ArchivePage = {
  scan: 'session',
  parent: '',
  count: 1,
  offset: 0,
  total: '7',
  entries: [{ directory: false, path: 'note.txt', bytes: '7' }],
};
const api = vi.mocked(manageArchive);
beforeEach(() => {
  api.mockReset();
  localStorage.clear();
});
function open() {
  render(
    <ArchiveDialog
      snapshot="20"
      selection={{ ...emptySelection(), start: 0, end: 0 }}
      cache={new PageCache()}
      total={1}
      refresh={() => {}}
    />,
  );
  const dialog = document.querySelector('dialog')!;
  dialog.showModal = () => {
    dialog.open = true;
  };
  fireEvent.click(screen.getByRole('button', { name: 'Archives' }));
}
it('enforces limits, clears passwords on format change and sends the selected level', async () => {
  api.mockResolvedValueOnce({ ...page, output: 'Archive.tar.gz' });
  open();
  fireEvent.change(screen.getByLabelText('Password (optional)'), {
    target: { value: 'test-secret' },
  });
  fireEvent.change(screen.getByLabelText('Format'), { target: { value: 'TarGz' } });
  expect(screen.queryByLabelText('Password (optional)')).toBeNull();
  fireEvent.change(screen.getByLabelText('Compression level'), { target: { value: '8' } });
  fireEvent.change(screen.getByLabelText('Entries'), { target: { value: '0' } });
  expect(screen.getByText('Create archive')).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Entries'), { target: { value: '71' } });
  fireEvent.click(screen.getByText('Create archive'));
  expect(await screen.findByText('Archive.tar.gz')).toBeVisible();
  expect(api).toHaveBeenCalledWith(
    '20',
    expect.objectContaining({
      indices: [0],
      format: 'TarGz',
      password: '',
      level: 8,
      limits: expect.objectContaining({ entries: 71 }),
    }),
    expect.anything(),
    expect.anything(),
  );
  expect(JSON.stringify(localStorage)).not.toContain('test-secret');
});
it('cancels and ignores a late listing', async () => {
  api.mockImplementationOnce(
    async (_, __, signal) =>
      new Promise((resolve) => signal.addEventListener('abort', () => resolve(page))),
  );
  open();
  fireEvent.click(screen.getByText('Browse & extract'));
  fireEvent.click(screen.getByText('Open archive'));
  fireEvent.click(screen.getByText('Cancel operation'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Cancelled');
  expect(screen.queryByText('note.txt')).toBeNull();
});
it('requires an explicit extract all and keeps conflict choices on retry', async () => {
  api
    .mockResolvedValueOnce(page)
    .mockRejectedValueOnce({
      code: 'InvalidRequest',
      message: 'Destination exists.',
      retryable: false,
    })
    .mockResolvedValueOnce({ ...page, output: 'Extracted (2)' });
  open();
  fireEvent.click(screen.getByText('Browse & extract'));
  fireEvent.click(screen.getByText('Open archive'));
  fireEvent.click(await screen.findByText('Extract all'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Destination exists.');
  fireEvent.change(screen.getByLabelText('If name exists'), { target: { value: 'both' } });
  fireEvent.click(screen.getByText('Extract all'));
  expect(await screen.findByText('Extracted (2)')).toBeVisible();
  expect(api).toHaveBeenLastCalledWith(
    '20',
    expect.objectContaining({ type: 'extract', all: true, both: true, paths: [] }),
    expect.anything(),
    expect.anything(),
  );
});

it('keeps advanced limits collapsed and output controls separate from compression options', () => {
  open();
  const advanced = document.querySelector('details.archive-advanced')!;
  expect(advanced).not.toHaveAttribute('open');
  expect(screen.getByLabelText('Format')).toBeVisible();
  expect(screen.getByText('Archive name')).toBeVisible();
  expect(screen.getByText('Create archive')).toBeEnabled();
});
