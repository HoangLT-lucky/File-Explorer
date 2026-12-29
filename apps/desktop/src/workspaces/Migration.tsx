import { useEffect, useState } from 'react';
import { Button, Icon } from '@explorer/ui';
import { browseDirectory, fileOperation, releaseDirectory, type FileResponse } from '../gateway';
import { displayPath, formatBytes, formatCount } from '../features/file-format';
import type { Location } from '../features/explorer-model';
import './migration.css';

type Review = { from: string; to: string; bytes: string; available: string; token: string };
type Stage = 'review' | 'copy' | 'trash';
export function Migration({ location }: { location: Location }) {
  const [review, setReview] = useState<Review>();
  const [result, setResult] = useState<FileResponse>();
  const [busy, setBusy] = useState<Stage>();
  const [progress, setProgress] = useState<FileResponse>();
  const [error, setError] = useState('');
  const [approved, approve] = useState(false);
  const [kept, keep] = useState(false);
  const [stopping, stop] = useState(false);
  useEffect(() => {
    if (busy !== 'copy') return;
    let live = true;
    const timer = setInterval(() => {
      void fileOperation('status')
        .then((p) => {
          if (live) setProgress(p);
        })
        .catch(() => {});
    }, 500);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [busy]);
  async function run(stage: Stage) {
    if (busy) return;
    setBusy(stage);
    setError('');
    setProgress(undefined);
    stop(false);
    try {
      if (stage === 'review') {
        setReview(undefined);
        setResult(undefined);
        approve(false);
        keep(false);
        const page = await browseDirectory({
          location: location.label,
          path: location.path,
          offset: 0,
          query: '',
          sort: 'name',
          descending: false,
        });
        try {
          const plan = await fileOperation('migration', { snapshot: page.snapshot });
          const item = plan.items?.[0];
          if (
            !plan.plan ||
            plan.items?.length !== 1 ||
            !item?.from ||
            !item.to ||
            item.conflict ||
            plan.operation !== 'Copy' ||
            !plan.transferBytes ||
            !plan.available
          )
            throw new Error('No valid copy plan.');
          setReview({
            from: item.from,
            to: item.to,
            bytes: plan.transferBytes,
            available: plan.available,
            token: plan.plan,
          });
        } finally {
          void releaseDirectory(page.snapshot).catch(() => {});
        }
      } else if (stage === 'copy' && review && !result) {
        const response = await fileOperation('execute', { plan: review.token });
        if (response.verifiedFiles === undefined) throw new Error('Verification unavailable.');
        setResult(response);
      } else if (stage === 'trash' && approved && result?.removal) {
        const response = await fileOperation('migrationTrash', {
          plan: result.removal,
          confirmation: 'TRASH',
        });
        if (!response.trashed) throw new Error('Trash outcome unknown.');
        setResult(response);
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Operation unavailable.';
      if (stage === 'copy') setReview(undefined);
      if (stage === 'trash') {
        approve(false);
        setResult({ verifiedFiles: result!.verifiedFiles! });
      }
      setError(
        message +
          ' ' +
          (stage === 'trash'
            ? 'Check the original location, Trash and the operation journal before retrying.'
            : stage === 'copy'
              ? 'The copy step never removes the original. Check the destination and journal for staged or unverified files.'
              : 'Use Copy on one local item and open a different writable folder with enough free space.'),
      );
    } finally {
      setBusy(undefined);
    }
  }
  const done = result?.trashed || kept || result?.verifiedFiles !== undefined;
  return (
    <section className="migration" aria-label="Verified migration">
      <p>
        Make an uncompressed archive or migrate one file or folder. The original stays in place
        during copying and verification.
      </p>
      <div className="migration-panel">
        <h2>
          <Icon name="swap" /> {review ? 'Transfer details' : 'Choose the source and destination'}
        </h2>
        {!review && (
          <ol>
            <li>
              In Explorer, select one local item and choose Copy. Cut selections are excluded.
            </li>
            <li>Open the destination folder in this window, then return to Storage → Migration.</li>
          </ol>
        )}
        <dl>
          {review && (
            <>
              <dt>Original</dt>
              <dd>{review.from}</dd>
            </>
          )}
          <dt>{review ? 'New copy' : 'Current folder'}</dt>
          <dd>{review?.to ?? (location.path ? displayPath(location.path) : location.label)}</dd>
          {review && (
            <>
              <dt>Logical size</dt>
              <dd>
                {formatBytes(review.bytes)} · {formatBytes(review.available)} available at review
              </dd>
            </>
          )}
        </dl>
        {!done && (
          <p>
            Existing names, links and synced locations are blocked. Supported metadata is copied.
            File contents are checked byte for byte and verified with BLAKE3.
          </p>
        )}
        {busy && (
          <p role="status">
            {busy === 'review'
              ? 'Checking selection and destination…'
              : busy === 'trash'
                ? 'Awaiting confirmation and rechecking both locations…'
                : stopping
                  ? 'Stopping…'
                  : 'Copying and verifying…'}{' '}
            {busy === 'copy' &&
              !!progress?.total &&
              formatBytes(String(progress.bytes)) +
                ' of ' +
                formatBytes(String(progress.total)) +
                ' copied'}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        {result?.trashed ? (
          <p role="status">
            Original moved to Trash. The verified copy remains at the destination.
          </p>
        ) : (
          result?.verifiedFiles !== undefined && (
            <div className="migration-result">
              <h2>
                <Icon name="checklist" />
                Copy verified · {formatCount(result.verifiedFiles, 'file')}
              </h2>
              {!error && (
                <p role="status">
                  {kept
                    ? 'Original kept.'
                    : result.removal
                      ? 'Keep both copies for an archive. To finish a migration, review the original below within ten minutes.'
                      : 'Source removal is unavailable. The original was kept.'}
                </p>
              )}
              {!kept && result.removal && (
                <label>
                  <input
                    type="checkbox"
                    checked={approved}
                    disabled={!!busy}
                    onChange={(e) => approve(e.target.checked)}
                  />
                  I reviewed the copy and want to move the original to Trash. Recovery depends on
                  the drive.
                </label>
              )}
            </div>
          )
        )}
        <div className="migration-actions">
          {!busy && (!review || done) && (!result?.removal || kept) && (
            <Button onClick={() => void run('review')}>
              {review ? 'Review another copy' : 'Review destination'}
            </Button>
          )}
          {review && !done && !busy && (
            <>
              <Button onClick={() => setReview(undefined)}>Back</Button>
              <Button variant="primary" onClick={() => void run('copy')}>
                Copy and verify
              </Button>
            </>
          )}
          {busy === 'copy' && (
            <Button
              disabled={stopping}
              onClick={() => {
                stop(true);
                void fileOperation('cancel').catch(() => {
                  stop(false);
                  setError('Cancellation unavailable. Check the journal.');
                });
              }}
            >
              Cancel copy
            </Button>
          )}
          {result?.removal && !kept && !busy && (
            <>
              <Button
                onClick={() => {
                  keep(true);
                  void fileOperation('migrationKeep', { plan: result.removal! }).catch(() =>
                    setError(
                      'Original kept. The review could not be cleared and will expire automatically.',
                    ),
                  );
                }}
              >
                Keep original
              </Button>
              <Button variant="danger" disabled={!approved} onClick={() => void run('trash')}>
                Move original to Trash
              </Button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
