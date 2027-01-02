import { activityShortcut } from '../shell/activity-keys';
import { useState } from 'react';
import { Button, Icon, SearchField, SegmentedControl, StatusBadge } from '@explorer/ui';
import { taskIcons } from './activity-views';
import type { ShellController } from './controller';
import {
  taskActions,
  taskActive,
  taskNote,
  taskProgress,
  taskStates,
  taskTitles,
  type Task,
  type TaskAction,
} from './task-model';
import './task-manager.css';

type Props = {
  controller: ShellController;
  openAll?: () => void;
};
type Filter = 'all' | 'active' | 'finished';
const pageSize = 20;
const controls = { Pause: 'pause', Resume: 'play', Cancel: 'stop' } as const;
const pendingLabels = {
  Pause: 'Requesting pause…',
  Resume: 'Requesting resume…',
  Cancel: 'Requesting cancellation…',
};

function TaskRow({
  job,
  pending,
  available,
  onControl,
}: {
  job: Task;
  pending: TaskAction | undefined;
  available: boolean;
  onControl: (action: TaskAction) => void;
}) {
  const title = taskTitles[job.kind];
  const label = title + ' #' + job.id;
  const note = taskNote(job);
  const { text, value } = taskProgress(job);
  const tone =
    job.state === 'Failed'
      ? 'danger'
      : job.state === 'Succeeded'
        ? 'success'
        : job.state === 'Running'
          ? 'info'
          : 'neutral';
  const actions = taskActions(job);
  return (
    <li className="activity-row" aria-label={label}>
      <div className="task-identity">
        <span className="task-icon">
          <Icon name={taskIcons[job.kind]} />
        </span>
        <div>
          <strong>{title}</strong>
          <span className="task-meta">
            #{job.id} · {job.priority}
            {job.attempt > 1 && ' · Attempt ' + job.attempt}
          </span>
          {job.sourceName && (
            <div className="task-location">
              From <bdi>{job.sourceName}</bdi>
            </div>
          )}
          {job.destinationName && (
            <div className="task-location">
              To <bdi>{job.destinationName}</bdi>
            </div>
          )}
        </div>
      </div>
      <div className="task-progress">
        <span>{text}</span>
        {value !== undefined && (
          <progress
            max={100}
            value={value}
            aria-label={label + ' progress'}
            aria-valuetext={text}
          />
        )}
        {value === undefined && job.total == null && job.state === 'Running' && (
          <span className="task-unknown">Total unknown</span>
        )}
      </div>
      <div className="task-state">
        <StatusBadge tone={tone}>{taskStates[job.state]}</StatusBadge>
      </div>
      {actions.length > 0 && (
        <div className="task-actions">
          {actions.map((action) => (
            <Button
              key={action === 'Cancel' ? 'cancel' : 'toggle'}
              aria-label={action + ' ' + label}
              disabled={!available || !!pending}
              onClick={() => onControl(action)}
            >
              <Icon name={controls[action]} />
              {action}
            </Button>
          ))}
        </div>
      )}
      {(pending || note) && (
        <span className="task-note" role="status">
          {pending ? pendingLabels[pending] : note}
        </span>
      )}
    </li>
  );
}

