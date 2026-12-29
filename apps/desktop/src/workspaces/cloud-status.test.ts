import { it, expect } from 'vitest';
import type { BrowsePage } from '@explorer/contracts';
import { cloudLabel, reviewTarget } from './cloud-status';
import { isResident } from '../features/availability';

const file: BrowsePage['entries'][number] = {
  id: '1:1',
  name: 'photo',
  kind: 'File',
  path: { Unix: [47] },
  availability: 'Local',
  cloudReview: 'Finder',
};
it('requires positive local evidence and a native review target', () => {
  expect(reviewTarget(file)).toBe('Finder');
  for (const availability of [
    'CloudOnly',
    'Pinned',
    'Syncing',
    'SyncError',
    'Unknown',
    null,
  ] as const) {
    expect(reviewTarget({ ...file, availability })).toBeUndefined();
  }
  expect(reviewTarget({ ...file, kind: 'Directory' })).toBeUndefined();
  expect(reviewTarget({ ...file, error: 'unavailable' })).toBeUndefined();
  expect(reviewTarget({ ...file, cloudReview: null })).toBeFalsy();
});
it('keeps a pinned local file resident and distinguishes failed sync from unknown status', () => {
  expect(isResident({ ...file, availability: 'Pinned' })).toBe(true);
  expect(isResident({ ...file, availability: 'SyncError' })).toBe(false);
  expect(cloudLabel({ ...file, availability: null })).toBe('Unknown');
  expect(cloudLabel({ ...file, error: 'missing' })).toBe('Error');
});
