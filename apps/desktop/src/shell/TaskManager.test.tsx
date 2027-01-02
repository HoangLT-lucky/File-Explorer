import { useSyncExternalStore } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { TaskManagerStatus } from '@explorer/contracts';
import * as gateway from '../gateway';
import { ShellController } from './controller';
import { TaskManager } from './TaskManager';
import type { Task } from './task-model';

vi.mock('../gateway', () => ({ taskStatus: vi.fn(), controlTask: vi.fn() }));
const job: Task = {
  id: '77',
  kind: 'DiskUsage',
  priority: 'Normal',
  state: 'Running',
  sourceName: 'photos',
  completed: '8',
  attempt: 1,
  pauseSupported: true,
};
const snapshot = (...jobs: Task[]): TaskManagerStatus => ({
  jobs,
  events: [],
  resyncRequired: true,
  latestSequence: '10',
  version: 1,
});
const command = vi.mocked(gateway.controlTask);
const status = vi.mocked(gateway.taskStatus);
function Live({ shell }: { shell: ShellController }) {
  useSyncExternalStore(shell.subscribe, shell.snapshot);
  return <TaskManager controller={shell} />;
}
function setup() {
  const shell = new ShellController();
  shell.state.phase = 'ready';
  render(<Live shell={shell} />);
  return shell;
}
beforeEach(() => {
  status.mockReset();
  command.mockReset();
});

it('distinguishes loading, no tasks and unavailability without leaking raw errors', async () => {
  const shell = setup();
  expect(screen.getByText(/Checking background tasks/)).toBeVisible();
  status.mockResolvedValueOnce(snapshot()).mockRejectedValueOnce(Error('/private/hidden'));
  await act(() => shell.poll());
  expect(screen.getByText('No background jobs')).toBeVisible();
  await act(() => shell.poll());
  expect(screen.getByRole('alert')).toHaveTextContent('Task status unavailable');
  expect(screen.queryByText('No background jobs')).toBeNull();
  expect(screen.queryByText(/private/)).toBeNull();
});

it('coalesces concurrent polls and waits for an authoritative read after a command', async () => {
  const shell = setup();
  let finish!: (page: TaskManagerStatus) => void;
  status
    .mockResolvedValueOnce(snapshot(job))
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    )
    .mockResolvedValueOnce(snapshot({ ...job, state: 'Paused' }));
  await act(() => shell.poll());
  const first = shell.poll();
  expect(shell.poll()).toBe(first);
  const pause = screen.getByRole('button', { name: 'Pause Scan storage #77' });
  fireEvent.click(pause);
  expect(pause).toBeDisabled();
  expect(screen.getByText('Running')).toBeVisible();
  await shell.controlTask('77', 'Cancel');
  expect(command).toHaveBeenCalledExactlyOnceWith('77', 'Pause');
  await act(async () => {
    finish(snapshot(job));
    await first;
  });
  expect(await screen.findByRole('button', { name: 'Resume Scan storage #77' })).toBeEnabled();
  expect(status).toHaveBeenCalledTimes(3);
});

it('blocks stale actions after a gap, resets the cursor and honors removal', async () => {
  const shell = setup();
  status
    .mockResolvedValueOnce(snapshot(job))
    .mockResolvedValueOnce({ ...snapshot(), resyncRequired: false, latestSequence: '12' })
    .mockResolvedValueOnce(snapshot());
  await act(() => shell.poll());
  await act(() => shell.poll());
  expect(screen.getByText('photos')).toBeVisible();
  expect(screen.getByRole('button', { name: /Pause Scan/ })).toBeDisabled();
  await shell.controlTask('77', 'Pause');
  await act(() => shell.poll());
  expect(status).toHaveBeenLastCalledWith('0');
  expect(screen.queryByText('photos')).toBeNull();
  await shell.controlTask('77', 'Cancel');
  expect(command).not.toHaveBeenCalled();
});

it('preserves per-job capability checks and refreshes a rejected request', async () => {
  const shell = setup();
  const fixed = { ...job, pauseSupported: false };
  status
    .mockResolvedValueOnce(snapshot(fixed))
    .mockResolvedValueOnce(snapshot({ ...fixed, state: 'Cancelling' }));
  command.mockRejectedValueOnce(Error('/private/detail'));
  await act(() => shell.poll());
  await shell.controlTask('77', 'Pause');
  await shell.controlTask('77', 'Resume');
  expect(command).not.toHaveBeenCalled();
  await act(() => shell.controlTask('77', 'Cancel'));
  expect(command).toHaveBeenCalledExactlyOnceWith('77', 'Cancel');
  expect(shell.state.notices[0]?.message).toContain('Could not cancel task #77');
  expect(shell.state.notices[0]?.message).not.toContain('private');
  expect(screen.getByText('Cancelling')).toBeVisible();
  expect(screen.queryByRole('button', { name: /Cancel/ })).toBeNull();
});

it('can search by destination and explains a failed dependency without offering controls', async () => {
  const shell = setup();
  status.mockResolvedValueOnce(
    snapshot(job, {
      ...job,
      id: '78',
      kind: 'Move',
      state: 'Failed',
      destinationName: 'Archive',
      attempt: 2,
      error: 'DependencyFailed',
    }),
  );
  await act(() => shell.poll());
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'archive' } });
  const row = screen.getByRole('listitem', { name: 'Move files #78' });
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  expect(row).toHaveTextContent('Attempt 2');
  expect(row).toHaveTextContent('A required task did not finish successfully.');
  expect(within(row).queryByRole('button')).toBeNull();
});

it('updates the failure reason without allowing commands against stale tasks and clears it on recovery', async () => {
  const shell = setup();
  status
    .mockResolvedValueOnce(snapshot(job))
    .mockRejectedValueOnce({ code: 'Forbidden', message: '/private/detail', retryable: false })
    .mockRejectedValueOnce({ code: 'TimedOut', message: '/private/detail', retryable: true })
    .mockResolvedValueOnce(snapshot());
  await act(() => shell.poll());
  await act(() => shell.poll());
  expect(screen.getByRole('alert')).toHaveTextContent('Access denied.');
  expect(screen.getByRole('alert')).toHaveTextContent('Controls are disabled.');
  await shell.controlTask('77', 'Cancel');
  expect(command).not.toHaveBeenCalled();
  await act(() => shell.poll());
  expect(screen.getByRole('alert')).toHaveTextContent('timed out');
  expect(screen.queryByText(/private|Access denied/)).toBeNull();
  await act(() => shell.poll());
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByText('No background jobs')).toBeVisible();
});