export function TaskManager({ controller, openAll }: Props) {
  const { jobs, pendingTasks, phase, taskPhase } = controller.state;
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const compact = !!openAll;
  const available = phase === 'ready' && taskPhase === 'ready';
  const unavailable = phase === 'unavailable' || taskPhase === 'unavailable';
  const active = jobs.filter(taskActive);
  const finished = jobs.filter((job) => !taskActive(job));
  const rows =
    filter === 'active' ? active : filter === 'finished' ? finished : [...active, ...finished];
  const needle = query.trim().toLocaleLowerCase();
  const matches = needle
    ? rows.filter((job) =>
        [
          taskTitles[job.kind],
          job.sourceName,
          job.destinationName,
          taskStates[job.state],
          '#' + job.id,
        ].some((value) => value?.toLocaleLowerCase().includes(needle)),
      )
    : rows;
  const last = Math.max(0, Math.ceil(matches.length / pageSize) - 1);
  const current = Math.min(last, page);
  const start = current * pageSize;
  const visible = compact ? matches.slice(0, 4) : matches.slice(start, start + pageSize);

  async function refresh() {
    setRefreshing(true);
    try {
      if (phase === 'unavailable') await controller.start();
      await controller.poll();
    } finally {
      setRefreshing(false);
    }
  }
  const refreshButton = (
    <Button
      disabled={refreshing || phase === 'closing' || phase === 'loading'}
      onClick={() => void refresh()}
      data-activity-refresh={compact ? undefined : ''}
      aria-keyshortcuts={compact ? undefined : activityShortcut('R')}
      aria-label="Refresh tasks"
    >
      <Icon name="refresh" />
      {refreshing ? 'Refreshing…' : 'Refresh'}
    </Button>
  );
  return (
    <div className="task-manager" data-compact={compact}>
      {compact ? (
        <div className="task-panel-heading">
          <h2>Background tasks</h2>
          {import.meta.env.DEV && (
            <Button onClick={() => void controller.simulate()} disabled={!available}>
              Simulate background job
            </Button>
          )}
          <Button onClick={openAll}>View all tasks</Button>
        </div>
      ) : (
        <div className="workspace-heading">
          <div>
            <h1>Task Activity</h1>
            <p>
              File Explorer tasks in this session. Pause and cancel take effect at safe stopping
              points.
            </p>
          </div>
          {refreshButton}
        </div>
      )}
      {unavailable && (
        <div className="task-warning" role="alert">
          Task status unavailable. {controller.state.taskIssue}
          {jobs.length > 0 && ' Showing the last update. Controls are disabled.'}
          {compact && refreshButton}
        </div>
      )}
      {!available && !unavailable && (
        <p role="status">
          {phase === 'closing' ? 'Closing File Explorer…' : 'Checking background tasks…'}
        </p>
      )}
      {!!jobs.length && !compact && (
        <div className="task-tools">
          <SegmentedControl<Filter>
            label="Filter tasks"
            value={filter}
            onChange={(value) => {
              setFilter(value);
              setPage(0);
            }}
            options={[
              { value: 'all', label: 'All ' + jobs.length },
              { value: 'active', label: 'Active ' + active.length },
              { value: 'finished', label: 'Finished ' + finished.length },
            ]}
          />
          <SearchField
            aria-keyshortcuts={activityShortcut('F')}
            label="Search tasks"
            placeholder="Task, name or ID"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
        </div>
      )}
      {visible.length > 0 && (
        <ul className="activity-list" aria-label="File Explorer tasks">
          {visible.map((job) => (
            <TaskRow
              key={job.id}
              job={job}
              pending={pendingTasks.get(job.id)}
              available={available}
              onControl={(action) => void controller.controlTask(job.id, action)}
            />
          ))}
        </ul>
      )}
      {available && !jobs.length && (
        <div className="empty-state" role="status">
          <Icon name="checklist" />
          <p>{compact ? 'No background tasks' : 'No background jobs'}</p>
        </div>
      )}
      {available && !!jobs.length && !matches.length && (
        <div className="empty-state">
          <p role="status">No matching tasks</p>
          <Button
            onClick={() => {
              setQuery('');
              setFilter('all');
              setPage(0);
            }}
          >
            Clear filters
          </Button>
        </div>
      )}
      {!compact && last > 0 && (
        <div className="task-pagination">
          <Button disabled={!current} onClick={() => setPage(current - 1)}>
            Previous
          </Button>
          <span aria-live="polite">
            {start + 1}–{start + visible.length} of {matches.length}
          </span>
          <Button disabled={current === last} onClick={() => setPage(current + 1)}>
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
