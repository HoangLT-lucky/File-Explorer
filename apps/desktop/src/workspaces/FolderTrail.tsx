import { useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '@explorer/ui';
import { breadcrumbs, type Location } from '../features/explorer-model';

export function FolderTrail({
  location,
  navigate,
}: {
  location: Location;
  navigate: (to: Location) => void;
}) {
  const crumbs = breadcrumbs(location);
  const ref = useRef<HTMLElement>(null);
  const [hidden, setHidden] = useState(0);
  useLayoutEffect(() => {
    const node = ref.current!;
    const measure = () => {
      const available = node.clientWidth;
      if (!available) return;
      const buttons = Array.from(node.querySelectorAll('button'));
      const widths = buttons.map((b) => b.getBoundingClientRect().width);
      let total = widths.reduce((sum, w) => sum + w, 0);
      let first = 0;
      while (first < widths.length - 1 && total + (first ? 28 : 0) > available)
        total -= widths[first++]!;
      setHidden(first);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [location.label]);
  return (
    <nav ref={ref} className="explorer-breadcrumbs" aria-label="Breadcrumbs" title={location.label}>
      {hidden > 0 && (
        <label className="hidden-ancestors">
          …
          <select
            aria-label="Earlier folders"
            value=""
            onChange={(e) => {
              if (e.target.value) navigate(crumbs[Number(e.target.value)]!);
            }}
          >
            <option value="" disabled>
              Earlier folders
            </option>
            {crumbs.slice(0, hidden).map((v, i) => (
              <option key={i} value={String(i)}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {crumbs.map((v, i) => (
        <button
          type="button"
          key={i}
          style={{
            visibility: i < hidden ? 'hidden' : undefined,
            maxWidth: crumbs.length > 1 ? 'min(80%, max(0px, 100% - 30px))' : '100%',
          }}
          onClick={() => navigate(v)}
          title={v.label}
          aria-current={i === crumbs.length - 1 ? 'location' : undefined}
        >
          {i > 0 && <Icon name="forward" />}
          {v.label.split(/[\\/]/).filter(Boolean).at(-1) || '/'}
        </button>
      ))}
    </nav>
  );
}
