import { memo, useState } from 'react';
import type { Info, Photo } from './images';
import { formatBytes } from '../features/file-format';

function Plot({ bins, colors, label }: { bins: number[][]; colors: string[]; label: string }) {
  const max = Math.max(1, ...bins.flat());
  return (
    <svg
      className="iv-plot"
      viewBox="0 0 256 94"
      preserveAspectRatio="none"
      role="img"
      aria-label={label}
    >
      {[64, 128, 192].map((x) => (
        <path key={x} d={'M' + x + ' 0v94'} stroke="#ffffff22" />
      ))}
      {bins.map((channel, i) => (
        <path
          key={i}
          fill={colors[i]}
          fillOpacity=".42"
          stroke={colors[i]}
          strokeWidth=".8"
          d={
            'M0 94 ' +
            channel.map((v, x) => 'L' + x + ' ' + (94 - (92 * v) / max).toFixed(2)).join(' ') +
            ' L255 94Z'
          }
        />
      ))}
    </svg>
  );
}
export const Information = memo(function Information({
  fullRaw,
  info,
  photo,
}: {
  fullRaw: boolean;
  info: Info | undefined;
  photo: Photo;
}) {
  const [luma, setLuma] = useState(false);
  return (
    <aside className="iv-info" aria-label="Image information">
      <strong>{photo.entry.name}</strong>
      <p>
        {formatBytes(photo.entry.bytes)}
        {fullRaw ? ' · Full RAW' : info?.raw && ' · Embedded RAW preview'}
      </p>
      {info && (
        <>
          <dl>
            <dt>Dimensions</dt>
            <dd>
              {info.width} × {info.height} px
            </dd>
            <dt>Color profile</dt>
            <dd>{info.profile}</dd>
          </dl>
          <div className="iv-segment" role="group" aria-label="Histogram mode">
            <button aria-pressed={!luma} onClick={() => setLuma(false)}>
              RGB
            </button>
            <button aria-pressed={luma} onClick={() => setLuma(true)}>
              Luminance
            </button>
          </div>
          {luma ? (
            <Plot label="Luminance histogram" colors={['#eceff3']} bins={info.histogram.slice(3)} />
          ) : (
            <Plot
              label="RGB histogram"
              colors={['#ff6059', '#64db87', '#5aabff']}
              bins={info.histogram.slice(0, 3)}
            />
          )}
          <small>Preview pixels · 256 levels</small>
          {['EXIF', 'IPTC', 'XMP'].map((group) => {
            const rows = info.fields.filter(([g]) => g === group);
            return (
              <details key={group} open={group === 'EXIF'}>
                <summary>
                  {group} · {rows.length}
                </summary>
                {rows.length ? (
                  rows.map(([, name, value], i) => (
                    <dl key={i}>
                      <dt>{name}</dt>
                      <dd>{value}</dd>
                    </dl>
                  ))
                ) : (
                  <p>No fields reported</p>
                )}
              </details>
            );
          })}
        </>
      )}
      <details>
        <summary>File properties</summary>
        <dl>
          <dt>Kind</dt>
          <dd>{photo.entry.kind}</dd>
          <dt>Modified</dt>
          <dd>
            {photo.entry.modified == null
              ? 'Unknown'
              : new Date(photo.entry.modified * 1000).toLocaleString()}
          </dd>
          <dt>Read only</dt>
          <dd>{photo.entry.readOnly == null ? 'Unknown' : photo.entry.readOnly ? 'Yes' : 'No'}</dd>
        </dl>
      </details>
    </aside>
  );
});
