import { useEffect, useState } from 'react';
import type { SystemInventoryView } from '@explorer/contracts';
import { Button, Icon, SearchField } from '@explorer/ui';
import { systemInventory } from '../gateway';
import './uninstaller.css';

type Inventory = Extract<SystemInventoryView, { kind: 'applications' }>['data'];
type App = Inventory['applications'][number];
type Review = Extract<SystemInventoryView, { kind: 'uninstallReview' }>['data'];

function Handoff({ app }: { app?: App }) {
  const [state, setState] = useState<'ready' | 'busy' | 'sent' | 'failed'>('ready');
  async function launch() {
    setState('busy');
    try {
      const response = await systemInventory('nativeUninstall', app?.key);
      setState(response.kind === 'nativeUninstall' && response.data ? 'sent' : 'failed');
    } catch {
      setState('failed');
    }
  }
  return (
    <>
      <Button disabled={state === 'busy' || state === 'failed'} onClick={() => void launch()}>
        <Icon name="packageMinus" />
        {app ? 'Show in Finder' : 'Open Installed apps'}
      </Button>
      {state === 'sent' && (
        <p role="status">Request sent. Refresh the inventory after making changes.</p>
      )}
      {state === 'failed' && (
        <p role="alert">Could not open the native view. Refresh and review again.</p>
      )}
    </>
  );
}

function AppReview({ app }: { app: App }) {
  const protectedApp = app.scope !== 'User' && app.scope !== 'Local';
  const [review, setReview] = useState<Review>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (protectedApp) return;
    let active = true;
    void systemInventory('uninstallReview', app.key)
      .then((result) => {
        if (active && result.kind === 'uninstallReview') setReview(result.data);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [app.key, protectedApp]);
  return (
    <aside aria-label="Uninstall review">
      <div>
        <h2>{app.name}</h2>
        <p>{app.location}</p>
      </div>
      {protectedApp ? (
        <p>System or unknown application. Removal is unavailable.</p>
      ) : failed ? (
        <p role="alert">This app is protected, changed or unavailable. Refresh the inventory.</p>
      ) : !review ? (
        <p role="status">Checking support folders…</p>
      ) : (
        <>
          <div>
            <h3>Support files</h3>
            {review.supportFolders.map((folder) => (
              <p key={folder}>{folder}</p>
            ))}
            {!review.supportFolders.length && (
              <p>No matching folders found in the locations checked.</p>
            )}
            {!review.complete && <p>Some locations could not be checked.</p>}
            <p>
              Matches use the app name in Application Support, Caches and Logs. These folders may
              contain shared files or personal data. Leave them in place.
            </p>
          </div>
          <div>
            <h3>User data</h3>
            <p>
              Documents, projects and account data are outside this check. Back up your work before
              uninstalling.
            </p>
          </div>
          <div>
            <h3>Uninstall on macOS</h3>
            <p>
              Quit the app and use its vendor uninstaller if available. For standalone apps, verify
              the selection in Finder and choose Move to Trash.
            </p>
            <Handoff app={app} />
          </div>
        </>
      )}
    </aside>
  );
}

export function Uninstaller() {
  const [inventory, setInventory] = useState<Inventory>();
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState('');
  useEffect(() => {
    let active = true;
    void systemInventory('applications')
      .then((result) => {
        if (active && result.kind === 'applications') setInventory(result.data);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [revision]);
  const apps =
    inventory?.applications.filter((app) =>
      app.name.toLowerCase().includes(query.trim().toLowerCase()),
    ) ?? [];
  const current = apps.find((app) => app.key === selected);
  return (
    <section className="uninstaller" aria-label="Installed applications">
      <header>
        {inventory?.supported && (
          <SearchField
            label="Filter installed apps"
            placeholder="Find an application"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSelected('');
            }}
          />
        )}
        <span>
          {inventory?.supported
            ? apps.length + ' apps' + (inventory.complete ? '' : ' · Partial inventory')
            : ''}
        </span>
        <Button
          disabled={!inventory && !failed}
          onClick={() => {
            setInventory(undefined);
            setFailed(false);
            setSelected('');
            setRevision((v) => v + 1);
          }}
        >
          <Icon name="refresh" />
          Refresh
        </Button>
      </header>
      {failed ? (
        <p role="alert">Inventory unavailable. Try refreshing.</p>
      ) : !inventory ? (
        <p role="status">Loading applications…</p>
      ) : !inventory.supported ? (
        <aside>
          <h2>Installed apps in Windows Settings</h2>
          <p>
            Choose an application in Settings and use its Uninstall option. Review the publisher’s
            prompts and back up your data first.
          </p>
          <p>File Explorer leaves support files, shared dependencies and user data untouched.</p>
          <Handoff />
        </aside>
      ) : (
        <div className="uninstall-grid">
          <div className="uninstall-list">
            {apps.map((app) => (
              <button
                type="button"
                key={app.key}
                aria-pressed={selected === app.key}
                onClick={() => setSelected(app.key)}
              >
                <Icon name="app" />
                <span>
                  {app.name}
                  <small>{app.location}</small>
                </span>
              </button>
            ))}
            {!apps.length && <p>No matching applications.</p>}
          </div>
          {current ? (
            <AppReview key={current.key} app={current} />
          ) : (
            <aside>
              <h2>Review an application</h2>
              <p>
                Select an app to check for possible support folders. File Explorer never deletes
                apps or their data here.
              </p>
            </aside>
          )}
        </div>
      )}
    </section>
  );
}
