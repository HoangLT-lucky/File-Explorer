import type { IconName } from '@explorer/ui';

export const storageViews = {
  Analysis: ['Storage Overview', 'Disk Analyzer', 'Storage History'],
  'Find files': [
    'Large Files',
    'Largest Folders',
    'File Types and Age',
    'Unused Files',
    'Duplicate Files',
    'Forgotten Downloads',
  ],
  Cleanup: [
    'Cleanup Review',
    'Uninstaller',
    'Review Queue',
    'Cleanup History',
    'Exclusions and Protected Files',
  ],
} as const;

export type StorageView = (typeof storageViews)[keyof typeof storageViews][number];

export const storageViewIcons: Record<StorageView, IconName> = {
  'Storage Overview': 'storage',
  'Disk Analyzer': 'analyze',
  'Storage History': 'activity',
  'Large Files': 'document',
  'Largest Folders': 'folder',
  'File Types and Age': 'tag',
  'Unused Files': 'archive',
  'Duplicate Files': 'duplicate',
  'Forgotten Downloads': 'download',
  'Cleanup Review': 'checklist',
  Uninstaller: 'packageMinus',
  'Review Queue': 'clipboard',
  'Cleanup History': 'journal',
  'Exclusions and Protected Files': 'lock',
};
