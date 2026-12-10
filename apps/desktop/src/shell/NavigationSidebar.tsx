import { useState } from 'react';
import { Icon, Menu } from '@explorer/ui';
import type { IconName } from '@explorer/ui';
import { useStoredState } from '../hooks/useStoredState';
const favorites = ['Home', 'Desktop', 'Documents', 'Downloads', 'Pictures', 'Music', 'Movies'];
const icons: Record<string, IconName> = {
  Home: 'home',
  Desktop: 'desktop',
  Documents: 'document',
  Downloads: 'download',
  Pictures: 'image',
  Music: 'music',
  Movies: 'video',
  Volumes: 'drive',
  'Disk Usage': 'storage',
  Duplicates: 'duplicate',
  Archives: 'archive',
  Activity: 'activity',
  'Review Queue': 'check',
};
export function NavigationSidebar({
  location,
  navigate,
  demo = false,
}: {
  location: string;
  navigate: (name: string) => void;
  demo?: boolean;
}) {
  const [order, setOrder] = useStoredState(
    'explorer.favorites.v2',
    favorites,
    (v): v is string[] =>
      Array.isArray(v) &&
      v.length === favorites.length &&
      new Set(v).size === favorites.length &&
      v.every((x) => favorites.includes(x)),
  );
  const [menu, setMenu] = useState<{ x: number; y: number; name: string } | null>(null);
  const move = (name: string, to: number) =>
    setOrder((old) => {
      const next = old.filter((x) => x !== name);
      next.splice(Math.max(0, to), 0, name);
      return next;
    });
  return (
    <aside className="navigation-sidebar" aria-label="Navigation sidebar">
      <div className="sidebar-library">
        <span className="library-mark">
          <Icon name="columns" />
        </span>
        <div>
          <strong>My workspace</strong>
          <small>{demo ? 'Design preview' : 'Local library'}</small>
        </div>
        <Icon name="down" />
      </div>
      <details open>
        <summary>Favorites</summary>
        <div className="sidebar-items">
          {order.map((name, i) => (
            <button
              key={name}
              className="sidebar-item"
              aria-current={location === name ? 'page' : undefined}
              draggable
              onDragStart={(e) => e.dataTransfer.setData('application/x-explorer-favorite', name)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const from = e.dataTransfer.getData('application/x-explorer-favorite');
                if (order.includes(from)) move(from, i);
              }}
              onClick={() => navigate(name)}
              onContextMenu={(e) => {
                e.preventDefault();
                e.currentTarget.focus();
                setMenu({ x: e.clientX, y: e.clientY, name });
              }}
              onKeyDown={(e) => {
                if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
                  e.preventDefault();
                  move(name, i + (e.key === 'ArrowDown' ? 1 : -1));
                }
                if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
                  e.preventDefault();
                  const r = e.currentTarget.getBoundingClientRect();
                  setMenu({ x: r.x, y: r.bottom, name });
                }
              }}
            >
              <Icon name={icons[name]!} />
              <span>{name}</span>
              {name === 'Downloads' && demo && <small>8</small>}
            </button>
          ))}
        </div>
      </details>
      <details open>
        <summary>Devices</summary>
        <button
          className="sidebar-item"
          aria-label="Volumes"
          aria-current={location === 'Volumes' ? 'page' : undefined}
          onClick={() => navigate(demo ? 'Macintosh HD' : 'Volumes')}
        >
          <Icon name="drive" />
          <span>{demo ? 'Macintosh HD' : 'Volumes'}</span>
          {demo && <span className="device-dot" />}
        </button>
        {demo && (
          <>
            <div className="sidebar-capacity">
              <progress aria-label="Macintosh HD capacity" value={64} max={100} />
              <small>642 GB of 1 TB used</small>
            </div>
            <button className="sidebar-item" onClick={() => navigate('Studio SSD')}>
              <Icon name="drive" />
              <span>Studio SSD</span>
              <Icon name="eject" />
            </button>
            <button className="sidebar-item" onClick={() => navigate('Studio NAS')}>
              <Icon name="network" />
              <span>Studio NAS</span>
              <span className="device-dot offline" />
            </button>
          </>
        )}
      </details>
      <details open>
        <summary>Tools</summary>
        {(demo
          ? ['Disk Usage', 'Duplicates', 'Archives', 'Activity']
          : ['Disk Usage', 'Review Queue', 'Activity']
        ).map((name) => (
          <button
            className="sidebar-item"
            key={name}
            aria-current={location === name ? 'page' : undefined}
            onClick={() => navigate(name)}
          >
            <Icon name={icons[name]!} />
            <span>{name}</span>
          </button>
        ))}
      </details>
      <div className="sidebar-bottom">
        <Icon name="lock" />
        <span>On your device. In your control.</span>
      </div>
      {menu && (
        <Menu
          label="Favorite actions"
          position={menu}
          close={() => setMenu(null)}
          items={[
            { id: 'open', label: `Open ${menu.name}`, run: () => navigate(menu.name) },
            {
              id: 'up',
              label: 'Move favorite up',
              disabled: order.indexOf(menu.name) === 0,
              run: () => move(menu.name, order.indexOf(menu.name) - 1),
            },
            {
              id: 'down',
              label: 'Move favorite down',
              disabled: order.indexOf(menu.name) === order.length - 1,
              run: () => move(menu.name, order.indexOf(menu.name) + 1),
            },
          ]}
        />
      )}
    </aside>
  );
}
