import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { systemInventory } from '../gateway';
import { ProcessMonitor } from './ProcessMonitor';
import { quitReviewKey, type Process } from './process-model';
import { emptyFilters, processRows, defaultSort } from './process-columns';

vi.mock('../gateway', () => ({ systemInventory: vi.fn() }));
const candidate: Process = {
  pid: 7,
  instanceId: '7:1',
  owner: 'currentUser',
  name: 'Fixture',
  appKey: 'abcd',
  quitKey: 'b'.repeat(48),
  monitorOnlyReason: 'protectionUnknown',
};
const view = (p: Process = candidate) => (
  <ProcessMonitor
    selected={p}
    inventory={{ processes: [p], supported: true, complete: true, unavailable: 0 }}
    sampling={false}
    onSelect={vi.fn()}
    focusDetails={vi.fn()}
    onSample={vi.fn()}
  />
);
const open = () => fireEvent.contextMenu(screen.getByRole('button', { name: /Inspect Fixture/ }));
const quit = () => screen.getByRole('menuitem', { name: 'Quit…' });

it('requires an independent review key and an eligible current-user instance', () => {
  expect(quitReviewKey(candidate)).toBe(candidate.quitKey);
  const bad: Partial<Process>[] = [
    { pid: 1 },
    { instanceId: null },
    { owner: 'otherUser' },
    { owner: 'privileged' },
    { owner: null },
    { appKey: null },
    { quitKey: null, fileKey: 'a'.repeat(32) },
    { quitKey: '/private/test' },
    { monitorOnlyReason: 'securityService' },
    { monitorOnlyReason: 'system' },
    { monitorOnlyReason: 'critical' },
    { monitorOnlyReason: 'fileExplorer' },
  ];
  const rows = bad.map((change) => ({ ...candidate, ...change }));
  for (const row of rows) expect(quitReviewKey(row)).toBeUndefined();
  expect(
    processRows([...rows, candidate], { ...emptyFilters, reason: 'quitReview' }, defaultSort),
  ).toEqual([candidate]);
});
it('withdraws an open quit menu if the native review key changes', () => {
  const app = render(view());
  open();
  expect(quit()).toBeEnabled();
  app.rerender(view({ ...candidate, quitKey: 'c'.repeat(48) }));
  expect(screen.queryByRole('menu')).toBeNull();
});
it('does not issue a duplicate request during review or expose native failures', async () => {
  let reject!: (error: Error) => void;
  const calls = vi
    .mocked(systemInventory)
    .mockReset()
    .mockReturnValueOnce(
      new Promise((_, fail) => {
        reject = fail;
      }),
    );
  render(view());
  open();
  fireEvent.click(quit());
  expect(calls).toHaveBeenCalledWith('requestGracefulQuit', candidate.quitKey);
  open();
  expect(quit()).toHaveAccessibleDescription('A quit review is in progress');
  fireEvent.click(quit());
  expect(calls).toHaveBeenCalledOnce();
  reject(Error('/private/secret'));
  expect(await screen.findByText(/Quit status unavailable/)).toBeVisible();
  expect(screen.queryByText(/private\/secret/)).toBeNull();
});
it.each([
  ['changed', 'process changed'],
  ['blocked', 'could not be verified'],
  ['expired', 'Approval expired'],
  ['refused', 'system declined'],
  ['unverified', 'Exit could not be verified'],
  ['unsupported', 'unavailable on this platform'],
] as const)('reports %s without treating it as exit', async (data, message) => {
  const calls = vi
    .mocked(systemInventory)
    .mockReset()
    .mockResolvedValueOnce({ kind: 'requestGracefulQuit', data });
  render(view());
  open();
  fireEvent.click(quit());
  expect(await screen.findByText(new RegExp(message))).toBeVisible();
  expect(screen.queryByText(/Exit verified/)).toBeNull();
  expect(calls).toHaveBeenCalledOnce();
});

const offer = {
  kind: 'requestGracefulQuit' as const,
  data: { reviewAvailable: { forceKey: 'd'.repeat(64) } },
};
async function openOffer() {
  open();
  fireEvent.click(quit());
  expect(await screen.findByText(/No exit or new writes observed/)).toBeVisible();
}
const forceItem = () => screen.getByRole('menuitem', { name: 'Force Quit…' });

