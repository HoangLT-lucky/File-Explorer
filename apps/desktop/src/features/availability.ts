import type { BrowsePage } from '@explorer/contracts';
type NativeEntry = BrowsePage['entries'][number];
export function isResident(entry: NativeEntry) {
  return !entry.error && (entry.availability == null || entry.availability === 'Local');
}

export function availabilityLabel(entry: NativeEntry) {
  if (isResident(entry)) return '';
  if (entry.availability === 'CloudOnly') return 'Online only';
  if (entry.availability === 'Syncing') return 'Syncing';
  return 'Unavailable';
}
