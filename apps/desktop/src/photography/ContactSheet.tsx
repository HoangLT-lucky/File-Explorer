import { useLayoutEffect, useRef, useState, useId } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { thumbnailPixels } from '../features/media-formats';
import { Miniature } from '../viewer/Pane';
import { empty, shortcut, type Mark, type Shot } from './model';
export function ContactSheet({
  files,
  snapshot,
  active,
  selection,
  select,
  selectAll,
  open,
  apply,
  marks,
  prioritize,
  size,
}: {
  files: Shot[];
  snapshot: string;
  active: Shot | undefined;
  selection: Set<number>;
  select: (file: Shot, shift?: boolean, toggle?: boolean) => void;
  selectAll: () => void;
  open: (mode: 'view' | 'compare' | 'full', file?: Shot) => void;
  apply: (patch: Partial<Mark>) => void;
  marks: Map<string, Mark> | undefined;
  prioritize: (indices: number[]) => void;
  size: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const [width, setWidth] = useState(720);
  useLayoutEffect(() => {
    const node = ref.current!;
    const resize = () => setWidth(node.clientWidth);
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    resize();
    return () => observer.disconnect();
  }, []);
  const columns = Math.max(1, Math.floor((width - 16) / size));
  const height = Math.round(size * 0.7) + 62;
  // eslint-disable-next-line react-hooks/incompatible-library
  const rows = useVirtualizer({
    count: Math.ceil(files.length / columns),
    getScrollElement: () => ref.current,
    estimateSize: () => height,
    overscan: 2,
  });
  const position = active ? files.indexOf(active) : -1;
  useLayoutEffect(() => rows.measure(), [rows, columns, height]);
  useLayoutEffect(() => {
    if (position >= 0) rows.scrollToIndex(Math.floor(position / columns), { align: 'auto' });
  }, [position, columns, rows]);
  const visible = rows.getVirtualItems();
  const scroll = rows.scrollOffset ?? 0;
  const viewport = rows.scrollRect?.height ?? 0;
  const first = (visible[0]?.index ?? 0) * columns;
  const tiles = files.slice(first, first + visible.length * columns);
  useLayoutEffect(() => prioritize([active?.index ?? -1, ...tiles.map((f) => f.index)]));
  return (
    <div
      className="ph-sheet"
      role="listbox"
      aria-label="Contact sheet"
      aria-multiselectable="true"
      ref={ref}
      tabIndex={0}
      aria-activedescendant={active && tiles.includes(active) ? id + active.index : undefined}
      onKeyDown={(event) => {
        if (event.altKey) return;
        const key = event.key.toLowerCase();
        if (event.ctrlKey || event.metaKey) {
          if (event.shiftKey || key !== 'a') return;
          selectAll();
        } else {
          const move: Record<string, number> = {
            arrowleft: -1,
            arrowright: 1,
            arrowup: -columns,
            arrowdown: columns,
            home: -files.length,
            end: files.length,
          };
          const delta = move[key];
          const patch = shortcut(key);
          if (typeof delta === 'number') {
            const next = files[Math.max(0, Math.min(files.length - 1, position + delta))];
            if (next) select(next, event.shiftKey);
          } else if (patch) apply(patch);
          else if (key === ' ' || key === 'enter' || key === 'f' || key === 'c') {
            if (!event.repeat) open(key === 'f' ? 'full' : key === 'c' ? 'compare' : 'view');
          } else return;
        }
        event.stopPropagation();
        event.preventDefault();
      }}
    >
      <div style={{ height: rows.getTotalSize(), position: 'relative' }}>
        {visible.map((row) => (
          <div
            className="ph-row"
            key={row.key}
            style={{
              top: row.start,
              height,
              gridTemplateColumns: 'repeat(' + columns + ',minmax(0,1fr))',
            }}
          >
            {files.slice(row.index * columns, (row.index + 1) * columns).map((file) => {
              const mark = marks?.get(file.key) ?? empty;
              return (
                <div
                  role="option"
                  id={id + file.index}
                  key={file.index}
                  aria-selected={selection.has(file.index)}
                  data-active={file === active}
                  className="ph-tile"
                  onClick={(e) => {
                    ref.current?.focus({ preventScroll: true });
                    select(file, e.shiftKey, e.ctrlKey || e.metaKey);
                  }}
                  onDoubleClick={() => open('view', file)}
                >
                  <div className="ph-image">
                    <Miniature
                      photo={file.jpeg ?? file}
                      snapshot={snapshot}
                      pixels={thumbnailPixels(size - 16)}
                      prefetch={row.end <= scroll || row.start >= scroll + viewport}
                    />
                    <span>
                      {file.format}
                      {file.jpeg ? ' + JPEG' : ''}
                    </span>
                    {mark.flag && <b className={mark.flag}>{mark.flag}</b>}
                  </div>
                  <div className="ph-name" title={file.entry.name}>
                    {file.entry.name}
                  </div>
                  <div className="ph-status" aria-label={mark.rating + ' stars ' + mark.color}>
                    <span>{'★'.repeat(mark.rating)}</span>
                    {'☆'.repeat(5 - mark.rating)}
                    {mark.color && <i title={mark.color} className={'ph-dot ' + mark.color} />}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
