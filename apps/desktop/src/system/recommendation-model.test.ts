import { expect, it } from 'vitest';
import { recordSpace } from '../features/space-history';
import { volumeKey, type MountedVolume } from '../features/volume-model';
import { diskVolumes } from './disk-model';
import { appendHostSample, emptyHostHistory } from './monitor-model';
import type { HostSample } from './overview-model';
import { hostRecommendations, spaceRecommendation } from './recommendation-model';

const high: HostSample = {
  cpuPercent: 85,
  swapTotal: '1000',
  swapUsed: '800',
  memoryPressure: 'warning',
  thermalState: 'serious',
};
function metrics(samples: (HostSample | undefined)[], times = [0, 3000, 6000]) {
  const history = samples.reduce<typeof emptyHostHistory>(
    (old, s, i) => appendHostSample(old, times[i]!, s),
    emptyHostHistory,
  );
  return hostRecommendations(history, 3000).map((item) => item.metric);
}
it('uses three contiguous, correctly spaced readings and drops interrupted trends', () => {
  expect(metrics([high, high])).toEqual([]);
  expect(metrics([high, high, high])).toEqual(['cpu', 'memory', 'swap', 'thermal']);
  for (const invalid of [
    undefined,
    {},
    {
      cpuPercent: 101,
      thermalState: 'serious' as const,
      thermalSupported: false,
      swapTotal: '0',
      swapUsed: '1',
    },
  ])
    expect(metrics([high, invalid, high])).toEqual([]);
  for (const time of [0, 2999, 3000, 3050, 9001, NaN])
    expect(metrics([high, high, high], [0, 3000, time])).toEqual([]);
  expect(
    metrics([
      high,
      high,
      {
        cpuPercent: 84.9,
        swapTotal: '1000',
        swapUsed: '799',
        memoryPressure: 'normal',
        thermalState: 'fair',
      },
    ]),
  ).toEqual([]);
});
it('treats pressure, swap capacity changes and unavailable counters independently', () => {
  expect(metrics([high, { ...high, swapTotal: '900' }, high])).toEqual([
    'cpu',
    'memory',
    'thermal',
  ]);
  expect(metrics([high, high, { swapUsed: '800', swapTotal: '1000' }])).toEqual(['swap']);
  expect(
    metrics([high, high, { memoryPressure: 'critical', swapTotal: '100', swapUsed: '101' }]),
  ).toEqual(['memory']);
  expect(metrics([high, high, { thermalState: 'critical' }])).toEqual(['thermal']);
});

const drive: MountedVolume = {
  label: 'Media',
  mountIdentity: 'a',
  mount: { Unix: [47, 97] },
  kind: 'External',
  capacityError: false,
  total: '1000',
  used: '950',
  available: '50',
};
const snapshot = (...volumes: MountedVolume[]) => ({
  labels: [],
  complete: true,
  unavailableCount: 0,
  volumes,
});
it('requires three independent readings on the same mount, with a bounded lifetime', () => {
  const drives = snapshot(drive);
  const key = volumeKey(drive);
  const one = recordSpace(new Map(), drives, 0);
  const two = recordSpace(one, drives, 3000);
  const check = (at: number) => recordSpace(two, drives, at).get(key)?.times;
  expect(check(3000)).toEqual([0, 3000]);
  expect(check(5999)).toEqual([0, 3000]);
  expect(check(6000)).toEqual([0, 3000, 6000]);
  expect(check(63001)).toEqual([63001]);
  expect(check(10)).toEqual([10]);
  const spaceHistory = recordSpace(two, drives, 6000);
  expect(recordSpace(spaceHistory, drives, 9000).get(key)?.times).toEqual([3000, 6000, 9000]);
  const inventory = { phase: 'ready' as const, volumes: drives, spaceHistory, refresh: () => {} };
  expect(spaceRecommendation({ inventory, entries: diskVolumes(drives) })).toMatchObject({
    volume: key,
    expires: 66000,
  });
  expect(
    spaceRecommendation({
      inventory: { ...inventory, phase: 'loading' },
      entries: diskVolumes(drives),
    }),
  ).toBeUndefined();
});
it('drops missing, replaced, partial, ambiguous or invalid capacity observations', () => {
  const drives = snapshot(drive);
  const two = recordSpace(recordSpace(new Map(), drives, 0), drives, 3000);
  for (const sample of [
    snapshot(),
    snapshot(drive, drive),
    { ...drives, complete: false },
    { ...drives, unavailableCount: 1 },
    ...[
      { mountIdentity: null },
      { available: null },
      { capacityError: true },
      { used: '1100' },
      { available: '51' },
      { total: '0' },
    ].map((override) => snapshot({ ...drive, ...override })),
  ])
    expect(recordSpace(two, sample, 6000).size).toBe(0);
  for (const override of [{ mountIdentity: 'b' }, { total: '1100' }, { mount: { Unix: [47, 98] } }])
    expect(
      [...recordSpace(two, snapshot({ ...drive, ...override }), 6000).values()][0]?.times,
    ).toEqual([6000]);
});
