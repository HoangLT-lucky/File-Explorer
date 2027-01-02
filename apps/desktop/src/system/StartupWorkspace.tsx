import { ActivityState } from './ActivityState';
import { activityFailure } from '../shell/activity-issue';
import { activityShortcut } from '../shell/activity-keys';
import { useEffect, useState } from 'react';
import { Button, Icon, SearchField } from '@explorer/ui';
import type { SystemInventoryView } from '@explorer/contracts';
import { systemInventory } from '../gateway';
import { materialPlatform } from '../shell/material';
import './system.css';
type Inventory = Extract<SystemInventoryView, { kind: 'startup' }>['data'];
export function StartupWorkspace() {
  const [data, setData] = useState<Inventory>();
  const [error, setError] = useState('');
  const [revision, refresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const windows = materialPlatform(navigator.platform) === 'windows';
  useEffect(() => {
    let live = true;
    setLoading(true);
    setError('');
    void systemInventory('startup')
      .then((reply) => {
        if (reply.kind !== 'startup') throw Error();
        if (live) {
          setData(reply.data);
          setPage(0);
        }
      })
      .catch((reason) => {
        if (live) {
          setData(undefined);
          setError(activityFailure(reason, 'Startup items could not be read.'));
        }
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [revision]);
  const rows =
    data?.entries.filter((e) =>
      (e.name + ' ' + e.scope).toLowerCase().includes(query.toLowerCase()),
    ) ?? [];
  const current = Math.min(page, Math.max(0, Math.ceil(rows.length / 40) - 1));
  async function open() {
    setOpening(true);
    setNotice('');
    try {
      const reply = await systemInventory('openStartupSettings');
      if (reply.kind !== 'openStartupSettings' || !reply.data) throw Error();
      setNotice(
        windows
          ? 'Startup Apps settings opened.'
          : 'System Settings opened. Choose General, then Login Items & Extensions.',
      );
    } catch (reason) {
      setNotice(
        activityFailure(reason, 'Settings could not be opened.') +
          ' Open your system settings manually.',
      );
    } finally {
      setOpening(false);
    }
  }
  return (
    <section className="system-workspace" aria-label="Startup and background items">
      <header className="system-heading">
        <div>
          <h1>Startup and background items</h1>
          <p>Review local definitions and manage permissions in system settings.</p>
        </div>
        <Button
          data-activity-refresh=""
          aria-keyshortcuts={activityShortcut('R')}
          disabled={loading}
          onClick={() => refresh((n) => n + 1)}
        >
          <Icon name="refresh" />
          Refresh
        </Button>
      </header>
      <div className="system-card">
        <h2>{windows ? 'Startup Apps' : 'Login Items & Extensions'}</h2>
        <p>
          {windows
            ? 'Review apps that start when you sign in. Background permissions for supported apps are available under Installed apps, then Advanced options.'
            : 'Review Open at Login and background activity under General in System Settings.'}
        </p>
        <Button disabled={opening} onClick={() => void open()}>
          <Icon name="settings" />
          {opening ? 'Opening…' : 'Open system settings'}
        </Button>
        {notice && <p role="status">{notice}</p>}
      </div>
      <h2>Local launch definitions</h2>
      <p className="system-footnote">
        Read-only · These filenames do not establish registration, enabled state or current
        activity. App-managed login items and system services are outside this list.
      </p>
      {loading ? (
        <ActivityState kind="loading" title="Reading startup definitions…" />
      ) : error ? (
        <ActivityState
          kind="error"
          title={error}
          detail="Refresh to retry the startup inventory or review startup apps in system settings."
        />
      ) : !data?.supported ? (
        <ActivityState
          kind="unavailable"
          title="Local startup inventory is unavailable on this platform."
          detail="Use system settings to review startup apps."
        />
      ) : (
        <>
          <SearchField
            aria-keyshortcuts={activityShortcut('F')}
            label="Find a startup definition"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
          <p className="system-footnote">
            {rows.length} {rows.length === 1 ? 'definition' : 'definitions'}
            {!data.complete && ' · Some locations or entries could not be read'}
          </p>
          {!rows.length ? (
            <ActivityState
              title={
                data.entries.length
                  ? 'No matching definitions.'
                  : data.complete
                    ? 'No definitions found in the inspected locations.'
                    : 'No startup definitions could be listed.'
              }
              detail={
                data.entries.length
                  ? 'Clear the search to see all reported definitions.'
                  : 'Other login and background items may exist. Review them in system settings.'
              }
            />
          ) : (
            <div className="startup-definitions process-scroll">
              <table aria-label="Local launch definitions">
                <thead>
                  <tr>
                    <th scope="col">Definition</th>
                    <th scope="col">Location</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(current * 40, current * 40 + 40).map((e) => (
                    <tr key={e.scope + e.name}>
                      <td style={{ overflowWrap: 'anywhere' }}>{e.name}</td>
                      <td>{e.scope}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {rows.length > 40 && (
            <footer className="system-pages">
              <Button disabled={!current} onClick={() => setPage(current - 1)}>
                Previous
              </Button>
              <span>
                Page {current + 1} of {Math.ceil(rows.length / 40)}
              </span>
              <Button
                disabled={(current + 1) * 40 >= rows.length}
                onClick={() => setPage(current + 1)}
              >
                Next
              </Button>
            </footer>
          )}
        </>
      )}
    </section>
  );
}
