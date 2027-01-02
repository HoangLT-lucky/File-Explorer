import { formatBytes } from '../features/file-format';
import { spaceLifetime } from '../features/space-history';
import { volumeKey } from '../features/volume-model';
import type { DiskView } from './useDiskMonitor';
import type { HostHistory } from './monitor-model';

export type Recommendation = {
  title: string;
  evidence: string;
  link: string;
  expires: number;
} & ({ metric: 'cpu' | 'memory' | 'swap' | 'thermal' } | { metric: 'disk'; volume: string });

function recent<T extends { at: number }>(rows: T[], interval: number) {
  const readings = rows.slice(-3);
  if (readings.length !== 3 || !Number.isFinite(interval) || interval <= 0) return;
  for (const [index, row] of readings.entries()) {
    if (!Number.isFinite(row.at)) return;
    if (index === 0) continue;
    const elapsed = row.at - readings[index - 1]!.at;
    if (elapsed < interval * 0.9 || elapsed > interval * 2) return;
  }
  return readings;
}

export function hostRecommendations(history: HostHistory, interval: number) {
  const result: Recommendation[] = [];
  const cpu = recent(history.cpu, interval);
  const memory = recent(history.memory, interval);
  const energy = recent(history.energy, interval);
  if (cpu?.every((p) => p.value != null && p.value >= 85 && p.value <= 100)) {
    result.push({
      metric: 'cpu',
      title: 'Review sustained CPU usage',
      evidence: 'Host CPU reached at least 85% in each of the last 3 samples.',
      link: 'View CPU usage',
      expires: cpu[2]!.at + interval * 2,
    });
  }
  if (memory?.every((p) => !p.gap && (p.pressure === 'warning' || p.pressure === 'critical'))) {
    result.push({
      metric: 'memory',
      title: 'Check memory pressure before starting more work',
      evidence: 'Memory pressure was warning or critical in all 3 samples.',
      link: 'View pressure',
      expires: memory[2]!.at + interval * 2,
    });
  }
  if (
    memory?.every(
      (p) =>
        !p.gap &&
        p.capacity != null &&
        p.capacity > 0 &&
        p.capacity === memory[0]!.capacity &&
        p.swap != null &&
        p.swap <= p.capacity &&
        p.swap / p.capacity >= 0.8,
    )
  ) {
    const latest = memory[2]!;
    result.push({
      metric: 'swap',
      title: 'Compare swap usage with memory pressure',
      evidence:
        'Swap was at least 80% full for 3 samples. Latest reading · ' +
        formatBytes(String(latest.swap)) +
        ' of ' +
        formatBytes(String(latest.capacity)) +
        '.',
      link: 'View swap history',
      expires: latest.at + interval * 2,
    });
  }
  if (energy?.every((p) => !p.gap && (p.thermal === 'serious' || p.thermal === 'critical'))) {
    result.push({
      metric: 'thermal',
      title: 'Check thermal pressure before intensive work',
      evidence: 'Thermal pressure was serious or critical in all 3 samples.',
      link: 'View thermal levels',
      expires: energy[2]!.at + interval * 2,
    });
  }
  return result;
}

// Show one mount at a time. Adding free space across APFS siblings is misleading.
export function spaceRecommendation(
  disk: Pick<DiskView, 'inventory' | 'entries'>,
): Recommendation | undefined {
  const history = disk.inventory?.spaceHistory;
  if (disk.inventory?.phase !== 'ready' || !history?.size) return;
  let result: Recommendation | undefined;
  let lowest = Infinity;
  for (const volume of disk.entries) {
    const key = volumeKey(volume);
    const reading = history.get(key);
    if (reading?.times.length !== 3 || reading.total !== volume.total || volume.available == null)
      continue;
    const ratio = Number(volume.available) / Number(reading.total);
    if (!(ratio >= 0 && ratio <= 0.05 && ratio < lowest)) continue;
    lowest = ratio;
    result = {
      metric: 'disk',
      volume: key,
      title: 'Check available space on ' + (volume.label || 'the selected volume'),
      evidence:
        'At most 5% available in 3 volume refreshes. Last reported · ' +
        formatBytes(volume.available) +
        ' available.',
      link: 'View capacity',
      expires: reading.times[2]! + spaceLifetime,
    };
  }
  return result;
}
