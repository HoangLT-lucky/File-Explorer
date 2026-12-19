import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { TabState } from './session';

function clampSplitRatio(value: number) {
  return Math.max(25, Math.min(75, Math.round(value)));
}

export function SplitPanes({
  split,
  ratio,
  resize,
  first,
  second,
}: {
  split: TabState['split'];
  ratio: number;
  resize: (ratio: number) => void;
  first: ReactNode;
  second?: ReactNode;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  useLayoutEffect(() => {
    const node = host.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const width = node.clientWidth;
      if (width > 0) setNarrow(width < 645);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const enabled = split !== 'none' && !!second;
  const stacked = split === 'horizontal' || narrow;
  const axis = stacked ? 'horizontal' : 'vertical';
  const drag = useRef<{ position: number; ratio: number; length: number } | null>(null);
  const value = clampSplitRatio(ratio);
  return (
    <div
      ref={host}
      className="native-panes"
      data-split={enabled ? axis : 'none'}
      style={{ '--pane-first': value + 'fr', '--pane-second': 100 - value + 'fr' } as CSSProperties}
    >
      {first}
      {enabled && (
        <>
          <div
            role="separator"
            aria-label="Resize split panes"
            aria-orientation={axis}
            aria-valuemin={25}
            aria-valuemax={75}
            aria-valuenow={value}
            aria-valuetext={value + '% first pane'}
            className="resize-handle split-pane-handle"
            tabIndex={0}
            onKeyDown={(e) => {
              const previous = stacked ? 'ArrowUp' : 'ArrowLeft';
              const next = stacked ? 'ArrowDown' : 'ArrowRight';
              const target =
                e.key === previous
                  ? value - 5
                  : e.key === next
                    ? value + 5
                    : e.key === 'Home'
                      ? 25
                      : e.key === 'End'
                        ? 75
                        : undefined;
              if (target === undefined) return;
              e.preventDefault();
              e.stopPropagation();
              resize(clampSplitRatio(target));
            }}
            onDoubleClick={() => resize(50)}
            onPointerDown={(e) => {
              const bounds = host.current?.getBoundingClientRect();
              const length = bounds && (stacked ? bounds.height : bounds.width);
              if (!length || e.button !== 0) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { position: stacked ? e.clientY : e.clientX, ratio: value, length };
            }}
            onPointerMove={(e) => {
              const start = drag.current;
              if (!start || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
              resize(
                clampSplitRatio(
                  start.ratio +
                    (((stacked ? e.clientY : e.clientX) - start.position) * 100) / start.length,
                ),
              );
            }}
            onLostPointerCapture={() => {
              drag.current = null;
            }}
          />
          {second}
        </>
      )}
    </div>
  );
}
