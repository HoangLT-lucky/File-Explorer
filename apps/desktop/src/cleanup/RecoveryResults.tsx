import type { CleanupPage } from '@explorer/contracts';
import { Icon } from '@explorer/ui';
import { formatBytes, formatCount } from '../features/file-format';
import './recovery.css';
type Item = CleanupPage['items'][number];
type Open = (item: Item, button: HTMLButtonElement) => void;

export function RecoveryResults({
  page,
  offset,
  indices,
  verified,
  changeRisk,
  toggle,
  inspect,
  preview,
}: {
  page: CleanupPage;
  offset: number;
  indices: number[];
  verified: boolean;
  changeRisk: (value: boolean) => void;
  toggle: (index: number) => void;
  inspect: Open;
  preview: Open;
}) {
  const rows = page.items.filter((i) => i.selectable && i.recovery && (i.caution || i.keeper));
  return (
    <section className="recovery-results" aria-label="Ranked recovery options">
      <div className="recovery-summary">
        <div>
          <small>Eligible for review</small>
          <strong>{formatCount(page.count, 'file')}</strong>
        </div>
        <div>
          <small>Estimated savings · lower-risk copies</small>
          <strong>{page.estimate == null ? 'Unknown' : formatBytes(page.estimate)}</strong>
        </div>
        <div>
          <small>Scanned</small>
          <strong>{formatCount(page.files, 'file')}</strong>
        </div>
      </div>
      <p>
        Estimates exclude caution items. Shared blocks and snapshots can reduce savings. Space may
        stay in use until Trash is emptied.
      </p>
      {page.skipped > 0 && (
        <p className="attention" role="note">
          {formatCount(page.skipped, 'check')} skipped or failed. Coverage is incomplete.
        </p>
      )}
      <div className="recovery-controls">
        <h2>Review order</h2>
        <label>
          <input
            type="checkbox"
            checked={verified}
            onChange={(e) => changeRisk(e.target.checked)}
          />
          Verified copies only
        </label>
      </div>
      <details>
        <summary>How files are ranked</summary>
        <p>
          Lower-risk copies come first. Within each risk group, larger allocations come first in
          bands that double in size. Unknown allocations come last in their group.
        </p>
        <p>
          Within a band, retained copies take priority over installers and files that need a backup.
          Older changes and shorter verification reads come first. Modification age is a clue to
          workflow impact. Verification size estimates how much data each check reads. Actual time
          depends on your drive.
        </p>
      </details>
      {rows.length === 0 && (
        <p role="status">
          {verified ? 'No eligible verified copies.' : 'No eligible files found for recovery.'}
        </p>
      )}
      {rows.length > 0 && (
        <div className="recovery-list">
          {rows.map((item, position) => {
            const evidence = item.recovery!;
            const selected = indices.includes(item.index);
            return (
              <article key={item.index} data-selected={selected}>
                <span className="recovery-rank">{offset + position + 1}</span>
                <input
                  type="checkbox"
                  checked={selected}
                  aria-label={'Select ' + item.path}
                  aria-description={item.reason}
                  disabled={!selected && indices.length >= 32}
                  onChange={() => toggle(item.index)}
                />
                <div className="recovery-file">
                  <button
                    type="button"
                    aria-label={'Inspect ' + item.path}
                    aria-haspopup="dialog"
                    onClick={(e) => inspect(item, e.currentTarget)}
                  >
                    <bdi>{item.path}</bdi>
                  </button>
                  {item.keeper && (
                    <small>
                      Keep <bdi>{item.keeper}</bdi>
                    </small>
                  )}
                  <p className={item.caution ? 'attention' : 'reviewable'}>
                    {item.caution ? 'Caution' : 'Verified copy'} · {item.reason}
                  </p>
                </div>
                <div className="recovery-cost">
                  {evidence.rebuild}
                  <small>{evidence.impact}</small>
                  <small>{formatBytes(evidence.verificationBytes)} per check</small>
                </div>
                <div className="recovery-bytes">
                  <strong>
                    {item.allocated == null ? 'Unknown' : formatBytes(item.allocated)}
                  </strong>
                  <small>Allocated</small>
                </div>
                <button
                  type="button"
                  aria-label={'Preview ' + item.path}
                  aria-haspopup="dialog"
                  title="Preview file"
                  onClick={(e) => preview(item, e.currentTarget)}
                >
                  <Icon name="quickPreview" />
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
