import type { IconName } from '@explorer/ui';

export const storageViews = {
  Analysis: [
    'Storage Overview',
    'Disk Analyzer',
    'Storage History',
    'Storage Growth',
    'Application Advisor',
    'Migration and Archive',
    'Cloud Optimization',
  ],
  'Find files': [
    'Large Files',
    'Largest Folders',
    'File Types and Age',
    'Unused Files',
    'Duplicate Files',
    'Forgotten Downloads',
  ],
  Cleanup: [
    'Recovery Planner',
    'Cleanup Review',
    'Uninstaller',
    'Native Maintenance',
    'Scheduled Maintenance',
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
  'Storage Growth': 'trendingUp',
  'Application Advisor': 'sliders',
  'Migration and Archive': 'swap',
  'Cloud Optimization': 'cloud',
  'Large Files': 'document',
  'Largest Folders': 'folder',
  'File Types and Age': 'tag',
  'Unused Files': 'archive',
  'Duplicate Files': 'duplicate',
  'Forgotten Downloads': 'download',
  'Cleanup Review': 'checklist',
  'Recovery Planner': 'filter',
  Uninstaller: 'packageMinus',
  'Native Maintenance': 'settings',
  'Scheduled Maintenance': 'calendarClock',
  'Review Queue': 'clipboard',
  'Cleanup History': 'journal',
  'Exclusions and Protected Files': 'lock',
};
