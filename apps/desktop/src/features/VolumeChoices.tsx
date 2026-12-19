import type { ShellVolumes } from '@explorer/contracts';
import { formatBytes, displayPath } from './file-format';
import { managedKey, uniqueVolumes, volumeKey } from './volume-model';

// Shared option structure for navigation and explicitly selected disk-analysis scopes.
export function VolumeChoices({
  volumes,
  managed,
  analysis = false,
}: {
  volumes?: ShellVolumes['volumes'];
  managed?: ShellVolumes['managed'];
  analysis?: boolean;
}) {
  const entries = uniqueVolumes(volumes);
  return (
    <>
      {['Internal', 'External', 'Removable', 'Network', 'Unknown'].map((kind) => {
        const group = entries.filter((v) =>
          kind === 'Unknown'
            ? !['Internal', 'External', 'Removable', 'Network'].includes(v.kind)
            : v.kind === kind,
        );
        if (!group.length) return null;
        return (
          <optgroup key={kind} label={kind === 'Unknown' ? 'Other mounts' : kind}>
            {group.map((v) => (
              <option
                key={volumeKey(v)}
                value={volumeKey(v)}
                disabled={analysis && !v.mountIdentity}
              >
                {v.label} · {displayPath(v.mount)}
                {v.available != null && !v.capacityError
                  ? ' · ' + formatBytes(v.available) + ' available'
                  : ''}
                {analysis && !v.mountIdentity ? ' · Identity unavailable' : ''}
              </option>
            ))}
          </optgroup>
        );
      })}
      {!!managed?.length && (
        <optgroup label="Cloud storage">
          {managed.map((v) => (
            <option key={managedKey(v)} value={managedKey(v)}>
              {v.label}
            </option>
          ))}
        </optgroup>
      )}
    </>
  );
}
