import { describe, expect, it } from 'vitest';
import {
  uniqueVolumes,
  volumeAvailability,
  volumeKey,
  volumeUsage,
  type MountedVolume,
} from './volume-model';
const first: MountedVolume = {
  label: 'Media',
  mount: { Unix: [47, 97] },
  mountIdentity: '1:20',
  kind: 'External',
  capacityError: false,
  total: '100',
  used: '40',
  available: '60',
};
const second = { ...first, mount: { Unix: [47, 98] }, mountIdentity: '2:20' };
describe('mount selection', () => {
  it('distinguishes duplicate names and deduplicates repeated observations', () => {
    expect(volumeKey(first)).not.toBe(volumeKey(second));
    expect(uniqueVolumes([second, first, second]).map(volumeKey)).toEqual([
      volumeKey(second),
      volumeKey(first),
    ]);
  });
  it('distinguishes replacement, disconnection and uncertainty', () => {
    const availability = (volumes: MountedVolume[] | undefined, phase = 'ready', partial = false) =>
      volumeAvailability(first.mount, '1:20', volumes, phase, partial);
    expect(availability([second, first])).toBe('mounted');
    expect(availability([second])).toBe('missing');
    expect(availability([second], 'ready', true)).toBe('unverified');
    expect(availability([{ ...first, mountIdentity: '3:20' }], 'ready', true)).toBe('missing');
    expect(availability([{ ...first, mountIdentity: null }])).toBe('unverified');
    expect(availability([], 'loading')).toBe('unverified');
    expect(availability(undefined)).toBe('unverified');
  });
  it('does not invent utilization when capacity is unknown or contradictory', () => {
    expect(volumeUsage(first)).toBe(40);
    expect(volumeUsage({ ...first, total: '0' })).toBeNull();
    expect(volumeUsage({ ...first, used: '101' })).toBeNull();
    expect(volumeUsage({ ...first, capacityError: true })).toBeNull();
  });
});
