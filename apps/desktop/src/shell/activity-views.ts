import type { TaskManagerStatus } from '@explorer/contracts';
import type { IconName } from '@explorer/ui';

export const taskIcons = {
  DirectoryScan: 'folder',
  Thumbnail: 'image',
  Preview: 'quickPreview',
  Metadata: 'info',
  Copy: 'copy',
  Move: 'go',
  Delete: 'trash',
  Hash: 'document',
  SearchIndex: 'search',
  DiskUsage: 'drive',
  DuplicateDetection: 'duplicate',
  ArchiveExtraction: 'archive',
} satisfies Record<TaskManagerStatus['jobs'][number]['kind'], IconName>;

export const activityViews = [
  { id: 'overview', label: 'Overview', workspace: 'System Monitor', icon: 'gauge' },
  { id: 'applications', label: 'Applications', workspace: 'Applications', icon: 'app' },
  { id: 'processes', label: 'Processes', workspace: 'Processes', icon: 'list' },
  { id: 'history', label: 'History', workspace: 'History', icon: 'journal' },
  { id: 'startup', label: 'Startup Items', workspace: 'Startup Items', icon: 'play' },
  { id: 'diagnostics', label: 'Diagnostics', workspace: 'Diagnostics', icon: 'inspect' },
  { id: 'tasks', label: 'Task Activity', workspace: 'Activity', icon: 'checklist' },
] as const;

export type ActivityWorkspace = (typeof activityViews)[number]['workspace'];

export function isActivityWorkspace(value: unknown): value is ActivityWorkspace {
  return activityViews.some((view) => view.workspace === value);
}
