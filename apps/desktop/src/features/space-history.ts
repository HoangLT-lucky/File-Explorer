import type { ShellVolumes } from '@explorer/contracts';
import { byteCount, isTechnicalMount, pathKey, volumeCapacity, volumeKey } from './volume-model';

export const spaceLifetime = 60_000;
type LowSpace = { total: string; times: number[] };
export type SpaceHistory = Map<string, LowSpace>;

// Only a completed volume read can advance this history. The host sampler
// may use the same cached volume information for many cycles.
export function recordSpace(
  previous: SpaceHistory,
  snapshot: ShellVolumes,
  at: number,
): SpaceHistory {
  const next: SpaceHistory = new Map();
  if (!Number.isFinite(at) || !snapshot.complete || snapshot.unavailableCount) return next;
  const volumes = snapshot.volumes ?? [];
  const seen = new Set<string>();
  const duplicate = new Set<string>();
  for (const { mount } of volumes) {
    const path = pathKey(mount);
    if (seen.has(path)) duplicate.add(path);
    seen.add(path);
  }
  for (const volume of volumes) {
    if (!volume.mountIdentity || duplicate.has(pathKey(volume.mount)) || isTechnicalMount(volume))
      continue;
    const available = byteCount(volumeCapacity(volume)?.available);
    const total = byteCount(volume.total);
    if (!total || available == null || available * 20n > total) continue;
    const key = volumeKey(volume);
    const prior = previous.get(key);
    const times = prior && prior.total === volume.total ? prior.times : [];
    const last = times.at(-1);
    const gap = last == null ? Infinity : at - last;
    next.set(key, {
      total: total.toString(),
      times: gap < 0 || gap > spaceLifetime ? [at] : gap < 3000 ? times : [...times.slice(-2), at],
    });
  }
  return next;
}
