import { useState } from 'react';
import { Button, Icon } from '@explorer/ui';
import {
  historyAdvice,
  parseHistory,
  profiles,
  readSettings,
  recommendations,
  type HistorySettings,
  type Profile,
} from './application-advisor';
import './application-advisor.css';

function CodeHistory({ profile }: { profile: Profile }) {
  const [settings, setSettings] = useState<HistorySettings | null>();
  return (
    <details className="advisor-code">
      <summary>Visual Studio Code · Local History</summary>
      <p>
        Paste only selected lines from settings.json for workbench.localHistory.enabled,
        workbench.localHistory.maxFileEntries or workbench.localHistory.maxFileSize. Omit braces and
        comments. Values stay in this view. Other settings and overrides are unknown.
      </p>
      <input
        aria-label="Paste Local History settings"
        placeholder="Paste selected settings here"
        value=""
        autoComplete="off"
        spellCheck={false}
        onChange={() => {}}
        onPaste={(e) => {
          e.preventDefault();
          setSettings(parseHistory(e.clipboardData.getData('text/plain')) ?? null);
        }}
      />
      {settings === null && (
        <p role="alert">
          Paste up to three supported lines with a boolean for enabled or positive whole numbers for
          limits.
        </p>
      )}
      {settings && (
        <div role="status">
          <p>
            Local History ·{' '}
            {settings.enabled === undefined ? 'Unknown' : settings.enabled ? 'On' : 'Off'} · Entries
            per file · {settings.maxFileEntries ?? 'Unknown'} · File size limit ·{' '}
            {settings.maxFileSize === undefined ? 'Unknown' : settings.maxFileSize + ' KB'}
          </p>
          <p>{historyAdvice(settings, profile)}</p>
          <Button onClick={() => setSettings(undefined)}>Forget selection</Button>
        </div>
      )}
    </details>
  );
}

export function ApplicationAdvisor() {
  const [profile, setProfile] = useState<Profile>('Balanced');
  const [settings, setSettings] = useState(readSettings);
  return (
    <section className="advisor" aria-label="Application recommendations">
      <p>Compare suggestions without changing settings. Choose a profile to see the trade-offs.</p>
      <div role="group" aria-label="Advice profile">
        {profiles.map((p) => (
          <button type="button" key={p} aria-pressed={profile === p} onClick={() => setProfile(p)}>
            {p}
          </button>
        ))}
      </div>
      <header>
        <h2>File Explorer</h2>
        <Button onClick={() => setSettings(readSettings())}>
          <Icon name="refresh" />
          Refresh settings
        </Button>
      </header>
      <div className="advisor-list">
        {recommendations(settings, profile).map((row) => (
          <section key={row.title}>
            <Icon name={row.icon} />
            <div>
              <h3>{row.title}</h3>
              <p>{row.source ? row.source + ' · ' + row.current : 'Setting unavailable'}</p>
            </div>
            <div>
              {row.advice}
              <p>{row.location}</p>
            </div>
          </section>
        ))}
      </div>
      <CodeHistory profile={profile} />
    </section>
  );
}
