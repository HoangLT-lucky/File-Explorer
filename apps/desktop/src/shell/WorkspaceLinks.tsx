import { useLayoutEffect, useRef } from 'react';
import { NavigationIcon } from './Visuals';

export function WorkspaceLinks({
  current,
  open,
  compact = false,
  profile,
  children,
  afterStorage,
}: {
  current: string;
  open: (name: string) => void;
  compact?: boolean;
  profile?: React.ReactNode;
  children?: React.ReactNode;
  afterStorage?: React.ReactNode;
}) {
  const places = useRef<HTMLDivElement>(null);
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
  const link = (name: string) => (
    <button
      key={name}
      aria-label={name}
      title={name}
      className="sidebar-item"
      aria-current={current === name ? 'page' : undefined}
      onClick={() => open(name)}
    >
      <NavigationIcon name={name} />
      <span className="workspace-link-label">{name}</span>
    </button>
  );
  return (
    <nav className={compact ? 'workspace-rail' : 'workspace-links'} aria-label="Workspaces">
      <div ref={places} className="workspace-places">
        {!compact && <div className="workspace-label">Workspace</div>}
        {['Explorer', 'Gallery', 'Photography', 'Search', 'Storage'].map(link)}
        {['Duplicates', 'Applications', 'System Monitor', 'Activity'].map(link)}
        {!compact && afterStorage}
        {children}
      </div>
      <div className="settings-link">
        {profile}
        {link('Settings')}
      </div>
    </nav>
  );
}
