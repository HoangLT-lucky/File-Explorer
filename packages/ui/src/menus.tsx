import { Icon, type IconName } from './Icon';
import { useId, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { menuPosition } from './menu-position';
export interface MenuItem {
  id: string;
  label: string;
  shortcut?: string | undefined;
  disabled?: boolean;
  icon?: IconName;
  disabledReason?: string | undefined;
  separatorBefore?: boolean;
  run: () => void;
}
export function Menu({
  label,
  heading,
  items,
  close,
  position = { x: 12, y: 40 },
  anchor,
}: {
  label: string;
  heading?: string;
  items: MenuItem[];
  close: () => void;
  position?: { x: number; y: number } | undefined;
  anchor?: HTMLElement | null | undefined;
}) {
  const menuId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(close);
  const anchorRef = useRef(anchor);
  useEffect(() => {
    closeRef.current = close;
    anchorRef.current = anchor;
  }, [close, anchor]);
  useLayoutEffect(() => {
    const menu = ref.current;
    if (!menu) return;
    const reposition = () => {
      const rect = anchor?.getBoundingClientRect();
      menu.style.maxHeight = '';
      const placement = menuPosition(
        rect?.left ?? position.x,
        rect ? rect.bottom + 4 : position.y,
        menu.offsetWidth,
        menu.scrollHeight + 2,
        innerWidth,
        innerHeight,
        rect ? rect.top - 4 : position.y,
      );
      menu.style.left = placement.left + 'px';
      menu.style.top = placement.top + 'px';
      menu.style.maxHeight = placement.maxHeight + 'px';
    };
    const onScroll = (event: Event) => {
      if (!(event.target instanceof Node && menu.contains(event.target))) closeRef.current();
    };
    reposition();
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [anchor, position.x, position.y, items.length]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
    const dismiss = (e: PointerEvent) => {
      if (
        !ref.current?.contains(e.target as Node) &&
        !anchorRef.current?.contains(e.target as Node)
      )
        closeRef.current();
    };
    document.addEventListener('pointerdown', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      previous?.focus();
    };
  }, []);
  return createPortal(
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      className="ui-menu"
      style={{
        width: 'min(260px, calc(100vw - 16px))',
        boxSizing: 'border-box',
        overflowWrap: 'anywhere',
      }}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
        const buttons = [
          ...e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
        ];
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        if (e.key === 'Escape' || e.key === 'Tab') {
          if (e.key === 'Escape') e.preventDefault();
          e.stopPropagation();
          close();
          return;
        }
        let next: HTMLButtonElement | undefined;
        if (e.key === 'Home') next = buttons[0];
        else if (e.key === 'End') next = buttons.at(-1);
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp')
          next =
            buttons[(index + (e.key === 'ArrowDown' ? 1 : buttons.length - 1)) % buttons.length];
        else if (e.key.length === 1)
          next = [...buttons.slice(index + 1), ...buttons.slice(0, index + 1)].find((b) =>
            b.textContent?.toLowerCase().startsWith(e.key.toLowerCase()),
          );
        if (next) {
          e.preventDefault();
          next.focus();
        }
      }}
    >
      {heading && (
        <div className="ui-menu-heading" title={heading}>
          {heading}
        </div>
      )}
      {items.map((item) => (
        <button
          key={item.id}
          role="menuitem"
          type="button"
          disabled={item.disabled}
          data-separated={item.separatorBefore || undefined}
          aria-disabled={item.disabledReason ? true : undefined}
          aria-label={item.disabledReason ? item.label : undefined}
          aria-describedby={item.disabledReason ? menuId + item.id : undefined}
          onClick={() => {
            if (item.disabledReason) return;
            close();
            item.run();
          }}
        >
          {item.icon && <Icon name={item.icon} />}
          {item.disabledReason ? (
            <span>
              {item.label}
              <small id={menuId + item.id}>{item.disabledReason}</small>
            </span>
          ) : (
            item.label
          )}
          {item.shortcut && (
            <small>
              {item.shortcut.replace('Mod', /Mac/.test(navigator.platform) ? '⌘' : 'Ctrl')}
            </small>
          )}
        </button>
      ))}
    </div>,
    document.body,
  );
}
export function DropdownMenu({ label, items }: { label: string; items: MenuItem[] }) {
  const [position, setPosition] = useState<{ x: number; y: number; anchor: HTMLElement } | null>(
    null,
  );
  return (
    <>
      <button
        aria-haspopup="menu"
        aria-expanded={!!position}
        onClick={(e) => {
          e.currentTarget.focus();
          const rect = e.currentTarget.getBoundingClientRect();
          setPosition(
            position ? null : { x: rect.left, y: rect.bottom + 4, anchor: e.currentTarget },
          );
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            e.currentTarget.focus();
            const rect = e.currentTarget.getBoundingClientRect();
            setPosition({ x: rect.left, y: rect.bottom, anchor: e.currentTarget });
          }
        }}
      >
        {label}
      </button>
      {position && (
        <Menu
          label={label}
          items={items}
          close={() => setPosition(null)}
          position={position}
          anchor={position.anchor}
        />
      )}
    </>
  );
}
export function ContextMenu({
  label,
  items,
  children,
}: {
  label: string;
  items: MenuItem[];
  children: ReactNode;
}) {
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
  return (
    <div
      tabIndex={0}
      aria-label={label}
      onContextMenu={(e) => {
        e.preventDefault();
        e.currentTarget.focus();
        setPosition({ x: e.clientX, y: e.clientY });
      }}
      onKeyDown={(e) => {
        if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
          e.preventDefault();
          e.currentTarget.focus();
          const rect = e.currentTarget.getBoundingClientRect();
          setPosition({ x: rect.left, y: rect.top });
        }
      }}
    >
      {children}
      {position && (
        <Menu label={label} items={items} close={() => setPosition(null)} position={position} />
      )}
    </div>
  );
}
