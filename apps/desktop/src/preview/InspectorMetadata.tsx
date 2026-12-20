import { useEffect, useState } from 'react';
import { Button } from '@explorer/ui';
import { loadPreview } from '../gateway';
import { capture } from '../features/image-metadata';
import type { PreviewTarget } from '../workspaces/NativeDirectory';
import type { Info } from '../viewer/images';

export function InspectorMetadata({ target }: { target: PreviewTarget }) {
  const { snapshot, index } = target;
  const [info, setInfo] = useState<Info>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    // Rapid keyboard/selection changes must not start a metadata decoder for every item.
    const timer = setTimeout(() => {
      void loadPreview(snapshot, index, 1, abort.signal, { metadataOnly: true, prefetch: false })
        .then((view) => {
          if (abort.signal.aborted) return;
          if (view.image) setInfo(view.image);
          else setFailed(true);
        })
        .catch(() => {
          if (!abort.signal.aborted) setFailed(true);
        });
    }, 100);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [snapshot, index, attempt]);
  const data = info && capture(info);
  const captureRows =
    data &&
    [
      ['Camera', data.camera],
      ['Lens', data.lens],
      ['Focal length', data.focal],
      ['Aperture', data.aperture],
      ['Shutter speed', data.shutter],
      ['ISO', data.iso],
      ['Date taken', data.taken],
    ].filter(([, value]) => !!value);
  return (
    <section className="inspector-section" aria-label="Image metadata">
      <h4>Image information</h4>
      {info && data ? (
        <>
          <dl>
            <dt>{info.raw ? 'Reported dimensions' : 'Dimensions'}</dt>
            <dd>{data.dimensions} px</dd>
            <dt>Orientation</dt>
            <dd>{data.orientation}</dd>
            <dt>Color profile</dt>
            <dd>{info.profile || 'Unknown'}</dd>
          </dl>
          {info.raw && (
            <p className="inspector-note">
              RAW thumbnail uses an embedded preview, when available.
            </p>
          )}
          {captureRows?.length ? (
            <>
              <h4>Capture</h4>
              <dl>
                {captureRows.map(([label, value]) => (
                  <div className="inspector-fact" key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </>
          ) : (
            <p className="inspector-note">No camera or exposure details reported.</p>
          )}
          {['EXIF', 'IPTC', 'XMP'].map((group) => {
            const rows = info.fields.filter(([name]) => name === group);
            return (
              rows.length > 0 && (
                <details key={group} className="inspector-metadata-group">
                  <summary>
                    {group} <span>{rows.length}</span>
                  </summary>
                  <dl>
                    {rows.map(([, label, value], n) => (
                      <div className="inspector-fact" key={n}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              )
            );
          })}
        </>
      ) : failed ? (
        <div className="inspector-inline-status" role="status">
          <span>Image metadata unavailable.</span>
          <Button
            onClick={() => {
              setFailed(false);
              retry((n) => n + 1);
            }}
          >
            Retry metadata
          </Button>
        </div>
      ) : (
        <p role="status" className="inspector-note">
          Reading image metadata…
        </p>
      )}
    </section>
  );
}
