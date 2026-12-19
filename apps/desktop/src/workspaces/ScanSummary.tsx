import type { UsageView } from '@explorer/contracts';
import { formatCount, formatBytes } from '../features/file-format';

export function ScanSummary({ data }: { data: UsageView }) {
  const root = data.nodes[0];
  if (!root) return null;
  const unknown = (bytes?: string | null) => (bytes == null ? 'Unknown' : formatBytes(bytes));
  return (
    <section aria-label="Scan totals" className="scan-summary">
      <div className="scan-progress" role="status">
        <strong>
          {data.state === 'Failed' && data.finished ? 'History could not be saved' : data.state}
        </strong>
        {data.partial && <strong>Partial scan</strong>}
        <span>
          {data.observed ?? data.files} entries checked · {data.excluded} excluded · {data.errors}{' '}
          errors
        </span>
      </div>
      <div className="scan-metrics">
        <div>
          Logical size<strong>{formatBytes(root.bytes)}</strong>
        </div>
        <div>
          Allocated size<strong>{unknown(root.allocated)}</strong>
        </div>
        <div>
          Estimated reclaimable<strong>{unknown(data.estimatedReclaimable)}</strong>
        </div>
        <div>
          Files<strong>{data.files}</strong>
        </div>
        <div>
          Folders<strong>{root.directories ?? '—'}</strong>
        </div>
      </div>
      <details>
        <summary>
          Accounting and coverage · {data.hardLinks ?? 0} hard-link aliases ·{' '}
          {data.sharedClones ?? 0} shared clones
        </summary>
        <p>
          Logical size counts each identified file once. The first observed path receives the bytes.
          Allocated size uses reported blocks and counts confirmed full clones once. Partial
          sharing, compression and snapshots can change actual disk use.
        </p>
        <p>
          Reclaimable space is an estimate based on reported private bytes for single-link files. It
          stays unknown when coverage is insufficient. {data.unknownIdentity ?? 0} files lacked
          reliable link information.
        </p>
        <p>
          Charts use logical size. Totals exclude folder metadata, links to other locations,
          placeholders, other filesystems and your exclusions.{' '}
          {data.catalogPartial &&
            'The file list retains the largest observations. Inactivity filters cover this subset.'}
        </p>
        {Object.entries(data.exclusionReasons ?? {}).map(([reason, count]) => (
          <div key={reason}>
            {reason} · {count}
          </div>
        ))}
      </details>
      {Number(data.errors) > 0 && (
        <details open className="scan-errors">
          <summary>
            {data.permissionErrors ?? 0} permission errors · Showing up to 32 scan errors
          </summary>
          <ul>
            {data.issues?.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

export function Distribution({ data }: { data: UsageView }) {
  const groups = [
    { title: 'File categories', label: 'File category distribution', items: data.categories },
    { title: 'File age by last modification', label: 'File age distribution', items: data.ages },
  ];
  return (
    <>
      {groups.map(({ title, label, items }) => (
        <section key={label} className="storage-categories" aria-label={label}>
          <h2>{title} · Entire scan</h2>
          {items?.map((item) => (
            <div key={item.name}>
              <span>{item.name}</span>
              <progress
                max={Math.max(1, Number(data.nodes[0]?.bytes ?? 0))}
                value={Number(item.bytes)}
                aria-label={item.name + ' logical bytes'}
              />
              <strong>{formatBytes(item.bytes)}</strong>
              <small>{formatCount(item.files, 'file')}</small>
            </div>
          ))}
          {!items?.length && <p>No observations yet.</p>}
        </section>
      ))}
    </>
  );
}