it('withdraws the force action for a changed instance and after dismissal', async () => {
  const calls = vi.mocked(systemInventory).mockReset().mockResolvedValueOnce(offer);
  const app = render(view());
  await openOffer();
  app.rerender(view({ ...candidate, instanceId: '7:2' }));
  open();
  expect(screen.getByRole('menuitem', { name: 'Force Quit' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
  app.rerender(view());
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss quit result' }));
  open();
  expect(screen.getByRole('menuitem', { name: 'Force Quit' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  expect(calls).toHaveBeenCalledOnce();
});

it('expires a force offer before dispatch even if timer delivery is late', async () => {
  const calls = vi.mocked(systemInventory).mockReset().mockResolvedValueOnce(offer);
  render(view());
  await openOffer();
  open();
  const now = vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 31000);
  try {
    fireEvent.click(forceItem());
  } finally {
    now.mockRestore();
  }
  expect(screen.getByText(/Force review expired/)).toBeVisible();
  expect(calls).toHaveBeenCalledOnce();
});

it.each([
  ['cancelled', 'Force quit cancelled'],
  ['activity', 'Activity resumed'],
  ['blocked', 'blocked by process protection'],
  ['expired', 'Force review expired'],
  ['changed', 'app changed'],
  ['refused', 'system declined force quit'],
  ['stillRunning', 'Still running after the force request'],
  ['unverified', 'Exit could not be verified'],
  ['unsupported', 'unavailable on this platform'],
  ['exited', 'Exit verified after force quit'],
] as const)('uses a separate lookup once and reports force outcome %s', async (data, text) => {
  const calls = vi
    .mocked(systemInventory)
    .mockReset()
    .mockResolvedValueOnce(offer)
    .mockResolvedValueOnce({ kind: 'reviewForceQuit', data });
  render(view());
  await openOffer();
  expect(calls).toHaveBeenCalledOnce();
  open();
  fireEvent.click(forceItem());
  expect(await screen.findByText(new RegExp(text))).toBeVisible();
  expect(calls).toHaveBeenLastCalledWith(
    'reviewForceQuit',
    candidate.quitKey,
    offer.data.reviewAvailable.forceKey,
  );
  open();
  expect(screen.getByRole('menuitem', { name: 'Force Quit' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  expect(calls).toHaveBeenCalledTimes(2);
});

const restartItem = () => screen.getByRole('menuitem', { name: 'Restart…' });

it.each([
  ['blocked', 'Restart blocked'],
  ['cancelled', 'Restart cancelled'],
  ['expired', 'Restart approval expired'],
  ['changed', 'installation changed'],
  ['refused', 'declined the normal quit'],
  ['stillRunning', 'Restart stopped'],
  ['exitUnverified', 'Exit could not be verified'],
  ['reopenBlocked', 'Reopening was blocked'],
  ['reopenFailed', 'macOS could not reopen'],
  ['launchUnverified', 'new instance could not be verified'],
  ['restarted', 'Restart verified'],
  ['unsupported', 'Restart is unavailable'],
] as const)('reports restart outcome %s without escalating or retrying', async (data, text) => {
  const calls = vi
    .mocked(systemInventory)
    .mockReset()
    .mockResolvedValueOnce({ kind: 'requestRestart', data });
  render(view());
  open();
  fireEvent.click(restartItem());
  expect(await screen.findByText(new RegExp(text))).toBeVisible();
  expect(calls).toHaveBeenCalledExactlyOnceWith('requestRestart', candidate.quitKey);
  open();
  expect(screen.getByRole('menuitem', { name: 'Force Quit' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
});

it('locks other commands while a restart is pending and redacts transport failure', async () => {
  let reject!: (error: Error) => void;
  const calls = vi
    .mocked(systemInventory)
    .mockReset()
    .mockReturnValueOnce(
      new Promise((_, fail) => {
        reject = fail;
      }),
    );
  render(view());
  open();
  fireEvent.click(restartItem());
  open();
  for (const item of [restartItem(), quit()]) {
    expect(item).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(item);
  }
  expect(calls).toHaveBeenCalledOnce();
  reject(Error('/private/example'));
  expect(await screen.findByText(/Restart status unavailable/)).toBeVisible();
  expect(screen.queryByText(/private\/example/)).toBeNull();
});
