import { expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { CleanupPage } from '@explorer/contracts';
import { CleanupDashboard, CleanupHistory } from './CleanupDashboard';
import { browseDirectory, storageCleanup, fileOperation, releaseDirectory } from '../gateway';

vi.mock('../gateway', () => ({
  browseDirectory: vi.fn(async () => ({ snapshot: '19', path: { Unix: [47, 65] } })),
  storageCleanup: vi.fn(),
  fileOperation: vi.fn(),
  releaseDirectory: vi.fn(async () => {}),
}));
const page: CleanupPage = {
  scan: 'session',
  files: 1,
  count: 1,
  groups: 0,
  skipped: 1,
  logical: '8000',
  estimate: null,
  moved: 0,
  stopped: false,
  categories: [{ name: 'User-selected folders', count: 1, advice: 'Check the path.' }],
  items: [
    {
      index: 12,
      path: 'draft.log',
      categories: ['Logs'],
      bytes: '8000',
      modified: 1600000000,
      caution: true,
      reason: 'Active work',
      selectable: true,
    },
  ],
};
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(storageCleanup).mockReset();
});
const dashboard = () =>
  render(
    <CleanupDashboard
      location={{ label: 'Home', path: null }}
      folders={[]}
      exclusions={['Backups']}
      invalid={false}
      rules={() => {}}
      history={() => {}}
    />,
  );
it('scans the chosen folder with exclusions and drops the snapshot after a stale plan', async () => {
  vi.mocked(storageCleanup)
    .mockResolvedValueOnce(page)
    .mockRejectedValueOnce({ code: 'InvalidRequest', message: 'File changed.', retryable: false });
  dashboard();
  fireEvent.change(screen.getByLabelText('Folder to review'), { target: { value: '1' } });
  fireEvent.click(screen.getByText('Scan for cleanup'));
  expect(await screen.findByText('Unknown')).toBeVisible();
  expect(browseDirectory).toHaveBeenCalledWith(
    expect.objectContaining({ location: 'Downloads' }),
    expect.anything(),
  );
  expect(storageCleanup).toHaveBeenCalledWith(
    '19',
    { type: 'scan', exclusions: ['Backups'] },
    expect.anything(),
    expect.anything(),
  );
  expect(screen.getByText('Preview cleanup plan')).toBeDisabled();
  fireEvent.click(screen.getByLabelText('Select draft.log'));
  fireEvent.click(screen.getByText('Preview cleanup plan'));
  expect(await screen.findByRole('alert')).toHaveTextContent('File changed.');
  expect(releaseDirectory).toHaveBeenCalledWith('19');
  expect(screen.queryByText('draft.log')).toBeNull();
  expect(storageCleanup).toHaveBeenCalledTimes(2);
});
it('cancels the scan and ignores late results', async () => {
  vi.mocked(storageCleanup).mockImplementationOnce(
    async (_, __, signal) =>
      new Promise((resolve) => signal.addEventListener('abort', () => resolve(page))),
  );
  dashboard();
  fireEvent.click(screen.getByText('Scan for cleanup'));
  await waitFor(() => expect(storageCleanup).toHaveBeenCalled());
  fireEvent.click(screen.getByText('Cancel scan'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Cancelled');
  expect(screen.queryByText('draft.log')).toBeNull();
});
it('retries a busy cleanup journal', async () => {
  vi.mocked(fileOperation)
    .mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce({ history: ['stopped · draft.log'] });
  render(<CleanupHistory />);
  await screen.findByRole('alert');
  fireEvent.click(screen.getByText('Refresh history'));
  expect(await screen.findByText('stopped · draft.log')).toBeVisible();
  expect(fileOperation).toHaveBeenCalledWith('cleanupHistory');
});
