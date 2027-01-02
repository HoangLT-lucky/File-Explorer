import { escapePanel } from '../shell/activity-keys';
import { useId, useState } from 'react';
import { cellText } from './process-columns';
import { CreativeActivity } from './CreativeActivity';
import { ProcessFiles } from './ProcessFiles';
import { Button, Icon, TrendChart, SegmentedControl } from '@explorer/ui';
import { ApplicationIcon } from './ApplicationIcon';
import { formatBytes } from '../features/file-format';
import {
  controlReason,
  quitReviewKey,
  systemProtected,
  processFileKey,
  type ProcessSelection,
} from './process-model';
import { numberValue } from './monitor-model';

const cpu = (n: number) => n.toFixed(1) + '%';
const bytes = (n: number) => formatBytes(String(Math.round(n)));
const rate = (n: number) => bytes(n) + '/s';
const display = (value: number | string | null | undefined, format: (n: number) => string) => {
  const n = numberValue(value);
  return n == null ? 'Unavailable' : format(n);
};
const status = {
  observed: 'Last observed sample',
  gap: 'Sampling interrupted · last observed values',
  notObserved: 'Not observed in latest sample · may have exited or become inaccessible',
  replaced: 'PID has been reused · tracking stopped',
  unverified: 'Instance identity unavailable · tracking stopped',
};
type Section = 'overview' | 'resources' | 'files' | 'safety';
export function ProcessDetails({
  selection,
  onClose,
}: {
  selection: ProcessSelection;
  onClose: () => void;
}) {
  const identity = useId();
  const { last, history } = selection;
  const [section, setSection] = useState<Section>('overview');
  const current = selection.status === 'observed';
  const review = current && quitReviewKey(last);
  const canInspect = current && processFileKey(last);
  const protectedSystem = current && systemProtected(last);
  const writes = numberValue(last.writeBytesPerSecond);
  return (
    <aside
      tabIndex={-1}
      className="process-inspector"
      aria-label="Process details"
      aria-describedby={identity + ' ' + identity + '-safety'}
      onKeyDown={(event) => escapePanel(event, onClose)}
    >
      <header className="process-inspector-heading">
        <ApplicationIcon appKey={last.appKey} process />
        <div id={identity}>
          <h3 title={last.name}>{last.name}</h3>
          <small>
            PID {last.pid} · {last.appName ?? 'No matched application'}
          </small>
        </div>
        <Button onClick={onClose} aria-label="Close process details" aria-keyshortcuts="Escape">
          <Icon name="close" />
        </Button>
      </header>
      <p className="process-sample-status" data-status={selection.status}>
        {status[selection.status]} · {new Date(selection.at).toLocaleTimeString()}
      </p>
      <p className="system-footnote" id={identity + '-safety'}>
        {review
          ? 'Quit requires native verification and confirmation'
          : 'Monitor only · ' + (current ? controlReason(last) : 'No current sample')}
        . Unsaved work is unknown.
      </p>
      {!last.instanceId && selection.status === 'observed' && (
        <p className="system-footnote">Snapshot only. Instance identity unavailable.</p>
      )}
      <SegmentedControl<Section>
        label="Process inspector view"
        value={section}
        onChange={setSection}
        options={[
          { value: 'overview', label: 'Overview' },
          { value: 'resources', label: 'Resources' },
          { value: 'files', label: 'Files' },
          { value: 'safety', label: 'Safety' },
        ]}
      />
      {current && last.creativeProfile && (section === 'overview' || section === 'safety') && (
        <CreativeActivity processes={[last]} />
      )}
      {protectedSystem && (section === 'files' || section === 'safety') && (
        <div className="process-protection" role="note">
          <Icon name="lock" />
          <div>
            <strong>Protected system process</strong>
            This operation is blocked by mandatory system protection. No override.
          </div>
        </div>
      )}
      {section === 'overview' && (
        <>
          <dl className="process-facts" aria-label="Process identity">
            <div>
              <dt>Status</dt>
              <dd>{cellText(last, 'status')}</dd>
            </div>
            <div>
              <dt>Owner</dt>
              <dd>{cellText(last, 'owner')}</dd>
            </div>
            <div>
              <dt>Parent PID</dt>
              <dd>{cellText(last, 'parentPid')}</dd>
            </div>
            <div>
              <dt>Started</dt>
              <dd>{cellText(last, 'startedUnixMs')}</dd>
            </div>
            <div>
              <dt>Threads</dt>
              <dd>{cellText(last, 'threadCount')}</dd>
            </div>
            <div>
              <dt>CPU time</dt>
              <dd>{cellText(last, 'cpuTimeMs')}</dd>
            </div>
            <div>
              <dt>CPU usage</dt>
              <dd>{cellText(last, 'cpuPercent')}</dd>
            </div>
            <div>
              <dt>Resident RAM</dt>
              <dd>{cellText(last, 'residentBytes')}</dd>
            </div>
          </dl>
          <p className="system-footnote">
            A dash means unavailable. CPU time adds user and system time across threads. Parent PID
            describes this sample only.
          </p>
        </>
      )}
      {section === 'resources' && (
        <>
          <div className="process-detail-charts">
            <article className="process-detail-metric">
              <div>
                <span>CPU usage</span>
                <strong>{display(last.cpuPercent, cpu)}</strong>
              </div>
              <TrendChart
                label="Selected process CPU history"
                series={[{ label: 'CPU', tone: 'cpu', points: history.cpu }]}
                format={cpu}
                inspect
              />
            </article>
            <article className="process-detail-metric">
              <div>
                <span>Resident RAM</span>
                <strong>{display(last.residentBytes, bytes)}</strong>
              </div>
              <TrendChart
                label="Selected process RAM history"
                series={[{ label: 'RAM', tone: 'memory', points: history.memory }]}
                format={bytes}
                inspect
              />
            </article>
            <article className="process-detail-metric">
              <div>
                <span>Disk read</span>
                <strong>{display(last.readBytesPerSecond, rate)}</strong>
              </div>
              <div>
                <span>Disk write</span>
                <strong>{display(last.writeBytesPerSecond, rate)}</strong>
              </div>
              <TrendChart
                label="Selected process I/O history"
                series={[
                  { label: 'Read', tone: 'disk', points: history.read },
                  { label: 'Write', tone: 'write', points: history.write },
                ]}
                format={rate}
                inspect
              />
            </article>
          </div>
          <p className="system-footnote">
            History starts at selection and keeps up to 60 samples. CPU can exceed 100%.
          </p>
        </>
      )}
      {section === 'files' &&
        !protectedSystem &&
        (canInspect ? (
          <ProcessFiles key={canInspect} fileKey={canInspect} />
        ) : (
          <p className="system-footnote">
            {!current
              ? 'A current sample is required. Resume sampling or select a current process.'
              : last.owner === 'otherUser' || last.owner === 'privileged'
                ? 'File inspection is limited to processes owned by the current user.'
                : 'File inspection is unavailable for this process. A verified current-user instance is required.'}
          </p>
        ))}
      {section === 'safety' && (
        <>
          <dl className="process-facts" aria-label="Process safeguards">
            <div>
              <dt>Process control</dt>
              <dd>{review ? 'Normal quit requires review' : 'Disabled'}</dd>
            </div>
            <div>
              <dt>Tracking</dt>
              <dd>
                {!current
                  ? 'No current sample'
                  : last.instanceId
                    ? 'PID and start time'
                    : 'Snapshot only'}
              </dd>
            </div>
            <div>
              <dt>Unsaved work</dt>
              <dd>Unknown</dd>
            </div>
            <div>
              <dt>Disk writes</dt>
              <dd>
                {!current || writes == null
                  ? 'Unknown'
                  : writes > 0
                    ? rate(writes) + ' observed'
                    : 'None measured'}
              </dd>
            </div>
          </dl>
          <p className="system-footnote">
            A process can have unsaved work or pending writes even when its measured write rate is
            zero. An open file does not establish that a write is in progress.
          </p>
          <p className="system-footnote">
            {review
              ? 'Save your work first. In Actions, Quit… requests a normal quit. Restart… waits up to five seconds for verified exit before reopening the same app. Documents may stay closed. Force quit requires a separate review and can cause data loss.'
              : 'The inspector cannot quit, restart or change this process. Process names and app icons do not verify the publisher.'}
          </p>
        </>
      )}
    </aside>
  );
}
