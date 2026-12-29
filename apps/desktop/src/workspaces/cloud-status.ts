import type { BrowsePage } from '@explorer/contracts';

type Entry = BrowsePage['entries'][number];
export const states = ['Local', 'Online only', 'Pinned', 'Syncing', 'Error', 'Unknown'] as const;
export type CloudLabel = (typeof states)[number];

export function cloudLabel(entry: Entry): CloudLabel {
  if (entry.error || entry.availability === 'SyncError') return 'Error';
  if (entry.kind !== 'File') return 'Unknown';
  switch (entry.availability) {
    case 'CloudOnly':
      return 'Online only';
    case 'Pinned':
    case 'Syncing':
    case 'Local':
      return entry.availability;
    default:
      return 'Unknown';
  }
}
export function reviewTarget(entry: Entry) {
  return cloudLabel(entry) === 'Local' ? entry.cloudReview : undefined;
}
