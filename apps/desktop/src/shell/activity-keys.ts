import type { KeyboardEvent } from 'react';

export function activityShortcut(key: string) {
  return (/Mac|iPhone|iPad/.test(navigator.platform) ? 'Meta+' : 'Control+') + key;
}

export function focusActivityTab() {
  requestAnimationFrame(() => {
    if (!document.querySelector('dialog[open]'))
      document.querySelector<HTMLElement>('.activity-tabs [aria-selected="true"]')?.focus();
  });
}

// Scope commands to the active panel. No fallback to a folder, flyout or process action.
export function activityControl(action: 'search' | 'refresh') {
  const panel = document.querySelector('#content[aria-labelledby^="activity-tab-"]');
  return panel?.querySelector<HTMLElement>(
    action === 'search' ? 'input[type="search"]:enabled' : 'button[data-activity-refresh]:enabled',
  );
}

export function escapePanel(event: KeyboardEvent<HTMLElement>, close: () => void) {
  if (
    event.key !== 'Escape' ||
    event.defaultPrevented ||
    event.nativeEvent.isComposing ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    (event.target as HTMLElement).closest(
      'input[type="search"],select,textarea,[role="menu"],dialog',
    )
  )
    return;
  event.preventDefault();
  event.stopPropagation();
  close();
}

export function focusInspector(panel: HTMLElement | null) {
  if (!panel) return;
  panel.focus({ preventScroll: true });
  panel.scrollIntoView?.({ block: 'nearest' });
}

export function returnToSelection(container: HTMLElement | null, selector: string) {
  if (!container) return;
  const target =
    container.querySelector<HTMLElement>(selector) ??
    container.querySelector<HTMLElement>('input[type="search"]');
  target?.focus({ preventScroll: true });
  target?.scrollIntoView?.({ block: 'nearest' });
}
