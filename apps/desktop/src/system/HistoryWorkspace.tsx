import { ActivityState } from './ActivityState';
import { activityFailure } from '../shell/activity-issue';
import { activityShortcut } from '../shell/activity-keys';
import { useEffect, useState } from 'react';
import { Button, Icon, SearchField } from '@explorer/ui';
import { systemInventory } from '../gateway';
import { CopyPreview } from './CopyPreview';
import { historyReport, historyRow, type HistoryRow } from './history-model';
import './system.css';
import './history.css';

const pageSize = 20;
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' });

function Entries({ rows }: { rows: HistoryRow[] }) {
  const [query, setQuery] = useState('');
  const [action, setAction] = useState('');
  const [result, setResult] = useState('');
  const [page, setPage] = useState(0);
  const [format, setFormat] = useState<'JSON' | 'CSV' | null>(null);
  function resetPage() {
    setPage(0);
    setFormat(null);
  }
  const term = query.trim().toLowerCase();
  const matches = rows.filter(
    (row) =>
      (!action || row.action === action) &&
      (!result || row.result === result) &&
      (!term || Object.values(row).join(' ').toLowerCase().includes(term)),
  );
  const start = page * pageSize;
  const visible = matches.slice(start, start + pageSize);
  return (
    <>
      <div className="system-toolbar">
        <SearchField
          aria-keyshortcuts={activityShortcut('F')}
          label="Search history"
          placeholder="Search history"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            resetPage();
          }}
        />
        {(['action', 'result'] as const).map((field) => (
          <select
            key={field}
            aria-label={'Filter by ' + field}
            value={field === 'action' ? action : result}
            onChange={(e) => {
              (field === 'action' ? setAction : setResult)(e.target.value);
              resetPage();
            }}
          >
            <option value="">All {field}s</option>
            {[...new Set(rows.map((row) => row[field]))].sort().map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        ))}
        <Button
          aria-expanded={!!format}
          disabled={!matches.length}
          onClick={() => setFormat(format ? null : 'JSON')}
        >
          Export matches
        </Button>
      </div>
      {format && (
        <section className="system-card audit-export" aria-label="Export history">
          <div className="system-toolbar">
            <strong>Preview all {matches.length} matches</strong>
            <select
              aria-label="Export format"
              value={format}
              onChange={(e) => setFormat(e.target.value === 'CSV' ? 'CSV' : 'JSON')}
            >
              <option>JSON</option>
              <option>CSV</option>
            </select>
          </div>
          <p>Times use UTC. Check the text before copying it to the system clipboard.</p>
          <CopyPreview key={format} label={format} report={historyReport(matches, format)} />
        </section>
      )}
      <div className="system-list">
        <div className="system-pages">
          <span role="status">
            {matches.length
              ? `${start + 1}–${start + visible.length} of ${matches.length} events`
              : 'No matching events'}
          </span>
          {matches.length > pageSize ? (
            <>
              <Button disabled={!page} onClick={() => setPage(page - 1)}>
                Previous
              </Button>
              <Button
                disabled={start + pageSize >= matches.length}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </>
          ) : (
            !matches.length && (
              <Button
                onClick={() => {
                  setQuery('');
                  setAction('');
                  setResult('');
                  resetPage();
                }}
              >
                Clear filters
              </Button>
            )
          )}
        </div>
        <ol className="audit-events" aria-label="Recorded events">
          {visible.map((row, i) => (
            <li key={start + i}>
              <div>
                <strong>{row.action}</strong>
                <span>{row.target}</span>
              </div>
              <div>
                <strong>{row.result}</strong>
                <span>{row.error}</span>
              </div>
              <div>
                <span>{row.policy}</span>
                <span>Confirmation · {row.confirmation}</span>
              </div>
              <div>
                <time dateTime={row.timestamp}>{dateFormat.format(new Date(row.timestamp))}</time>
                <span>{row.durationMs} ms</span>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}

export function HistoryWorkspace() {
  const [load, setLoad] = useState(0);
  const [data, setData] = useState<
    { rows: HistoryRow[]; missed: boolean; limit: number } | string
  >();
  useEffect(() => {
    let current = true;
    void systemInventory('activityHistory')
      .then((view) => {
        if (view.kind !== 'activityHistory') throw Error('Unexpected history');
        if (current)
          setData({
            limit: view.data.limit,
            rows: view.data.events.map(historyRow),
            missed: view.data.missedWrites,
          });
      })
      .catch((error) => {
        if (current) setData(activityFailure(error, 'History unavailable.'));
      });
    return () => {
      current = false;
    };
  }, [load]);
  return (
    <section className="system-workspace audit-history" aria-label="Activity history">
      <header className="system-heading">
        <div>
          <h1>History</h1>
          <p>
            {data && typeof data !== 'string'
              ? `Last ${data.limit} events on this device, newest first.`
              : 'Local events, newest first.'}{' '}
            Names and paths are omitted.
          </p>
        </div>
        <Button
          data-activity-refresh=""
          aria-keyshortcuts={activityShortcut('R')}
          disabled={data === undefined}
          onClick={() => {
            setData(undefined);
            setLoad(load + 1);
          }}
        >
          <Icon name="refresh" />
          Refresh
        </Button>
      </header>
      {data === undefined ? (
        <ActivityState kind="loading" title="Loading history…" />
      ) : typeof data === 'string' ? (
        <ActivityState
          kind="error"
          title={data}
          detail="Refresh to try reading local history again."
        />
      ) : (
        <>
          {data.missed && <p role="alert">Some events could not be saved during this session.</p>}
          {data.rows.length ? (
            <Entries rows={data.rows} />
          ) : (
            <ActivityState
              title={data.missed ? 'No saved events to display.' : 'No recorded events yet.'}
              detail="Recorded task controls and activity reviews will appear here."
            />
          )}
          <p className="system-footnote">
            History covers task controls, app reviews, diagnostics, open file inspections and
            startup settings. Task numbers and anonymous references apply within a session. Accepted
            requests can still fail later.
          </p>
        </>
      )}
    </section>
  );
}
