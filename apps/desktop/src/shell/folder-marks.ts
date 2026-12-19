import type { IconName } from '@explorer/ui';

// Stored values from the original four illustrations remain valid.
export const folderSymbols = {
  edits: 'sliders',
  originals: 'layers',
  prints: 'print',
  selects: 'heart',
  photos: 'camera',
  music: 'music',
  movies: 'video',
  documents: 'document',
  projects: 'briefcase',
  code: 'terminal',
  archive: 'archive',
  favorites: 'star',
} satisfies Record<string, IconName>;

export const folderOptions = ['plain', 'initial', ...Object.keys(folderSymbols)];
