import { expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { DuplicateWorkspace } from './DuplicateWorkspace';
import { duplicateFiles } from '../gateway';
import type { DuplicatePage } from '@explorer/contracts';

vi.mock('../gateway', () => ({
  browseDirectory: async () => ({ snapshot: '8', path: { Unix: [47, 65] } }),
  releaseDirectory: async () => {},
  duplicateFiles: vi.fn(),
}));
const result: DuplicatePage = {
  scan: 'session',
  group: 0,
  members: 3,
  visited: 3,
  hashed: 3,
  sampled: 3,
  skipped: 1,
  exact: 0,
  similar: 1,
  name: 0,
  links: 0,
  distance: 4,
  trashed: false,
  pair: ['Album/photo.jpg', 'small.jpg'].map((path, index) => ({
    path,
    index,
    bytes: '42',
    modified: 1700000000,
    dimensions: '100 × 100',
  })),
};
beforeEach(() => {
  localStorage.clear();
  vi.mocked(duplicateFiles).mockReset();
});
async function start() {
  render(<DuplicateWorkspace location={{ label: 'A', path: null }} />);
  const scan = screen.getByRole('button', { name: 'Scan folder' });
  await waitFor(() => expect(scan).toBeEnabled());
  return scan;
}
it('sends exclusions, threshold and preference rules, keeps suggestions advisory and persists summaries only', async () => {
  vi.mocked(duplicateFiles).mockResolvedValue(result);
  const scan = await start();
  fireEvent.click(screen.getByText(/Scan options/));
  fireEvent.change(screen.getByLabelText('Exclude names'), { target: { value: 'Test, skip, ' } });
  fireEvent.change(screen.getByLabelText('Preferred folder'), { target: { value: 'Album' } });
  fireEvent.change(screen.getByLabelText('Preferred format'), { target: { value: 'jpg' } });
  fireEvent.change(screen.getByRole('slider'), { target: { value: '4' } });
  fireEvent.click(scan);
  expect(await screen.findByText(/Hash distance 4/)).toBeVisible();
  expect(screen.queryByText('Review for Trash')).toBeNull();
  expect(duplicateFiles).toHaveBeenCalledWith(
    '8',
    expect.objectContaining({
      type: 'scan',
      folder: 'Album',
      format: 'jpg',
      threshold: 4,
      exclusions: ['Test', 'skip'],
    }),
    expect.anything(),
    expect.anything(),
  );
  fireEvent.click(screen.getByText('Next file'));
  await waitFor(() =>
    expect(duplicateFiles).toHaveBeenLastCalledWith(
      '8',
      expect.objectContaining({ type: 'compare', left: 0, right: 2 }),
      expect.anything(),
      expect.anything(),
    ),
  );
  fireEvent.click(screen.getByText('Scan history (1)'));
  expect(localStorage.getItem('duplicates.history')).not.toContain('photo.jpg');
  fireEvent.click(screen.getByText('Clear history'));
  expect(localStorage.getItem('duplicates.history')).toBe('[]');
});
it('cancels a scan without retaining suggestions or a completed history entry', async () => {
  vi.mocked(duplicateFiles).mockImplementationOnce(async (_, __, signal, notify) => {
    notify('Sampling file ends');
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error())));
  });
  fireEvent.click(await start());
  expect(await screen.findByText('Sampling file ends')).toBeVisible();
  fireEvent.click(screen.getByText('Cancel'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Cancelled');
  expect(screen.getByText('Scan history (0)')).toBeVisible();
});
it('invalidates the last comparison on a storage error', async () => {
  vi.mocked(duplicateFiles)
    .mockResolvedValueOnce({ ...result, exact: 1, similar: 0, proposal: 'only-this-pair' })
    .mockRejectedValueOnce({
      code: 'InvalidRequest',
      message: 'Storage changed.',
      retryable: false,
    });
  fireEvent.click(await start());
  expect(await screen.findByText('Review for Trash')).toBeVisible();
  fireEvent.click(screen.getByText('Swap sides'));
  await screen.findByRole('alert');
  expect(screen.queryByText('Review for Trash')).toBeNull();
});
it('jumps directly to a group and rejects the current keeper as a comparison target', async () => {
  const first = { ...result, exact: 4, similar: 0, distance: null };
  vi.mocked(duplicateFiles)
    .mockResolvedValueOnce(first)
    .mockResolvedValueOnce({ ...first, group: 2 });
  fireEvent.click(await start());
  const group = await screen.findByLabelText('Go to group');
  fireEvent.change(group, { target: { value: '3' } });
  fireEvent.click(screen.getByRole('button', { name: 'Go to group now' }));
  await waitFor(() => expect(screen.getByText('Group 3 of 4 · 3 files')).toBeVisible());
  expect(duplicateFiles).toHaveBeenLastCalledWith(
    '8',
    expect.objectContaining({ type: 'compare', group: 2, left: 0, right: 1 }),
    expect.anything(),
    expect.anything(),
  );
  fireEvent.change(screen.getByLabelText('Compare file'), { target: { value: '1' } });
  expect(screen.getByRole('button', { name: 'Compare file now' })).toBeDisabled();
});
it('shows zero-count categories without allowing a comparison after an empty scan', async () => {
  vi.mocked(duplicateFiles).mockResolvedValue({ ...result, similar: 0, members: 0, pair: [] });
  fireEvent.click(await start());
  expect(await screen.findByText('No duplicate groups found')).toBeVisible();
  for (const button of screen
    .getByRole('navigation', { name: 'Match categories' })
    .querySelectorAll('button'))
    expect(button).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Review for Trash' })).toBeNull();
});
it('clears a previous proposal immediately when the location changes', async () => {
  vi.mocked(duplicateFiles).mockResolvedValue({
    ...result,
    exact: 1,
    similar: 0,
    proposal: 'old-scope',
  });
  const view = render(<DuplicateWorkspace location={{ label: 'A', path: null }} />);
  const scan = screen.getByRole('button', { name: 'Scan folder' });
  await waitFor(() => expect(scan).toBeEnabled());
  fireEvent.click(scan);
  expect(await screen.findByText('Review for Trash')).toBeVisible();
  view.rerender(<DuplicateWorkspace location={{ label: 'B', path: null }} />);
  expect(screen.queryByText('Review for Trash')).toBeNull();
  expect(screen.getByText('Find duplicate files')).toBeVisible();
});
