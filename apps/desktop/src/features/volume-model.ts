import type { ShellVolumes, BrowsePage } from '@explorer/contracts';

export type MountedVolume = NonNullable<ShellVolumes['volumes']>[number];
export type ManagedRoot = NonNullable<ShellVolumes['managed']>[number];
export const pathKey = (path: BrowsePage['path']) => JSON.stringify(path);
// Native code units and observed root identity, not labels or list positions.
// The identity is advisory and mount-session scoped, never a physical disk UUID.
export const volumeKey = (volume: MountedVolume) =>
  JSON.stringify(['volume', volume.mountIdentity ?? null, volume.mount]);
export const managedKey = (root: ManagedRoot) => JSON.stringify(['managed', root.path]);
export function uniqueVolumes(volumes: MountedVolume[] = []) {
  return [...new Map(volumes.map((volume) => [volumeKey(volume), volume])).values()];
}
export function volumeAvailability(
  mount: BrowsePage['path'],
  identity: string,
  volumes: MountedVolume[] | undefined,
  phase: string,
  partial: boolean,
): 'mounted' | 'missing' | 'unverified' {
  if (phase !== 'ready' || !volumes) return 'unverified';
  const matches = (volumes ?? []).filter((v) => pathKey(v.mount) === pathKey(mount));
  if (matches.some((v) => v.mountIdentity === identity)) return 'mounted';
  if (matches.some((v) => v.mountIdentity) || (!matches.length && !partial)) return 'missing';
  return 'unverified';
}
export function volumeUsage(volume: MountedVolume) {
  if (volume.capacityError || !volume.total || volume.used == null) return null;
  const total = Number(volume.total);
  const used = Number(volume.used);
  if (!Number.isFinite(total) || !Number.isFinite(used) || total <= 0 || used < 0 || used > total)
    return null;
  return (used / total) * 100;
}
