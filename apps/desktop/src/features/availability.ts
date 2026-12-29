import type { BrowsePage } from '@explorer/contracts';
type NativeEntry = BrowsePage['entries'][number];
export function isResident(entry: NativeEntry) {
  return (
    !entry.error &&
    (entry.availability == null ||
      entry.availability === 'Local' ||
      entry.availability === 'Pinned')
  );
}

export function availabilityLabel(entry: NativeEntry) {
  if (entry.availability === 'SyncError') return 'Sync error';
  if (entry.availability === 'Pinned' && !entry.error) return 'Pinned';
  if (isResident(entry)) return '';
  if (entry.availability === 'CloudOnly') return 'Online only';
  if (entry.availability === 'Syncing') return 'Syncing';
  return 'Unavailable';
}
