import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from '@explorer/ui';

export interface ContextPoint {
  x: number;
  y: number;
}
export interface ContextAction {
  label: string;
  id: 'folder' | 'preview' | 'describe' | 'queue' | 'copy' | 'rename' | 'trash';
}
const icons: Record<ContextAction['id'], IconName> = {
  folder: 'folder',
  preview: 'quickPreview',
  describe: 'info',
  queue: 'checklist',
  copy: 'copy',
  rename: 'rename',
  trash: 'trash',
};

export function contextPosition(
  point: ContextPoint,
  width: number,
  height: number,
  vw: number,
  vh: number,
) {
  const edge = 8;
  const visibleHeight = Math.min(height, Math.max(0, vh - edge * 2));
  return {
    left: Math.max(edge, Math.min(point.x, vw - width - edge)),
    top: Math.max(edge, Math.min(point.y, vh - visibleHeight - edge)),
  };
}

export function FileContextMenu({
  point,
  actions,
  close,
  onAction,
}: {
  point: ContextPoint;
  actions: ContextAction[];
  close: () => void;
  onAction: (id: ContextAction['id']) => void;
}) {
  const popup = useRef<HTMLDivElement>(null);
  const closeRef = useRef(close);
  const previousFocus = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    closeRef.current = close;
  }, [close]);
  useLayoutEffect(() => {
    const panel = popup.current;
    if (!panel) return;
    // A repeated layout effect can run after the first menu item already has focus.
    if (document.activeElement instanceof HTMLElement && !panel.contains(document.activeElement)) {
      previousFocus.current = document.activeElement;
    }
    // Manual top-layer lifecycle avoids WebKit light-dismiss during the
    // secondary-click that opened the menu. The portal is a fallback on
    // engines without popover support.
    if (typeof panel.showPopover === 'function') {
      try {
        panel.showPopover();
      } catch {
        panel.removeAttribute('popover');
      }
    } else panel.removeAttribute('popover');
    const place = () => {
      const rect = panel.getBoundingClientRect();
      const position = contextPosition(point, rect.width, rect.height, innerWidth, innerHeight);
      panel.style.left = position.left + 'px';
      panel.style.top = position.top + 'px';
    };
    place();
    panel.querySelector('button')?.focus({ preventScroll: true });
    const outside = (event: PointerEvent) => {
      if (!panel.contains(event.target as Node)) closeRef.current();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeRef.current();
        previousFocus.current?.focus({ preventScroll: true });
      }
    };
    const scroll = (event: Event) => {
      if (!panel.contains(event.target as Node)) closeRef.current();
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', escape, true);
    document.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', place);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', escape, true);
      document.removeEventListener('scroll', scroll, true);
      window.removeEventListener('resize', place);
    };
  }, [point]);
  return createPortal(
    <div
      className="desktop-popover file-context-menu"
      popover="manual"
      ref={popup}
      role="menu"
      aria-label="File actions"
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(event) => {
        event.stopPropagation();
        const buttons = Array.from(event.currentTarget.querySelectorAll('button'));
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        let next: number;
        if (event.key === 'ArrowDown') next = (index + 1) % buttons.length;
        else if (event.key === 'ArrowUp') next = (index - 1 + buttons.length) % buttons.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = buttons.length - 1;
        else if (event.key === 'Tab') {
          event.preventDefault();
          close();
          previousFocus.current?.focus({ preventScroll: true });
          return;
        } else return;
        event.preventDefault();
        buttons[next]?.focus();
      }}
    >
      {actions.map(({ label, id }) => (
        <button
          key={id}
          role="menuitem"
          type="button"
          data-action={id}
          onPointerMove={(event) => {
            if (event.pointerType === 'mouse' && event.currentTarget !== document.activeElement) {
              event.currentTarget.focus({ preventScroll: true });
            }
          }}
          onClick={() => {
            close();
            onAction(id);
          }}
        >
          <Icon name={icons[id]} />
          <span>{label}</span>
        </button>
      ))}
    </div>,
    document.body,
  );
}
