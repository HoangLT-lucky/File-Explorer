import { useState, useSyncExternalStore } from 'react';
import { Icon } from '@explorer/ui';
import {
  canSchedule,
  defaults,
  read,
  save,
  snapshot,
  subscribe,
  targets,
  valid,
  type Schedule,
} from '../features/maintenance';
import { volumeKey, type MountedVolume } from '../features/volume-model';
import { displayPath } from '../features/file-format';
import './scheduled-maintenance.css';

export function ScheduledMaintenance({
  volumes,
  refresh,
}: {
  volumes: MountedVolume[] | undefined;
  refresh: () => void;
}) {
  const raw = useSyncExternalStore(subscribe, snapshot);
  const active = read(raw);
  const [draft, set] = useState(defaults);
  const [error, setError] = useState(false);
  const s = active ?? draft;
  const choices = targets(volumes);
  const found = choices.some((v) => volumeKey(v) === s.target);
  const supported = canSchedule();
  const change = (value: Schedule | null) => {
    try {
      save(value);
      setError(false);
    } catch {
      setError(true);
    }
  };
  return (
    <section className="schedule" aria-label="Scan schedule">
      <header>
        <Icon name="calendarClock" />
        <div>
          <h2>{active ? 'Schedule enabled' : 'Schedule off'}</h2>
          <p>
            Read-only disk analysis while File Explorer is open. Files are never moved or deleted.
          </p>
          {active && (
            <p role="status">
              {active.status} Next check from {new Date(active.next).toLocaleString()}.
            </p>
          )}
        </div>
        {raw !== null && (
          <button
            onClick={() => {
              if (active) set(active);
              change(null);
            }}
          >
            {active ? 'Turn off' : 'Clear invalid schedule'}
          </button>
        )}
      </header>
      {!navigator.locks && (
        <p role="note">
          Scheduling requires the main File Explorer window to stay open.{' '}
          {supported ? '' : 'Enable it in the main window.'}
        </p>
      )}
      {error && <p role="alert">Could not save changes. Check local storage.</p>}
      {raw !== null && !active && (
        <p role="alert">The saved schedule is invalid. Clear it to start again.</p>
      )}
      <fieldset disabled={!!active}>
        <legend>Disk analysis</legend>
        <label>
          <span>Internal volume</span>
          <select value={s.target} onChange={(e) => set({ ...s, target: e.target.value })}>
            <option value="">Choose a volume</option>
            {!found && s.target && <option value={s.target}>Unavailable volume</option>}
            {choices.map((v) => (
              <option key={volumeKey(v)} value={volumeKey(v)}>
                {v.label} · {displayPath(v.mount)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Repeat</span>
          <select value={s.days} onChange={(e) => set({ ...s, days: Number(e.target.value) })}>
            <option value={1}>Every 24 hours</option>
            <option value={7}>Every 7 days</option>
          </select>
        </label>
        <label>
          <span>In-app low space alert</span>
          <select
            value={s.threshold}
            onChange={(e) => set({ ...s, threshold: Number(e.target.value) })}
          >
            <option value={0}>Off</option>
            {[5, 10, 20].map((n) => (
              <option key={n} value={n}>
                Below {n}% available
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Quiet hours</span>
          <input
            type="checkbox"
            checked={s.quiet}
            onChange={(e) =>
              set({
                ...s,
                quiet: e.target.checked,
                start: s.start || defaults.start,
                end: s.end || defaults.end,
              })
            }
          />
        </label>
        {s.quiet && (
          <div className="schedule-times">
            <label>
              From
              <input
                type="time"
                value={s.start}
                onChange={(e) => set({ ...s, start: e.target.value })}
              />
            </label>
            <label>
              Until
              <input
                type="time"
                value={s.end}
                onChange={(e) => set({ ...s, end: e.target.value })}
              />
            </label>
          </div>
        )}
        {s.quiet && (!s.start || !s.end || s.start === s.end) && (
          <p role="alert">Choose different start and end times.</p>
        )}
        {s.quiet && (
          <p>Quiet hours use local time and delay new scans and alerts. Running scans continue.</p>
        )}
        <label>
          <span>Resource use</span>
          <select
            value={s.idle ? 'idle' : 'background'}
            onChange={(e) => set({ ...s, idle: e.target.value === 'idle' })}
          >
            <option value="idle">After 5 minutes idle</option>
            <option value="background">When other jobs finish</option>
          </select>
        </label>
        <p>
          Runs one background scan at a time using conservative exclusions. Idle time measures
          activity in this window. Review results in Storage History.
        </p>
      </fieldset>
      {!found && (
        <p>
          {s.target
            ? 'Selected volume unavailable.'
            : 'Only identified internal volumes are eligible.'}{' '}
          <button onClick={refresh}>Refresh volumes</button>
        </p>
      )}
      {active ? (
        <p>Turn off scheduling to edit. To stop a running scan, use Activity.</p>
      ) : (
        <footer>
          <p>
            The first check runs as soon as conditions allow. Missed checks run once when you
            return.
          </p>
          <button
            className="primary"
            disabled={!supported || !found || !valid(s) || raw !== null}
            onClick={() =>
              change({ ...s, next: Date.now(), status: 'Waiting for an eligible time.' })
            }
          >
            Enable schedule
          </button>
        </footer>
      )}
    </section>
  );
}
