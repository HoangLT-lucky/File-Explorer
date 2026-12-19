import type { IconName } from '@explorer/ui';
export interface FileItem {
  thumbnailSnapshot?: string;
  windows?: boolean;
  folderMark?: string;
  id: number;
  name: string;
  kind: string;
  size: string;
  bytes: number;
  modified: string;
  icon: IconName;
  created?: string;
  extension?: string;
  permissions?: string;
  group?: string;
  photo?: number;
  rating?: number;
  tag?: string;
}
const base: Omit<FileItem, 'id'>[] = [
  {
    name: '01 — Field photography',
    kind: 'Folder',
    size: '128 items',
    bytes: 0,
    modified: 'Today, 10:42',
    icon: 'folder',
    tag: 'Project',
  },
  {
    name: '02 — Brand & identity',
    kind: 'Folder',
    size: '24 items',
    bytes: 0,
    modified: 'Today, 09:18',
    icon: 'folder',
  },
  {
    name: '03 — Deliverables',
    kind: 'Folder',
    size: '16 items',
    bytes: 0,
    modified: 'Yesterday',
    icon: 'folder',
  },
  {
    name: '04 — Reference library',
    kind: 'Folder',
    size: '42 items',
    bytes: 0,
    modified: 'Dec 4, 2026',
    icon: 'folder',
  },
  {
    name: 'Alpine morning.raw',
    kind: 'RAW image',
    size: '48.2 MB',
    bytes: 48200000,
    modified: 'Today, 10:42',
    icon: 'image',
    photo: 0,
    rating: 5,
    tag: 'Select',
  },
  {
    name: 'Quiet coastline.jpg',
    kind: 'JPEG image',
    size: '8.6 MB',
    bytes: 8600000,
    modified: 'Today, 10:38',
    icon: 'image',
    photo: 1,
    rating: 4,
  },
  {
    name: 'Desert study.jpg',
    kind: 'JPEG image',
    size: '12.4 MB',
    bytes: 12400000,
    modified: 'Today, 10:36',
    icon: 'image',
    photo: 2,
    rating: 5,
  },
  {
    name: 'Forest light.raw',
    kind: 'RAW image',
    size: '52.1 MB',
    bytes: 52100000,
    modified: 'Today, 10:32',
    icon: 'image',
    photo: 3,
    rating: 3,
  },
  {
    name: 'Creative direction.pdf',
    kind: 'PDF document',
    size: '3.8 MB',
    bytes: 3800000,
    modified: 'Yesterday',
    icon: 'document',
    tag: 'Review',
  },
  {
    name: 'Project notes.md',
    kind: 'Markdown',
    size: '12 KB',
    bytes: 12000,
    modified: 'Yesterday',
    icon: 'document',
  },
  {
    name: 'Campaign — rough cut.mov',
    kind: 'QuickTime movie',
    size: '1.8 GB',
    bytes: 1800000000,
    modified: 'Dec 5, 2026',
    icon: 'video',
  },
  {
    name: 'Location sound.wav',
    kind: 'WAVE audio',
    size: '126 MB',
    bytes: 126000000,
    modified: 'Dec 5, 2026',
    icon: 'music',
  },
  {
    name: 'Client handoff.zip',
    kind: 'ZIP archive',
    size: '624 MB',
    bytes: 624000000,
    modified: 'Dec 4, 2026',
    icon: 'archive',
  },
  {
    name: 'Color palette.sketch',
    kind: 'Design document',
    size: '4.2 MB',
    bytes: 4200000,
    modified: 'Dec 4, 2026',
    icon: 'app',
  },
  {
    name: 'Capture utility.app',
    kind: 'Application',
    size: '84 MB',
    bytes: 84000000,
    modified: 'Dec 3, 2026',
    icon: 'app',
  },
  {
    name: 'Shot list.csv',
    kind: 'Spreadsheet',
    size: '24 KB',
    bytes: 24000,
    modified: 'Dec 3, 2026',
    icon: 'details',
  },
];
export const sampleFiles: FileItem[] = base.map((item, id) => ({ ...item, id }));
const photoNames = [
  'Alpine morning',
  'Quiet coastline',
  'Desert study',
  'Forest light',
  'Blue hour',
  'Last light',
];
export function photoAt(index: number): FileItem {
  return {
    id: index,
    name: `${photoNames[index % 6]}_${String(index + 1).padStart(4, '0')}.${index % 3 === 0 ? 'raw' : 'jpg'}`,
    kind: index % 3 === 0 ? 'RAW image' : 'JPEG image',
    size: index % 3 === 0 ? '48.2 MB' : '8.6 MB',
    bytes: index % 3 === 0 ? 48200000 : 8600000,
    modified: 'Dec 6, 2026',
    icon: 'image',
    photo: index % 6,
    rating: 3 + (index % 3),
    ...(index % 4 === 0 ? { tag: 'Select' } : {}),
  };
}
export const photoUrl = (index: number) => `/demo/landscape-${index % 6}.svg`;

export function modifiedTime(file: FileItem) {
  if (file.modified === 'Just now') return Date.UTC(2026, 11, 7, 12);
  if (file.modified.startsWith('Today')) {
    const time = file.modified.split(', ')[1]?.split(':').map(Number) ?? [0, 0];
    return Date.UTC(2026, 11, 7, time[0], time[1]);
  }
  if (file.modified === 'Yesterday') return Date.UTC(2026, 11, 6);
  return Date.UTC(2026, 11, Number(file.modified.match(/Dec (\d+)/)?.[1] ?? 1));
}
