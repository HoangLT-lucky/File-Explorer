import { useLayoutEffect, useRef } from 'react';
import { positionPopover } from '../shell/popover-position';

export interface ContextPoint {
  x: number;
  y: number;
}
export interface ContextAction {
  label: string;
  id: 'folder' | 'preview' | 'describe' | 'queue' | 'copy' | 'rename' | 'trash';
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
  useLayoutEffect(() => {
    const panel = popup.current;
    if (!panel?.showPopover) return;
    panel.showPopover();
    const x = point.x;
    positionPopover(panel, {
      left: x,
      right: x + panel.getBoundingClientRect().width,
      top: point.y,
      bottom: point.y,
    });
    panel.querySelector('button')?.focus();
  }, [point]);
  return (
    <div
      className="desktop-popover file-context-menu"
      popover="auto"
      ref={popup}
      role="menu"
      aria-label="File actions"
      onToggle={(event) => {
        if (!event.currentTarget.matches(':popover-open')) close();
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        const buttons = Array.from(event.currentTarget.querySelectorAll('button'));
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        let next: number;
        if (event.key === 'ArrowDown') next = (index + 1) % buttons.length;
        else if (event.key === 'ArrowUp') next = (index - 1 + buttons.length) % buttons.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = buttons.length - 1;
        else return;
        event.preventDefault();
        buttons[next]?.focus();
      }}
    >
      {actions.map(({ label, id }) => (
        <button
          key={label}
          role="menuitem"
          type="button"
          onClick={() => {
            popup.current?.hidePopover();
            close();
            onAction(id);
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
