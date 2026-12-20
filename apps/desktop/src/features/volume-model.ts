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
/** Native byte counts are unsigned integers. Keep subtraction exact even
 * beyond JS's safe integer limit; convert only the final chart ratio. */
export function byteCount(value: string | null | undefined): bigint | null {
  return value && /^(0|[1-9][0-9]{0,19})$/.test(value) ? BigInt(value) : null;
}
export function volumeCapacity(volume: MountedVolume) {
  const total = byteCount(volume.total);
  const used = byteCount(volume.used);
  if (volume.capacityError || total == null || used == null || total <= 0n || used > total)
    return null;
  const available = byteCount(volume.available);
  return {
    percentage: (Number(used) / Number(total)) * 100,
    remaining: (total - used).toString(),
    available: available != null && available <= total ? available.toString() : null,
  };
}
export function volumeUsage(volume: MountedVolume) {
  return volumeCapacity(volume)?.percentage ?? null;
}

/** Presentation grouping only, not a security or filesystem classification.
 * Do not hide arbitrary volumes based on a user-controlled label. */
export function isTechnicalMount(volume: MountedVolume) {
  const path = volume.mount;
  if (!('Unix' in path)) return false;
  const prefix = Array.from('/System/Volumes/', (c) => c.charCodeAt(0));
  return prefix.every((byte, i) => path.Unix[i] === byte);
}
