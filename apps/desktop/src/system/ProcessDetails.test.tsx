import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ProcessDetails } from './ProcessDetails';
import { selectProcess, updateProcess, type Process, type ProcessSelection } from './process-model';
import { systemInventory } from '../gateway';

vi.mock('../gateway', () => ({ systemInventory: vi.fn(), applicationIcon: vi.fn() }));
const row: Process = {
  name: 'Test app',
  pid: 101,
  instanceId: '101:1:2',
  fileKey: 'ab'.repeat(16),
  owner: 'currentUser',
  monitorOnlyReason: 'protectionUnknown',
  threadCount: 3,
  writeBytesPerSecond: '0',
};
const original = selectProcess(row, 1);
const files = {
  kind: 'processFiles' as const,
  data: {
    status: 'ready' as const,
    complete: true,
    files: [{ descriptor: 4, name: 'Label.txt', logicalBytes: '0' }],
  },
};
const view = (selection: ProcessSelection) => (
  <ProcessDetails selection={selection} onClose={() => {}} />
);
const select = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));
const inspect = () => fireEvent.click(screen.getByRole('button', { name: 'Check open files' }));

it('loads files explicitly and clears sensitive results after a sample gap', async () => {
  vi.mocked(systemInventory).mockReset().mockResolvedValueOnce(files);
  const mounted = render(view(original));
  select('Files');
  expect(systemInventory).not.toHaveBeenCalled();
  inspect();
  expect(await screen.findByText('Label.txt')).toBeVisible();
  expect(systemInventory).toHaveBeenCalledWith('processFiles', row.fileKey);
  mounted.rerender(view(updateProcess(original, 2)!));
  expect(screen.queryByText('Label.txt')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Refresh files' })).toBeNull();
  expect(screen.getByText(/current sample is required/)).toBeVisible();
});
it('drops outstanding reads when the file key changes or the window hides', async () => {
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  try {
    let finish!: (value: typeof files) => void;
    const pending = new Promise<typeof files>((resolve) => {
      finish = resolve;
    });
    vi.mocked(systemInventory).mockReset().mockReturnValue(pending);
    const mounted = render(view(original));
    select('Files');
    inspect();
    expect(screen.getByRole('button', { name: 'Checking files…' })).toBeDisabled();
    mounted.rerender(view(selectProcess({ ...row, fileKey: 'cd'.repeat(16) }, 2)));
    inspect();
    hidden.mockReturnValue(true);
    fireEvent(document, new Event('visibilitychange'));
    hidden.mockReturnValue(false);
    fireEvent(document, new Event('visibilitychange'));
    await act(async () => {
      finish(files);
      await pending;
    });
    expect(screen.queryByText('Label.txt')).toBeNull();
    expect(screen.getByRole('button', { name: 'Check open files' })).toBeEnabled();
    expect(systemInventory).toHaveBeenCalledTimes(2);
  } finally {
    hidden.mockRestore();
  }
});
it('never reads descriptors for a foreign owner, missing instance, or absent key', () => {
  vi.mocked(systemInventory).mockReset();
  const mounted = render(view(original));
  select('Files');
  for (const fields of [{ owner: 'otherUser' as const }, { instanceId: null }, { fileKey: null }]) {
    mounted.rerender(view(selectProcess({ ...row, ...fields }, 3)));
    expect(screen.queryByRole('button', { name: 'Check open files' })).toBeNull();
  }
  expect(systemInventory).not.toHaveBeenCalled();
});
it('distinguishes an empty result from an adapter failure and withholds raw errors', async () => {
  vi.mocked(systemInventory)
    .mockReset()
    .mockResolvedValueOnce({
      kind: 'processFiles',
      data: { status: 'ready', complete: true, files: [] },
    })
    .mockRejectedValueOnce(new Error('/private/exposed'));
  render(view(original));
  select('Files');
  inspect();
  expect(await screen.findByText(/No regular files reported/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Refresh files' }));
  expect(await screen.findByText(/could not return open file details/)).toBeVisible();
  expect(screen.queryByText(/exposed/)).toBeNull();
});
it('does not infer safe termination from zero writes or a stale sample', () => {
  const mounted = render(view(original));
  select('Safety');
  expect(screen.getByText('None measured')).toBeVisible();
  expect(screen.getByText('Disabled')).toBeVisible();
  expect(screen.getByText(/pending writes/)).toBeVisible();
  mounted.rerender(view(updateProcess(original, 2)!));
  expect(screen.queryByText('None measured')).toBeNull();
  expect(screen.getAllByText('Unknown')).toHaveLength(2);
});

it('removes open files when the same instance becomes protected despite stale keys', async () => {
  vi.mocked(systemInventory).mockReset().mockResolvedValueOnce(files);
  const mounted = render(view(original));
  select('Files');
  inspect();
  expect(await screen.findByText('Label.txt')).toBeVisible();
  for (const monitorOnlyReason of ['critical', 'securityService', 'system'] as const) {
    const sample = selectProcess(
      { ...row, monitorOnlyReason, quitKey: 'b'.repeat(48), appKey: 'abcd' },
      2,
    );
    mounted.rerender(view(sample));
    expect(screen.queryByText('Label.txt')).toBeNull();
    expect(screen.queryByRole('button', { name: /files/i })).toBeNull();
    expect(screen.getByRole('note')).toHaveTextContent('No override.');
    select('Safety');
    expect(screen.getByText('Disabled')).toBeVisible();
    expect(screen.getByText('Protected system process')).toBeVisible();
    select('Files');
  }
  mounted.rerender(view(updateProcess(original, 3)!));
  expect(screen.queryByRole('note')).toBeNull();
  expect(systemInventory).toHaveBeenCalledTimes(1);
});

it('drops inferred work on an interrupted sample or PID replacement', () => {
  const photo = selectProcess(
    {
      ...row,
      appKey: 'abc',
      appName: 'Capture One',
      creativeProfile: 'captureOne',
      writeBytesPerSecond: '4096',
    },
    1,
  );
  const mounted = render(view(photo));
  expect(screen.getByText('Inferred · Possible catalog or session update')).toBeVisible();
  mounted.rerender(view(updateProcess(photo, 2)!));
  expect(screen.queryByText(/Inferred/)).toBeNull();
  mounted.rerender(
    view(
      updateProcess(photo, 3, {
        supported: true,
        complete: true,
        unavailable: 0,
        processes: [{ ...row, instanceId: '101:9:1' }],
      })!,
    ),
  );
  expect(screen.queryByText(/Inferred/)).toBeNull();
});

it('distinguishes a forbidden file check from an empty file list and a native OS denial', async () => {
  vi.mocked(systemInventory)
    .mockReset()
    .mockRejectedValueOnce({ code: 'Forbidden', message: '/private/key', retryable: false })
    .mockResolvedValueOnce({ kind: 'processFiles', data: { status: 'denied' } });
  render(view(original));
  select('Files');
  inspect();
  await screen.findByText('Access denied.');
  expect(screen.queryByText(/private|No regular files/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Refresh files' }));
  await screen.findByText(/operating system denied access/);
  expect(screen.queryByText('Access denied.')).toBeNull();
});
