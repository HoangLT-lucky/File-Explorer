import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { parseSystemInventory } from '@explorer/contracts';
import { systemInventory } from '../gateway';
import { HistoryWorkspace } from './HistoryWorkspace';
import { historyReport, historyRow, type HistoryData } from './history-model';

vi.mock('../gateway', () => ({ systemInventory: vi.fn() }));
afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

const event: HistoryData['events'][number] = {
  action: 'restart',
  target: 'application',
  reference: 1,
  policy: 'verifiedRelaunch',
  confirmation: 'confirmed',
  durationMs: 0,
  timestampMs: 1000,
  result: 'unverified',
  error: 'launchUnverified',
};
const view = {
  kind: 'activityHistory' as const,
  data: { events: [event], limit: 500, missedWrites: true },
};

it('rejects extra authority, native error text and arbitrary targets in the wire contract', () => {
  expect(parseSystemInventory(view)).toEqual(view);
  for (const field of [
    { quitKey: 'secret' },
    { target: '=private' },
    { error: '/Users/private' },
    { reference: 'abc' },
  ]) {
    expect(() =>
      parseSystemInventory({
        ...view,
        data: { events: [{ ...event, ...field }], limit: 500, missedWrites: false },
      }),
    ).toThrow();
  }
});

it('projects only approved fields and rejects formula cells in CSV', () => {
  const extra = { ...event, path: '/Users/private', forceKey: 'secret' };
  const row = historyRow(extra);
  for (const format of ['JSON', 'CSV'] as const) {
    const report = historyReport([row], format);
    expect(report).not.toMatch(/Users|private|secret|forceKey/);
    expect(report).toContain('1970-01-01T00:00:01.000Z');
    expect(report).toContain('Launch unverified');
  }
  expect(() => historyReport([{ ...row, target: '  =1+2' }], 'CSV')).toThrow();
  expect(historyReport([{ ...row, target: 'a,"b"' }], 'CSV')).toContain('"a,""b"""');
});

it('withdraws stale exports on a failed refresh and allows recovery', async () => {
  vi.mocked(systemInventory)
    .mockResolvedValueOnce(view)
    .mockRejectedValueOnce(Error('private'))
    .mockResolvedValueOnce({
      kind: 'activityHistory',
      data: { limit: 500, missedWrites: false, events: [] },
    });
  render(<HistoryWorkspace />);
  await screen.findByText(/could not be saved/);
  fireEvent.click(screen.getByText('Export matches'));
  expect(screen.getByLabelText('JSON preview')).toBeVisible();
  fireEvent.click(screen.getByText('Refresh'));
  await screen.findByText(/History unavailable/);
  expect(screen.queryByRole('listitem')).toBeNull();
  expect(screen.queryByLabelText('JSON preview')).toBeNull();
  expect(screen.queryByText(/private/)).toBeNull();
  fireEvent.click(screen.getByText('Refresh'));
  await screen.findByText('No recorded events yet.');
});

it('leaves a selectable report when clipboard access is denied', async () => {
  vi.mocked(systemInventory).mockResolvedValueOnce(view);
  render(<HistoryWorkspace />);
  fireEvent.click(await screen.findByText('Export matches'));
  fireEvent.click(screen.getByText('Copy JSON'));
  await screen.findByText(/Clipboard unavailable/);
  const preview = screen.getByLabelText('JSON preview') as HTMLTextAreaElement;
  preview.focus();
  expect(preview.selectionEnd - preview.selectionStart).toEqual(preview.value.length);
});

it('keeps missed writes visible when the history snapshot contains no events', async () => {
  vi.mocked(systemInventory).mockResolvedValueOnce({
    kind: 'activityHistory',
    data: { events: [], limit: 250, missedWrites: true },
  });
  render(<HistoryWorkspace />);
  expect(await screen.findByRole('alert')).toHaveTextContent(/could not be saved/);
  expect(screen.getByText('No saved events to display.')).toBeVisible();
  expect(screen.queryByText('No recorded events yet.')).toBeNull();
});
