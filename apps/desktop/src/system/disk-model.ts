import type { ShellVolumes } from '@explorer/contracts';
import {
  uniqueVolumes,
  volumeCapacity,
  volumeKey,
  type MountedVolume,
} from '../features/volume-model';
import type { HostSample } from './overview-model';

export type DiskInventory = {
  spaceHistory?: import('../features/space-history').SpaceHistory;
  volumes: ShellVolumes | undefined;
  phase: 'idle' | 'loading' | 'ready' | 'unavailable';
  refresh: () => void;
};

export const processKey = '@processes';

export function diskVolumes(inventory?: ShellVolumes) {
  return uniqueVolumes(inventory?.volumes)
    .filter((volume) => !!volume.mountIdentity)
    .map((volume) => ({ ...volume, available: volumeCapacity(volume)?.available ?? null }));
}

export function diskSource(
  key: string,
  devices: HostSample['diskDevices'],
  volumes: MountedVolume[],
) {
  if (key === processKey) return { kind: 'processes' } as const;
  const device = devices?.find((item) => item.id === key);
  if (device) return { kind: 'device', device } as const;
  const volume = volumes.find((item) => volumeKey(item) === key);
  if (!volume) return { kind: 'missing' } as const;
  // Mount identity is independent of whole-media identity. Shared APFS space is
  // reported once for the selected mount, never inferred from its siblings.
  return {
    kind: 'volume',
    volume,
    apfs: volume.filesystem?.toLowerCase() === 'apfs',
    capacity: volumeCapacity(volume),
  } as const;
}
