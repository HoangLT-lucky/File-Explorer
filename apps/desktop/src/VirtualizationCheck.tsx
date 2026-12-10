import { useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
export function VirtualizationCheck() {
  const parent = useRef<HTMLDivElement>(null);
  // React Compiler is not enabled; this instance stays local to this component.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: 100_000,
    getScrollElement: () => parent.current,
    estimateSize: () => 36,
    overscan: 4,
  });
  return (
    <section aria-labelledby="virtual-heading">
      <h2 id="virtual-heading">Rendering diagnostic</h2>
      <p className="muted">
        100,000 synthetic rows. Only the visible range is mounted. No files are read.
      </p>
      <div
        ref={parent}
        className="virtual-viewport"
        role="region"
        aria-label="Synthetic row viewport"
        tabIndex={0}
      >
        <div
          role="list"
          aria-label="Synthetic rows"
          style={{ height: virtualizer.getTotalSize(), position: 'relative' }}
        >
          {virtualizer.getVirtualItems().map((row) => (
            <div
              role="listitem"
              aria-posinset={row.index + 1}
              aria-setsize={100_000}
              key={row.key}
              className="virtual-row"
              style={{
                position: 'absolute',
                top: 0,
                width: '100%',
                height: row.size,
                transform: `translateY(${row.start}px)`,
              }}
            >
              Sample {String(row.index + 1).padStart(6, '0')}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
