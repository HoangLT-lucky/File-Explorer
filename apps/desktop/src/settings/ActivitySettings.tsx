import { useEffect, useState } from 'react';
import { Button, Checkbox, Dialog, Icon, Select } from '@explorer/ui';
import { systemInventory } from '../gateway';
import { intervals, useActivityPreferences } from './activity-preferences';

function HistoryRetention() {
  const [limit, setLimit] = useState<number>();
  const [review, setReview] = useState<number>();
  const [revision, reload] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'saving' | 'failed' | 'saved'>(
    'loading',
  );
  useEffect(() => {
    let live = true;
    // A discarded development mount must not occupy the shared inventory slot.
    queueMicrotask(() => {
      if (!live) return;
      void systemInventory('activityRetention')
        .then((reply) => {
          if (reply.kind !== 'activityRetention') throw Error();
          if (live) {
            setLimit(reply.data);
            setStatus('ready');
          }
        })
        .catch(() => {
          if (live) setStatus('failed');
        });
    });
    return () => {
      live = false;
    };
  }, [revision]);
  async function save(next: number) {
    if (limit == null || status === 'saving') return;
    setReview(undefined);
    setStatus('saving');
    try {
      const reply = await systemInventory('setActivityRetention', { expected: limit, limit: next });
      if (reply.kind !== 'setActivityRetention' || reply.data !== next) throw Error();
      setLimit(reply.data);
      setStatus('saved');
    } catch {
      setStatus('failed');
    }
  }
  if (status === 'failed')
    return (
      <>
        <p role="alert">Could not verify the history limit. Reload it before making changes.</p>
        <Button
          onClick={() => {
            setStatus('loading');
            reload((n) => n + 1);
          }}
        >
          Reload history limit
        </Button>
      </>
    );
  return (
    <>
      <div className="settings-material-controls">
        <Select
          label="History retention"
          value={limit ?? ''}
          disabled={status === 'loading' || status === 'saving'}
          onChange={(event) => {
            const next = Number(event.target.value);
            if (limit != null && next < limit) setReview(next);
            else void save(next);
          }}
        >
          {limit == null && <option value="">Loading…</option>}
          {[100, 250, 500].map((n) => (
            <option key={n} value={n}>
              {n} events
            </option>
          ))}
        </Select>
      </div>
      <p role="status">
        {status === 'saving'
          ? 'Saving history limit…'
          : status === 'saved'
            ? `History now keeps up to ${limit} events.`
            : 'Keep the newest events in local System Activity history across launches.'}
      </p>
      <Dialog
        open={review !== undefined}
        title="Reduce activity history?"
        onClose={() => setReview(undefined)}
        actions={
          <Button
            variant="primary"
            onClick={() => {
              if (review != null) void save(review);
            }}
          >
            Keep {review} events
          </Button>
        }
      >
        <p>
          Only the newest {review} events will remain. Older events will be removed from History
          immediately. Increasing the limit later cannot restore them.
        </p>
      </Dialog>
    </>
  );
}

export function ActivitySettings() {
  const { preferences, update, failed } = useActivityPreferences();
  return (
    <>
      <div className="settings-material-controls">
        <Select
          label="Sampling interval"
          value={preferences.intervalMs}
          onChange={(e) => update({ intervalMs: Number(e.target.value) })}
        >
          {intervals.map((ms) => (
            <option key={ms} value={ms}>
              {ms / 1000} seconds
            </option>
          ))}
        </Select>
      </div>
      <p>Overview and Processes share this interval. You can also change it in either view.</p>
      <Checkbox
        label="Sample host metrics in the background"
        checked={preferences.background}
        onChange={(e) => update({ background: e.target.checked })}
      />
      <p>
        While the window is hidden, update system readings every 10 seconds. Process lists stay
        paused. Leaving the monitor or choosing Pause stops sampling.
      </p>
      <Checkbox
        label="Show task notifications"
        checked={preferences.notifications}
        onChange={(e) => update({ notifications: e.target.checked })}
      />
      <p>
        Show in-app notices when file operations, scans or indexing finish. Safety prompts and
        errors stay visible.
      </p>
      {failed && <p role="alert">The preference could not be saved on this device.</p>}
      <HistoryRetention />
      <div className="activity-protections">
        <strong>
          <Icon name="lock" /> Always on
        </strong>
        <p>
          Protected processes stay read-only. App controls require identity checks and native
          confirmation. Force quit also requires a failed normal quit and a fresh activity check.
        </p>
      </div>
    </>
  );
}
