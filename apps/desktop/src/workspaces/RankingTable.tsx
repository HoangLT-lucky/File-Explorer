import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';

// Keep the native table and sticky header. Only the visible rows and a small
// keyboard overscan are mounted. Measure again as narrow layouts wrap metadata.
export function RankingTable<T>({
  resetKey,
  label,
  items,
  header,
  rowKey,
  selected,
  children,
}: {
  resetKey?: string;
  label: string;
  items: T[];
  header: ReactNode;
  rowKey: (item: T) => string | number;
  selected?: (item: T) => boolean;
  children: (item: T) => ReactNode;
}) {
  const scroll = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtual = useVirtualizer({
    count: items.length,
    getScrollElement: () => scroll.current,
    estimateSize: () => 55,
    getItemKey: (i) => rowKey(items[i]!),
    overscan: 5,
    useAnimationFrameWithResizeObserver: true,
  });
  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0;
  }, [resetKey]);
  const rows = virtual.getVirtualItems();
  const spacer = (height: number) =>
    height > 0 ? (
      <tr aria-hidden="true" className="ranking-spacer">
        <td style={{ height, padding: 0, border: 0 }} />
      </tr>
    ) : null;
  const row = (i: number) => {
    const item = items[i]!;
    return (
      <tr
        key={rowKey(item)}
        aria-rowindex={i + 2}
        data-index={i}
        ref={virtual.measureElement}
        data-selected={selected?.(item)}
      >
        {children(item)}
      </tr>
    );
  };
  return (
    <div ref={scroll} className="storage-table-scroll storage-file-list storage-ranking-table">
      {/* WebKit can clamp scrollTop while a distant row window is being swapped. */}
      <div style={{ minHeight: virtual.getTotalSize() }}>
        <table className="usage-table" aria-label={label} aria-rowcount={items.length + 1}>
          <thead>
            <tr aria-rowindex={1}>{header}</tr>
          </thead>
          <tbody>
            {spacer(rows[0]?.start ?? 0)}
            {rows.length ? rows.map((v) => row(v.index)) : items.slice(0, 12).map((_, i) => row(i))}
            {spacer(rows.length ? virtual.getTotalSize() - rows.at(-1)!.end : 0)}
          </tbody>
        </table>
      </div>
    </div>
  );
}
