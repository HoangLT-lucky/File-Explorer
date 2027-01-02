import type { TaskControlRequest, TaskManagerStatus } from '@explorer/contracts';

export type Task = TaskManagerStatus['jobs'][number];
export type TaskAction = Exclude<TaskControlRequest['action'], 'Forget'>;
export type TaskPhase = 'loading' | 'ready' | 'unavailable';

export const taskTitles = {
  DirectoryScan: 'Read folder',
  DiskUsage: 'Scan storage',
  Thumbnail: 'Create thumbnail',
  Preview: 'Prepare preview',
  Metadata: 'Read metadata',
  Copy: 'Copy files',
  Move: 'Move files',
  Delete: 'Delete files',
  Hash: 'Calculate hash',
  SearchIndex: 'Update search index',
  DuplicateDetection: 'Find duplicates',
  ArchiveExtraction: 'Extract archive',
} satisfies Record<Task['kind'], string>;

export const taskStates = {
  Waiting: 'Waiting for another task',
  Queued: 'Queued',
  Running: 'Running',
  PauseRequested: 'Pausing',
  Paused: 'Paused',
  RetryWaiting: 'Waiting to retry',
  Cancelling: 'Cancelling',
  Succeeded: 'Succeeded',
  Failed: 'Failed',
  Cancelled: 'Cancelled',
} satisfies Record<Task['state'], string>;

const failures = {
  Cancelled: 'The task was cancelled.',
  DependencyFailed: 'A required task did not finish successfully.',
  WorkerPanicked: 'The worker stopped unexpectedly.',
  Permanent: 'The task could not finish.',
  Transient: 'The task could not finish after a temporary error.',
} satisfies Record<NonNullable<Task['error']>, string>;

export function taskNote(job: Task) {
  switch (job.state) {
    case 'Failed':
      return job.error
        ? failures[job.error]
        : 'The task did not finish. No further details are available.';
    case 'PauseRequested':
      return 'Waiting for the next safe pause point.';
    case 'Cancelling':
      return 'Waiting for work to stop. Completed changes are kept.';
    case 'RetryWaiting':
      return 'The scheduler will try again.';
    default:
      return undefined;
  }
}

export function taskActive(job: Task) {
  return job.state !== 'Failed' && job.state !== 'Succeeded' && job.state !== 'Cancelled';
}

export function taskActions(job: Task): TaskAction[] {
  if (!taskActive(job) || job.state === 'Cancelling') return [];
  if (!job.pauseSupported || job.state === 'PauseRequested') return ['Cancel'];
  return [job.state === 'Paused' ? 'Resume' : 'Pause', 'Cancel'];
}

function count(value: string) {
  if (!/^(0|[1-9]\d{0,19})$/.test(value) || BigInt(value) > 18446744073709551615n)
    throw Error('Invalid task counter');
  return BigInt(value);
}

function validate(job: Task) {
  if (count(job.id) === 0n || (job.total != null && count(job.total) < count(job.completed)))
    throw Error('Invalid task');
  if (job.total == null) count(job.completed);
  for (const name of [job.sourceName, job.destinationName]) {
    if (
      name != null &&
      (!name.trim() ||
        name.length > 192 ||
        /[\\/\p{Cc}\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/u.test(name))
    )
      throw Error('Invalid task name');
  }
}

// Apply a complete page or none of it. Missing events require a new snapshot.
export function applyTaskPage(current: Task[], cursor: string, page: TaskManagerStatus) {
  const latest = count(page.latestSequence);
  if (page.version !== 1 || page.jobs.length > 512 || page.events.length > 1024)
    throw Error('Invalid task page');
  if (page.resyncRequired) {
    if (page.events.length || new Set(page.jobs.map((j) => j.id)).size !== page.jobs.length)
      throw Error('Invalid task snapshot');
    page.jobs.forEach(validate);
    return page.jobs;
  }
  let sequence = count(cursor);
  if (page.jobs.length || latest !== sequence + BigInt(page.events.length))
    throw Error('Task event gap');
  if (!page.events.length) return current;
  const jobs = new Map(current.map((job) => [job.id, job]));
  for (const event of page.events) {
    if (count(event.sequence) !== ++sequence) throw Error('Out of order task event');
    validate(event.job);
    if (event.removed) jobs.delete(event.job.id);
    else jobs.set(event.job.id, event.job);
  }
  if (jobs.size > 512) throw Error('Task limit exceeded');
  return [...jobs.values()];
}

export function taskProgress(job: Task) {
  const done = BigInt(job.completed);
  const total = job.total == null ? null : BigInt(job.total);
  const entries = job.kind === 'DirectoryScan' || job.kind === 'DiskUsage';
  const amount = done.toLocaleString();
  if (total === null) {
    const text =
      done === 0n && !entries
        ? 'No count reported'
        : amount + (entries ? (done === 1n ? ' entry checked' : ' entries checked') : ' completed');
    return { text, value: undefined };
  }
  if (!total) return { text: entries ? '0 entries' : '0 of 0', value: undefined };
  // Truncate before conversion so an incomplete u64 counter can never round up to 100%.
  const value = Number((done * 1000n) / total) / 10;
  const percent = done > 0n && value === 0 ? '<0.1%' : value + '%';
  return { text: amount + ' of ' + total.toLocaleString() + ' · ' + percent, value };
}

// A fresh snapshot can contain many old terminal jobs. Announce only new transitions.
export function taskNotice(previous: Task[], page: TaskManagerStatus) {
  if (page.resyncRequired || !page.events.length) return;
  const finished = new Map<string, Task>();
  for (const { job, removed } of page.events) {
    if (
      removed ||
      taskActive(job) ||
      ['Thumbnail', 'Metadata', 'DirectoryScan', 'Preview'].includes(job.kind)
    )
      continue;
    finished.set(job.id, job);
  }
  if (!finished.size) return;
  for (const job of previous) if (!taskActive(job)) finished.delete(job.id);
  if (!finished.size) return;
  if (finished.size === 1) {
    const [job] = finished.values();
    if (job) return taskTitles[job.kind] + ' #' + job.id + ' · ' + taskStates[job.state];
  }
  const failed = [...finished.values()].filter((job) => job.state === 'Failed').length;
  return `${finished.size} tasks finished${failed ? ' · ' + failed + ' failed' : ''}. See Task Activity for details.`;
}
