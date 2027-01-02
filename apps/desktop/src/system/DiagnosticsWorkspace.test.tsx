import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { systemInventory } from '../gateway';
import { DiagnosticsWorkspace } from './DiagnosticsWorkspace';
import { redactedReport, relatives, type Diagnostics } from './diagnostic-model';
import type { Process } from './process-model';

vi.mock('../gateway', () => ({ systemInventory: vi.fn() }));
afterEach(() => {
  vi.restoreAllMocks();
  vi.resetAllMocks();
});
const processRow: Process = {
  name: '/Users/secret/project?token=credential',
  appName: 'Bearer secret',
  instanceId: 'owner:secret',
  fileKey: 'f'.repeat(32),
  quitKey: 'a'.repeat(48),
  owner: 'currentUser',
  monitorOnlyReason: 'securityService',
  pid: 1973,
  startedUnixMs: '2000',
  parentPid: 67,
  cpuPercent: 128,
  residentBytes: '18446744073709551615',
  writeBytesPerSecond: '0',
  readBytesPerSecond: 'https://user:secret@host/',
};
const snapshot: Diagnostics = {
  host: {
    memoryAvailable: 'C:\\private\\secret',
    cpuPercent: 0,
    swapUsed: '18446744073709551616',
    diskDevices: [{ id: 'sensitive', name: 'secret' }],
  },
  inventory: { supported: true, complete: false, unavailable: 1, processes: [processRow] },
};

it('exports only approved counters and preserves zero, missing values and exact byte totals', () => {
  const report = redactedReport(snapshot, processRow);
  expect(report).not.toMatch(
    /secret|sensitive|1973|credential|aaaa|ffff|private|user|owner|pid|name|key|token/i,
  );
  expect(JSON.parse(report)).toMatchObject({
    host: { cpuPercent: 0, memoryAvailable: null, swapUsed: null },
    processes: { observed: 1, unavailable: 1, complete: false },
    selectedProcess: {
      cpuPercent: 128,
      residentBytes: '18446744073709551615',
      readBytesPerSecond: null,
      writeBytesPerSecond: '0',
    },
  });
  expect(JSON.parse(redactedReport(snapshot, { ...processRow })).selectedProcess).toBeNull();
});

it('rejects missing, ambiguous, recycled and circular parent links', () => {
  const parent = { ...processRow, pid: 67, parentPid: 1, startedUnixMs: '1000' };
  const child = { ...processRow, pid: 88, parentPid: 1973, startedUnixMs: '3000' };
  expect(relatives([parent, processRow, child], processRow)).toEqual({ parent, children: [child] });
  for (const rows of [
    [processRow],
    [parent, processRow, { ...parent }],
    [processRow, { ...parent, startedUnixMs: '3000' }],
    [processRow, { ...parent, parentPid: 1973 }],
    [processRow, { ...child, startedUnixMs: '1000' }],
  ])
    expect(relatives(rows, processRow)).toEqual({ parent: null, children: [] });
});

it('does not sample automatically, inspect protected files or keep failed refresh data', async () => {
  const gateway = vi.mocked(systemInventory);
  gateway
    .mockResolvedValueOnce({ kind: 'diagnostics', data: snapshot })
    .mockRejectedValueOnce(Error('private details'));
  render(<DiagnosticsWorkspace />);
  expect(gateway).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Capture snapshot' }));
  fireEvent.click(await screen.findByRole('button', { name: /PID 1973/ }));
  expect(screen.getByText(/File inspection requires/)).toBeVisible();
  expect(screen.queryByText('Check open files')).toBeNull();
  expect(gateway).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Capture again' }));
  expect(await screen.findByRole('alert')).not.toHaveTextContent('private');
  expect(screen.queryByText('Export redacted JSON')).toBeNull();
  expect(screen.queryByText(/credential/)).toBeNull();
});

it('discards late replies after hiding and clears an existing capture', async () => {
  let finish!: () => void;
  const answer = { kind: 'diagnostics' as const, data: snapshot };
  vi.mocked(systemInventory)
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finish = () => resolve(answer);
      }),
    )
    .mockResolvedValueOnce(answer);
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const visibility = (value: boolean) => {
    hidden.mockReturnValue(value);
    fireEvent(document, new Event('visibilitychange'));
  };
  render(<DiagnosticsWorkspace />);
  const capture = () => fireEvent.click(screen.getByRole('button', { name: 'Capture snapshot' }));
  capture();
  visibility(true);
  visibility(false);
  await act(async () => finish());
  expect(screen.queryByText('Export redacted JSON')).toBeNull();
  capture();
  await screen.findByText('Export redacted JSON');
  visibility(true);
  expect(screen.queryByText('Export redacted JSON')).toBeNull();
});

it('keeps a selectable host report when processes and clipboard access are unavailable', async () => {
  vi.mocked(systemInventory).mockResolvedValueOnce({
    kind: 'diagnostics',
    data: {
      host: { cpuPercent: 0 },
      inventory: { complete: false, supported: false, unavailable: 0, processes: [] },
    },
  });
  render(<DiagnosticsWorkspace />);
  fireEvent.click(screen.getByRole('button', { name: 'Capture snapshot' }));
  await screen.findByText(/Process inspection is unavailable/);
  fireEvent.click(screen.getByText('Export redacted JSON'));
  const preview = screen.getByRole('textbox', {
    name: 'Redacted JSON preview',
  }) as HTMLTextAreaElement;
  expect(JSON.parse(preview.value).processes).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Copy redacted JSON' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('copy the preview manually');
  expect(preview).toBeVisible();
});
