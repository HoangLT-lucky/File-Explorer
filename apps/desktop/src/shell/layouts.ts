import { restoreSession, type Session } from './session';
import type { ShellState } from '@explorer/contracts';
export type WorkspaceLayout = Pick<
  ShellState,
  'sidebarWidth' | 'previewWidth' | 'sidebarOpen' | 'previewOpen'
> & {
  session?: Session;
  activeTab?: number;
  dual?: boolean;
  split?: 'none' | 'horizontal' | 'vertical';
  synchronized?: boolean;
};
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
        ![
          'sidebarWidth',
          'previewWidth',
          'sidebarOpen',
          'previewOpen',
          'dual',
          'split',
          'synchronized',
          'session',
          'activeTab',
        ].includes(key),
    )
  )
    return false;
  const v = value as WorkspaceLayout;
  if (v.session) {
    if (
      !Array.isArray(v.session.tabs) ||
      !v.session.tabs.length ||
      v.session.tabs.length > 256 ||
      !Number.isInteger(v.activeTab) ||
      v.activeTab! < 0 ||
      v.activeTab! >= v.session.tabs.length
    )
      return false;
    const restored = restoreSession(
      JSON.stringify(v.session),
      v.session.tabs.map(() => 'Home'),
    );
    if (restored.tabs[0]?.id !== v.session.tabs[0]?.id) return false;
  }
  return (
    typeof v.sidebarOpen === 'boolean' &&
    typeof v.previewOpen === 'boolean' &&
    Number.isFinite(v.sidebarWidth) &&
    v.sidebarWidth >= 140 &&
    v.sidebarWidth <= 360 &&
    Number.isFinite(v.previewWidth) &&
    v.previewWidth >= 180 &&
    v.previewWidth <= 400 &&
    (v.dual === undefined || typeof v.dual === 'boolean') &&
    (v.split === undefined || ['none', 'horizontal', 'vertical'].includes(v.split)) &&
    (v.synchronized === undefined || typeof v.synchronized === 'boolean')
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
