import { Icon } from '@explorer/ui';
import { formatBytes } from '../features/file-format';
import { photoProfile, type Process } from './process-model';
import './creative-activity.css';

const profiles = {
  lightroom: ['Lightroom', 'catalog update or export'],
  photoshop: ['Photoshop', 'scratch file or document save'],
  luminar: ['Luminar', 'RAW processing or export'],
  captureOne: ['Capture One', 'catalog or session update'],
  premiere: ['Premiere Pro', 'render or video export'],
  resolve: ['DaVinci Resolve', 'render or cache update'],
} satisfies Record<NonNullable<Process['creativeProfile']>, [string, string]>;

export function CreativeActivity({ processes }: { processes: Process[] }) {
  const matched = processes.filter(photoProfile);
  const profile = matched[0]?.creativeProfile;
  if (
    !profile ||
    matched.some((p) => p.creativeProfile !== profile || p.appKey !== matched[0]?.appKey)
  )
    return null;
  const [product, hint] = profiles[profile];
  let written = 0n;
  let known = 0;
  let reading = false;
  for (const p of matched) {
    if (p.writeBytesPerSecond && /^\d{1,20}$/.test(p.writeBytesPerSecond)) {
      written += BigInt(p.writeBytesPerSecond);
      known++;
    }
    if (
      p.readBytesPerSecond &&
      /^\d{1,20}$/.test(p.readBytesPerSecond) &&
      BigInt(p.readBytesPerSecond) > 0n
    )
      reading = true;
  }
  const writing = written > 0n;
  const inferred = writing ? hint : profile === 'luminar' && reading ? 'RAW processing' : null;
  const partial = known !== processes.length;
  return (
    <section
      className="creative-activity"
      aria-label="Photo and video activity"
      data-writing={writing}
    >
      <strong>
        <Icon name="camera" />
        {product} · Monitor only
      </strong>
      <span>
        {writing
          ? 'Observed writes · ' + formatBytes(String(written)) + '/s'
          : !known
            ? 'Write rate unavailable'
            : 'No writes measured in sample'}
        {partial && known > 0 && ' · Partial sample'}
      </span>
      {inferred && <span>Inferred · Possible {inferred}</span>}
      <small>
        {writing
          ? 'Wait for writes to finish. Check the app before closing it.'
          : 'Pending writes and unsaved work are unknown.'}{' '}
        The exact task cannot be verified.
      </small>
    </section>
  );
}
