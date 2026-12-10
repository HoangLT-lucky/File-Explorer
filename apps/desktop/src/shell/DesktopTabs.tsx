import { useState } from 'react';
import { Icon, IconButton, Menu } from '@explorer/ui';
export function DesktopTabs({
  tabs,
  active,
  onSelect,
  onClose,
  onNew,
  onReorder,
}: {
  tabs: string[];
  active: number;
  onSelect: (i: number) => void;
  onClose: (i: number) => void;
  onNew: () => void;
  onReorder: (from: number, to: number) => void;
}) {
  const [menu, setMenu] = useState<{ x: number; y: number; index: number } | null>(null);
  return (
    <div className="desktop-tabbar">
      <div
        className="desktop-tabs"
        role="tablist"
        aria-label="Locations"
        onKeyDown={(e) => {
          const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (!delta) return;
          e.preventDefault();
          const next = (active + delta + tabs.length) % tabs.length;
          if (e.altKey) onReorder(active, next);
          else onSelect(next);
          document.getElementById(`tab-${next}`)?.focus();
        }}
      >
        {tabs.map((tab, i) => (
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
              setMenu({ x: e.clientX, y: e.clientY, index: i });
            }}
          >
            <button
              role="tab"
              id={`tab-${i}`}
              aria-controls="content"
              aria-selected={active === i}
              tabIndex={active === i ? 0 : -1}
              onClick={() => onSelect(i)}
              onKeyDown={(e) => {
                if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
                  e.preventDefault();
                  const r = e.currentTarget.getBoundingClientRect();
                  setMenu({ x: r.x, y: r.bottom, index: i });
                }
              }}
            >
              <Icon name="folder" />
              <span>{tab}</span>
            </button>
            <IconButton label={`Close tab ${tab}`} onClick={() => onClose(i)}>
              <Icon name="close" />
            </IconButton>
          </div>
        ))}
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
