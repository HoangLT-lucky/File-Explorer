import { SidebarDrives } from './SidebarDrives';
import type { BrowsePage, ShellVolumes } from '@explorer/contracts';
import logo from '../../src-tauri/icons/source.svg';
import { Avatar, type Profile } from './LocalProfile';
import { NavigationIcon } from './Visuals';
import { WorkspaceLinks } from './WorkspaceLinks';
import { storageViews, storageViewIcons } from '../features/storage-views';
import { useRef, useState } from 'react';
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
  'Review Queue': 'checklist',
};
export function NavigationSidebar({
  location,
  navigate,
  demo = false,
  shell,
  driveInventory,
  drivePhase,
  activePath,
  openDrive,
  refreshDrives,
}: {
  location: string;
  navigate: (name: string) => void;
  demo?: boolean;
  driveInventory?: ShellVolumes | null;
  drivePhase?: 'idle' | 'loading' | 'ready' | 'unavailable';
  activePath?: BrowsePage['path'] | null;
  openDrive?: (drive: { label: string; path: BrowsePage['path'] }) => void;
  refreshDrives?: () => void;
  shell?: {
    profile: Profile;
    current: string;
    open: (name: string) => void;
    storageSection?: string;
    openStorage?: (section: string) => void;
  };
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
  const drag = useRef<{ pointer: number; x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [target, setTarget] = useState<string>();
  const [announcement, announce] = useState('');
  const move = (name: string, to: number) => {
    const position = Math.max(0, Math.min(order.length - 1, to));
    announce(name + ' at position ' + (position + 1) + ' of ' + order.length);
    setOrder((old) => {
      const next = old.filter((x) => x !== name);
      next.splice(position, 0, name);
      return next;
    });
  };
  const places = (
    <>
      {' '}
      <details open>
        <summary>Favorites</summary>
        <span className="reorder-feedback" aria-live="polite" aria-atomic="true">
          {announcement}
        </span>
        <div className="sidebar-items">
          {order.map((name, i) => (
            <button
              key={name}
              className="sidebar-item"
              aria-current={location === name ? 'page' : undefined}
              title={name + ' · Drag to reorder or press Option/Alt + ↑ or ↓'}
              aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Shift+F10"
              data-favorite={name}
              data-drag-target={target === name || undefined}
              onDragStart={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                if (e.button !== 0 || !e.isPrimary) return;
                suppressClick.current = false;
                drag.current = { pointer: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                const d = drag.current;
                if (!d || e.pointerId !== d.pointer) return;
                if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
                d.moved = true;
                const over = document
                  .elementFromPoint(e.clientX, e.clientY)
                  ?.closest<HTMLElement>('[data-favorite]');
                setTarget(over?.dataset.favorite);
              }}
              onPointerUp={(e) => {
                const d = drag.current;
                if (!d || e.pointerId !== d.pointer) return;
                if (d.moved) {
                  suppressClick.current = true;
                  const over = document
                    .elementFromPoint(e.clientX, e.clientY)
                    ?.closest<HTMLElement>('[data-favorite]');
                  const index = order.indexOf(over?.dataset.favorite ?? '');
                  if (index >= 0 && index !== i) move(name, index);
                }
                drag.current = null;
                setTarget(undefined);
              }}
              onLostPointerCapture={() => {
                drag.current = null;
                setTarget(undefined);
              }}
              onKeyUp={(e) => {
                if (e.key === 'Escape' && drag.current) {
                  suppressClick.current = true;
                  drag.current = null;
                  setTarget(undefined);
                }
              }}
              onClick={(e) => {
                if (!e.detail || !suppressClick.current) navigate(name);
                suppressClick.current = false;
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                e.currentTarget.focus();
                setMenu({ x: e.clientX, y: e.clientY, name });
              }}
              onKeyDown={(e) => {
                if (e.ctrlKey || e.metaKey || e.nativeEvent.isComposing) return;
                if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
                  e.preventDefault();
                  move(name, i + (e.key === 'ArrowDown' ? 1 : -1));
                  const button = e.currentTarget;
                  requestAnimationFrame(() => {
                    if (button.isConnected) {
                      button.focus();
                      button.scrollIntoView({ block: 'nearest' });
                    }
                  });
                }
                if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
                  e.preventDefault();
                  const r = e.currentTarget.getBoundingClientRect();
                  setMenu({ x: r.x, y: r.bottom, name });
                }
              }}
            >
              <NavigationIcon name={name} fallback={icons[name]!} />
              <span>{name}</span>
              {name === 'Downloads' && demo && <small>8</small>}
            </button>
          ))}
        </div>
      </details>
      <details open>
        <summary>{demo ? 'Devices' : 'Drives'}</summary>
        <button
          className="sidebar-item"
          aria-label="Volumes"
          aria-current={location === 'Volumes' ? 'page' : undefined}
          onClick={() => navigate(demo ? 'Macintosh HD' : 'Volumes')}
        >
          <NavigationIcon name="Volumes" />
          <span>{demo ? 'Macintosh HD' : 'Volumes'}</span>
          {demo && <span className="device-dot" />}
        </button>
        {!demo && openDrive && refreshDrives && (
          <SidebarDrives
            inventory={driveInventory ?? null}
            phase={drivePhase ?? 'idle'}
            activePath={activePath ?? null}
            open={openDrive}
            refresh={refreshDrives}
          />
        )}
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
    </>
  );
  const tools = (
    <>
      {shell?.current !== 'Storage' && (
        <details open>
          <summary>Tools</summary>
          {(demo ? ['Disk Usage', 'Duplicates', 'Archives', 'Activity'] : ['Review Queue']).map(
            (name) => (
              <button
                className="sidebar-item"
                key={name}
                aria-current={location === name ? 'page' : undefined}
                onClick={() => navigate(name)}
              >
                <NavigationIcon name={name} fallback={icons[name]!} />
                <span>{name}</span>
              </button>
            ),
          )}
        </details>
      )}
    </>
  );
  return (
    <aside className="navigation-sidebar" aria-label="Navigation sidebar">
      {shell ? (
        <>
          <div className="app-brand">
            <img src={logo} alt="" />
            File Explorer
          </div>
          <WorkspaceLinks
            tools={tools}
            current={shell.current}
            open={shell.open}
            afterStorage={
              shell.current === 'Storage' &&
              shell.openStorage && (
                <div className="storage-sidebar-views" aria-label="Storage sections">
                  {Object.entries(storageViews).map(([group, names]) => (
                    <details key={group} open>
                      <summary>{group}</summary>
                      {names.map((name) => (
                        <button
                          className="sidebar-item"
                          key={name}
                          aria-current={shell.storageSection === name ? 'page' : undefined}
                          aria-label={name}
                          title={name}
                          onClick={() => shell.openStorage?.(name)}
                        >
                          <Icon name={storageViewIcons[name]} />
                          <span>
                            {name === 'Exclusions and Protected Files'
                              ? 'Exclusions'
                              : name === 'Scheduled Maintenance'
                                ? 'Schedule'
                                : name === 'Native Maintenance'
                                  ? 'Maintenance'
                                  : name === 'Application Advisor'
                                    ? 'App Advisor'
                                    : name === 'Migration and Archive'
                                      ? 'Migration'
                                      : name === 'Cloud Optimization'
                                        ? 'Cloud'
                                        : name}
                          </span>
                        </button>
                      ))}
                    </details>
                  ))}
                </div>
              )
            }
            profile={
              <button
                className="profile-link"
                aria-label="Edit local profile"
                title="Edit local profile"
                onKeyDown={(e) => {
                  if (e.key !== 'Tab' || !e.shiftKey || e.altKey || e.metaKey || e.ctrlKey) return;
                  const entries = e.currentTarget
                    .closest('nav')
                    ?.querySelectorAll<HTMLElement>(
                      '.workspace-places :is(button:not(:disabled),summary)',
                    );
                  const last =
                    entries &&
                    Array.from(entries)
                      .reverse()
                      .find((node) => node.getClientRects().length > 0);
                  if (last) {
                    e.preventDefault();
                    last.focus();
                    last.scrollIntoView({ block: 'nearest' });
                  }
                }}
                onClick={() => shell.open('Settings')}
              >
                <Avatar profile={shell.profile} />
                <span>
                  <strong>{shell.profile.name.trim() || 'Local profile'}</strong>
                </span>
              </button>
            }
          >
            {places}
          </WorkspaceLinks>
        </>
      ) : (
        <>
          {' '}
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
          {places}
          {tools}
          <div className="sidebar-bottom">
            <Icon name="lock" />
            <span>On your device. In your control.</span>
          </div>
        </>
      )}{' '}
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
