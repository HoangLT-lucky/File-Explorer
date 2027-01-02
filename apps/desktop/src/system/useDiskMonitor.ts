import { useMemo } from 'react';
import type { ChartPoint } from '@explorer/ui';
import { diskSource, diskVolumes, processKey, type DiskInventory } from './disk-model';
import { observedRate, type HostHistory } from './monitor-model';
import type { HostSample } from './overview-model';
import type { ProcessInventory } from './ProcessTable';

export type RateHistory = { read: ChartPoint[]; write: ChartPoint[] };
type DiskInputs = {
  sample: HostSample | undefined;
  history: HostHistory;
  selected: string | undefined;
  select: (key: string) => void;
  inventory?: DiskInventory | undefined;
  processes?: ProcessInventory | undefined;
  processHistory?: RateHistory;
};

export function useDiskMonitor({
  sample,
  history,
  selected,
  select,
  inventory,
  processes,
  processHistory,
}: DiskInputs) {
  const devices = sample?.diskDevices ?? [];
  const phase = inventory?.phase;
  const volumes = inventory?.volumes;
  const entries = useMemo(
    () => diskVolumes(phase === 'ready' ? volumes : undefined),
    [phase, volumes],
  );
  const key = selected ?? devices[0]?.id ?? processKey;
  const source = diskSource(key, devices, entries);
  const points = source.kind === 'device' ? history.devices[source.device.id] : processHistory;
  const rates = useMemo(() => {
    if (!processes?.supported || key !== processKey) return null;
    return {
      read: observedRate(processes, 'readBytesPerSecond'),
      write: observedRate(processes, 'writeBytesPerSecond'),
    };
  }, [key, processes]);
  return {
    key,
    select,
    devices,
    entries,
    source,
    points,
    inventory,
    rates,
    hasProcesses: processes?.supported,
  };
}
export type DiskView = ReturnType<typeof useDiskMonitor>;
