import type { ShellState } from '@explorer/contracts';
export type WorkspaceLayout = Pick<
  ShellState,
  'sidebarWidth' | 'previewWidth' | 'sidebarOpen' | 'previewOpen'
> & { dual?: boolean };
export const layoutPresets: Record<string, WorkspaceLayout> = {
  'General browsing': {
    sidebarWidth: 200,
    previewWidth: 260,
    sidebarOpen: true,
    previewOpen: true,
    dual: false,
  },
  Photography: {
    sidebarWidth: 180,
    previewWidth: 320,
    sidebarOpen: true,
    previewOpen: true,
    dual: false,
  },
  'Media preview': {
    sidebarWidth: 180,
    previewWidth: 400,
    sidebarOpen: false,
    previewOpen: true,
    dual: false,
  },
  'Storage analysis': {
    sidebarWidth: 180,
    previewWidth: 260,
    sidebarOpen: false,
    previewOpen: false,
    dual: false,
  },
  'Advanced search': {
    sidebarWidth: 200,
    previewWidth: 300,
    sidebarOpen: true,
    previewOpen: true,
    dual: false,
  },
  'Dual-pane productivity': {
    sidebarWidth: 180,
    previewWidth: 260,
    sidebarOpen: false,
    previewOpen: false,
    dual: true,
  },
};
export function validLayout(value: unknown): value is WorkspaceLayout {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  if (
    Object.keys(value).some(
      (key) =>
        !['sidebarWidth', 'previewWidth', 'sidebarOpen', 'previewOpen', 'dual'].includes(key),
    )
  )
    return false;
  const v = value as WorkspaceLayout;
  return (
    typeof v.sidebarOpen === 'boolean' &&
    typeof v.previewOpen === 'boolean' &&
    Number.isFinite(v.sidebarWidth) &&
    v.sidebarWidth >= 140 &&
    v.sidebarWidth <= 360 &&
    Number.isFinite(v.previewWidth) &&
    v.previewWidth >= 180 &&
    v.previewWidth <= 400 &&
    (v.dual === undefined || typeof v.dual === 'boolean')
  );
}
export function validLayouts(value: unknown): value is Record<string, WorkspaceLayout> {
  return (
    !!value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).length <= 20 &&
    Object.entries(value).every(
      ([name, layout]) =>
        name.trim().length > 0 &&
        name.length <= 60 &&
        !['__proto__', 'constructor', 'prototype'].includes(name) &&
        validLayout(layout),
    )
  );
}
