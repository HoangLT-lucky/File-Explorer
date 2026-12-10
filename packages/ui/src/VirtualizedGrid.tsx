import { useRef, useState, useLayoutEffect } from 'react';
import type { ReactNode } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
/** Index-based access keeps paging/data ownership with the caller. */
export function VirtualizedGrid({
  label,
  count,
  renderItem,
  columns = 4,
  rowHeight = 80,
  height = 320,
}: {
  label: string;
  count: number;
  renderItem: (index: number) => ReactNode;
  columns?: number;
  rowHeight?: number;
  height?: number;
}) {
  const parent = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const pending = useRef(false);
  const columnCount = Math.max(1, Math.floor(columns));
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: Math.ceil(count / columnCount),
    getScrollElement: () => parent.current,
    estimateSize: () => rowHeight,
    overscan: 2,
  });
  const rows = virtualizer.getVirtualItems();
  useLayoutEffect(() => {
    if (pending.current) {
      const cell = parent.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
      if (cell) {
        cell.focus();
        pending.current = false;
      }
    }
  }, [active, rows]);
  useLayoutEffect(() => {
    virtualizer.measure();
  }, [rowHeight, virtualizer]);
  return (
    <div
      ref={parent}
      className="ui-grid"
      style={{ height }}
      role="grid"
      aria-label={label}
      aria-rowcount={Math.ceil(count / columnCount)}
      aria-colcount={columnCount}
      tabIndex={0}
      onFocus={(e) => {
        if (e.target === e.currentTarget && count) {
          pending.current = true;
          virtualizer.scrollToIndex(Math.floor(active / columnCount));
          parent.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.focus();
        }
      }}
      onKeyDown={(e) => {
        let next = active;
        if (e.key === 'ArrowRight') next++;
        else if (e.key === 'ArrowLeft') next--;
        else if (e.key === 'ArrowDown') next += columnCount;
        else if (e.key === 'ArrowUp') next -= columnCount;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = count - 1;
        else if (e.key === 'PageDown') next += columnCount * Math.floor(height / rowHeight);
        else if (e.key === 'PageUp') next -= columnCount * Math.floor(height / rowHeight);
        else return;
        e.preventDefault();
        if (!count) return;
        next = Math.max(0, Math.min(count - 1, next));
        pending.current = true;
        setActive(next);
        virtualizer.scrollToIndex(Math.floor(next / columnCount), { align: 'auto' });
      }}
    >
      <div role="rowgroup" style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
        {rows.map((row) => (
          <div
            key={row.key}
            role="row"
            aria-rowindex={row.index + 1}
            style={{
              height: row.size,
              top: row.start,
              gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
            }}
          >
            {Array.from(
              { length: Math.min(columnCount, count - row.index * columnCount) },
              (_, col) => {
                const index = row.index * columnCount + col;
                return (
                  <div
                    role="gridcell"
                    aria-colindex={col + 1}
                    key={index}
                    data-index={index}
                    tabIndex={-1}
                    onFocus={() => setActive(index)}
                    onClick={(e) => e.currentTarget.focus()}
                  >
                    {renderItem(index)}
                  </div>
                );
              },
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
