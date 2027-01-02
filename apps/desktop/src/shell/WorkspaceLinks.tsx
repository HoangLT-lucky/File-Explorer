import { activityShortcut, focusActivityTab } from './activity-keys';
import { useLayoutEffect, useRef } from 'react';
import { Icon, type IconName } from '@explorer/ui';
import { materialPlatform } from './material';
import { activityViews, isActivityWorkspace } from './activity-views';
import { NavigationIcon } from './Visuals';

export function WorkspaceLinks({
  current,
  open,
  compact = false,
  profile,
  children,
  afterStorage,
  tools,
}: {
  current: string;
  open: (name: string) => void;
  compact?: boolean;
  profile?: React.ReactNode;
  children?: React.ReactNode;
  afterStorage?: React.ReactNode;
  tools?: React.ReactNode;
}) {
  const mac = !compact && materialPlatform(navigator.platform) === 'mac';
  const places = useRef<HTMLDivElement>(null);
  const activityGroup = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (isActivityWorkspace(current)) activityGroup.current?.scrollIntoView?.({ block: 'nearest' });
  }, [current, compact]);
  useLayoutEffect(() => {
    const list = places.current;
    if (!list || compact || typeof ResizeObserver === 'undefined') return;
    const keepFocus = () => {
      const node = document.activeElement;
      if (node instanceof HTMLElement && list.contains(node))
        node.scrollIntoView({ block: 'nearest' });
    };
    const observer = new MutationObserver(keepFocus);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-density'],
    });
    const resize = new ResizeObserver(keepFocus);
    resize.observe(list);
    return () => {
      observer.disconnect();
      resize.disconnect();
    };
  }, [compact]);
  const link = (name: string, selected = current === name, icon?: IconName) => (
    <button
      key={name}
      aria-label={name}
      title={name}
      className="sidebar-item"
      aria-current={selected ? 'page' : undefined}
      aria-keyshortcuts={name === 'System Activity' ? activityShortcut('Shift+A') : undefined}
      onClick={(event) => {
        open(name);
        if (!event.detail && (name === 'System Activity' || isActivityWorkspace(name)))
          focusActivityTab();
      }}
    >
      {icon ? <Icon name={icon} /> : <NavigationIcon name={name} />}
      <span className="workspace-link-label">{name}</span>
    </button>
  );
  return (
    <nav className={compact ? 'workspace-rail' : 'workspace-links'} aria-label="Workspaces">
      <div ref={places} className="workspace-places">
        {!compact && <div className="workspace-label">Workspace</div>}
        {['Explorer', 'Gallery', 'Photography', 'Search'].map((name) => link(name))}
        {link('Storage')}
        {afterStorage}
        {mac && children}
        {mac && <div className="workspace-label">Insights</div>}
        {link('Duplicates')}
        {compact ? (
          link('System Activity', isActivityWorkspace(current))
        ) : (
          <div ref={activityGroup} role="group" aria-label="System Activity">
            <button
              className="workspace-label activity-resume"
              aria-keyshortcuts={activityShortcut('Shift+A')}
              onClick={(event) => {
                open('System Activity');
                if (!event.detail) focusActivityTab();
              }}
              title="Open the last System Activity tab"
            >
              System Activity
              <Icon name="forward" />
            </button>
            {activityViews.map(({ workspace, icon }) =>
              link(workspace, current === workspace, icon),
            )}
          </div>
        )}
        {!mac && children}
        {tools}
      </div>
      <div className="settings-link">
        {profile}
        {link('Settings')}
      </div>
    </nav>
  );
}
