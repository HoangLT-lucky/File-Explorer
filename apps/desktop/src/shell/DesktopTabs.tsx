import type { TabState } from './session';
import { FolderIcon } from './Visuals';
import { useLayoutEffect, useState } from 'react';
import { Icon, IconButton, Menu } from '@explorer/ui';
export function DesktopTabs({
  tabs,
  sessions,
  marks,
  active,
  onSelect,
  onClose,
  onNew,
  onReorder,
  onDuplicate,
  onCloseOthers,
  onReopen,
  onMoveWindow,
  windowTargets = [],
  onDiscoverWindows,
  onMoveTarget,
}: {
  windowTargets?: { id: string; name: string }[];
  onDiscoverWindows?: () => void;
  onMoveTarget?: (target: string, index: number) => void;
  onDuplicate?: (index: number) => void;
  onCloseOthers?: (index: number) => void;
  onReopen?: () => void;
  onMoveWindow?: (index: number) => void;
  tabs: string[];
  sessions?: TabState[];
  marks?: Record<string, string>;
  active: number;
  onSelect: (i: number) => void;
  onClose: (i: number) => void;
  onNew: () => void;
  onReorder: (from: number, to: number) => void;
}) {
  const [menu, setMenu] = useState<{ x: number; y: number; index: number } | null>(null);
  useLayoutEffect(() => {
    const tab = document.getElementById(`tab-${active}`)?.closest('.desktop-tab');
    if (!tab) return;
    const reveal = () => tab.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    reveal();
    const list = tab.parentElement;
    const bar = list?.parentElement;
    if (
      !list ||
      !bar ||
      !bar.closest('.app-shell[data-palette]') ||
      typeof ResizeObserver === 'undefined'
    )
      return;
    const add = list.nextElementSibling;
    if (!add) return;
    const observer = new ResizeObserver(() => {
      const { paddingLeft, paddingRight, columnGap } = getComputedStyle(bar);
      const available =
        bar.clientWidth -
        parseFloat(paddingLeft) -
        parseFloat(paddingRight) -
        parseFloat(columnGap) -
        add.getBoundingClientRect().width;
      if (available <= 0) return;
      const slots = Math.max(1, Math.floor(available / 130));
      list.style.setProperty('--mac-tab-width', available / slots + 'px');
      reveal();
    });
    observer.observe(bar);
    observer.observe(add);
    return () => observer.disconnect();
  }, [active, tabs.length]);
  return (
    <div className="desktop-tabbar">
      <div
        className="desktop-tabs"
        role="tablist"
        aria-label="Locations"
        onKeyDown={(e) => {
          if (e.ctrlKey || e.metaKey || e.shiftKey || e.nativeEvent.isComposing) return;
          const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (!delta) return;
          e.preventDefault();
          const next = (active + delta + tabs.length) % tabs.length;
          if (e.altKey) onReorder(active, next);
          else onSelect(next);
          document.getElementById(`tab-${next}`)?.focus();
        }}
      >
        {tabs.map((tab, i) => {
          const pane = sessions?.[i]?.panes[0];
          const path = pane?.history[pane.cursor]?.path;
          const name = tab.split(/[\\/]/).filter(Boolean).at(-1) || tab;
          return (
            <div
              className="desktop-tab"
              data-active={i === active}
              key={i}
              draggable
              onDragStart={(e) => e.dataTransfer.setData('application/x-explorer-tab', String(i))}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const raw = e.dataTransfer.getData('application/x-explorer-tab');
                if (raw !== '') onReorder(Number(raw), i);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                e.currentTarget.querySelector<HTMLButtonElement>('[role=tab]')?.focus();
                onDiscoverWindows?.();
                setMenu({ x: e.clientX, y: e.clientY, index: i });
              }}
            >
              <button
                role="tab"
                title={tab + ' · Option/Alt + ← or → to reorder'}
                aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight Shift+F10"
                aria-label={tab}
                id={`tab-${i}`}
                aria-controls="content"
                aria-selected={active === i}
                tabIndex={active === i ? 0 : -1}
                onClick={() => onSelect(i)}
                onKeyDown={(e) => {
                  if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
                    e.preventDefault();
                    onDiscoverWindows?.();
                    const r = e.currentTarget.getBoundingClientRect();
                    setMenu({ x: r.x, y: r.bottom, index: i });
                  }
                }}
              >
                <FolderIcon
                  name={sessions ? name : ''}
                  mark={path ? (marks?.[JSON.stringify(path)] ?? '') : ''}
                />
                <span title={tab}>{name}</span>
              </button>
              <IconButton label={`Close tab ${tab}`} onClick={() => onClose(i)}>
                <Icon name="close" />
              </IconButton>
            </div>
          );
        })}
      </div>
      <IconButton label="New tab" onClick={onNew}>
        <Icon name="plus" />
      </IconButton>
      {menu && (
        <Menu
          label="Tab actions"
          close={() => setMenu(null)}
          position={menu}
          items={[
            ...windowTargets.map((target, i) => ({
              id: target.id,
              label: `Move to window ${i + 1}: ${target.name}`,
              run: () => onMoveTarget?.(target.id, menu.index),
            })),
            { id: 'duplicate', label: 'Duplicate tab', run: () => onDuplicate?.(menu.index) },
            { id: 'others', label: 'Close other tabs', run: () => onCloseOthers?.(menu.index) },
            { id: 'reopen', label: 'Reopen closed tab', run: () => onReopen?.() },
            {
              id: 'window',
              label: 'Move tab to new window',
              run: () => onMoveWindow?.(menu.index),
            },
            { id: 'close', label: 'Close tab', shortcut: 'Mod+W', run: () => onClose(menu.index) },
            {
              id: 'move',
              label: 'Move tab left',
              disabled: menu.index === 0,
              run: () => onReorder(menu.index, Math.max(0, menu.index - 1)),
            },
          ]}
        />
      )}
    </div>
  );
}
