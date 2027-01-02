import type { SystemInventoryView } from '@explorer/contracts';

export type HistoryData = Extract<SystemInventoryView, { kind: 'activityHistory' }>['data'];
type Event = HistoryData['events'][number];

const policies: Record<Event['policy'], string> = {
  taskState: 'Check task state and controls',
  verifiedApplication: 'Verify app identity and ownership',
  failedQuitAndIdle: 'Require failed quit and idle app',
  verifiedRelaunch: 'Verify exit and installation before reopening',
  readOnly: 'Read only',
  nativeSettings: 'Hand off to system settings',
};
const actions: Record<Event['action'], string> = {
  pause: 'Pause',
  resume: 'Resume',
  cancel: 'Cancel',
  forget: 'Forget',
  quit: 'Quit',
  forceQuit: 'Force quit',
  restart: 'Restart',
  diagnostics: 'Capture diagnostics',
  inspectFiles: 'Inspect open files',
  startupSettings: 'Open startup settings',
};
const errors: Record<NonNullable<Event['error']>, string> = {
  invalidRequest: 'Invalid request or task state',
  forbidden: 'Permission denied',
  busy: 'Busy',
  cancelled: 'Request cancelled',
  internal: 'Internal error',
  policy: 'Safety check failed',
  changed: 'Target changed or expired',
  expired: 'Review expired',
  refused: 'Request refused',
  stillRunning: 'App still running',
  activity: 'Activity detected or unknown',
  exitUnverified: 'Exit unverified',
  reopenBlocked: 'Reopening blocked',
  reopenFailed: 'Reopening failed',
  launchUnverified: 'Launch unverified',
  unsupported: 'Unsupported',
  unavailable: 'Unavailable',
};
function label(value: string) {
  return (
    value.charAt(0).toUpperCase() +
    value.slice(1).replace(/[A-Z]/g, (letter) => ' ' + letter.toLowerCase())
  );
}

// Construct an explicit projection for both formats. No object spread or free text.
export function historyRow(event: Event) {
  const reference =
    event.reference == null
      ? ''
      : event.target === 'task'
        ? ' #' + event.reference
        : ' · ' + event.reference.toString(16).padStart(8, '0');
  return {
    timestamp: new Date(event.timestampMs).toISOString(),
    target: label(event.target) + reference,
    action: actions[event.action],
    policy: policies[event.policy],
    confirmation: label(event.confirmation),
    result: label(event.result),
    durationMs: event.durationMs,
    error: event.error ? errors[event.error] : null,
  };
}
export type HistoryRow = ReturnType<typeof historyRow>;

export function historyReport(rows: HistoryRow[], format: 'JSON' | 'CSV') {
  if (format === 'JSON') return JSON.stringify(rows, null, 2);
  if (!rows.length) return '';
  const fields = Object.keys(rows[0]!) as (keyof HistoryRow)[];
  return [
    fields.join(','),
    ...rows.map((row) =>
      fields
        .map((field) => {
          const value = String(row[field] ?? '');
          if (/^\s*[=+@-]/.test(value)) throw Error('Unsafe CSV cell');
          return '"' + value.replaceAll('"', '""') + '"';
        })
        .join(','),
    ),
  ].join('\r\n');
}
