import { useEffect, useRef, useState, useLayoutEffect, useId } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Icon } from '@explorer/ui';
import { FileVisual } from './FileVisual';
import { fileExtension, thumbnailBadge, thumbnailPixels } from './media-formats';
import type { FileItem } from './demo-data';
export type FileView = 'details' | 'list' | 'grid' | 'gallery' | 'columns' | 'compact';
import { isSelected } from './selection';
import type { Selection } from './selection';
import type { ContextPoint } from './FileContextMenu';
export function FileCanvas({
  filmstrip = false,
  initialScroll = 0,
  onScrollPosition,
  count,
  getFile,
  view,
  selection,
  select,
  thumbnailSize,
  onOpen,
  onSort,
  sort,
  descending,
  configuredColumns,
  onColumnsChange,
  onRange,
  onSelectAll,
  onPreview,
  onContext,
  onFocusIndex,
}: {
  filmstrip?: boolean;
  initialScroll?: number;
  onScrollPosition?: (offset: number) => void;
  configuredColumns?: string[];
  onColumnsChange?: (columns: string[]) => void;
  onRange?: (start: number, end: number) => void;
  onPreview?: () => void;
  onContext?: (index: number, point: ContextPoint) => void;
  onFocusIndex?: (index: number) => void;
  onSelectAll?: () => void;
  count: number;
  getFile: (i: number) => FileItem;
  view: FileView;
  selection: Selection;
  select: (i: number, shift?: boolean, toggle?: boolean) => void;
  thumbnailSize: number;
  onOpen: (file: FileItem) => void;
  onSort: (key: string) => void;
  sort: string;
  descending: boolean;
}) {
  const gridId = useId();
  const parent = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 700, height: 500 });
  const [rowHeight, setRowHeight] = useState(30);
  const [columnOrder, setColumnOrder] = useState(['name', 'kind', 'modified', 'size']);
  const [widths, setWidths] = useState<Record<string, number>>({
    kind: 115,
    modified: configuredColumns ? 170 : 135,
    size: 80,
  });
  useEffect(() => {
    const node = parent.current;
    if (!node) return;
    let frame = 0;
    const resize = () => {
      const width = node.clientWidth,
        height = node.clientHeight;
      setSize((previous) =>
        previous.width === width && previous.height === height ? previous : { width, height },
      );
    };
    resize();
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(resize);
    });
    observer.observe(node);
    const density = new MutationObserver(() =>
      setRowHeight(
        parseInt(getComputedStyle(document.documentElement).getPropertyValue('--row-height')) || 30,
      ),
    );
    density.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-density'],
    });
    setRowHeight(
      parseInt(getComputedStyle(document.documentElement).getPropertyValue('--row-height')) || 30,
    );
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      density.disconnect();
    };
  }, []);
  const grid = view === 'grid' || view === 'gallery';
  const strip = view === 'gallery' && filmstrip;
  const columns = grid && !strip ? Math.max(1, Math.floor(size.width / thumbnailSize)) : 1;
  const tileHeight = Math.round(thumbnailSize * 0.6) + 49;
  const stripWidth = Math.round(thumbnailSize * 0.68);
  const itemExtent = strip
    ? stripWidth
    : grid
      ? view === 'gallery'
        ? Math.min(tileHeight, Math.max(120, size.height))
        : tileHeight
      : view === 'compact'
        ? 22
        : rowHeight;
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    horizontal: strip,
    count: Math.ceil(count / columns),
    getScrollElement: () => parent.current,
    estimateSize: () => itemExtent,
    useAnimationFrameWithResizeObserver: true,
    overscan: 3,
    initialOffset: initialScroll,
  });
  useLayoutEffect(() => virtualizer.measure(), [itemExtent, columns, virtualizer]);
  const previousFocus = useRef(selection.focus);
  const previousStrip = useRef(strip);
  useLayoutEffect(() => {
    if (
      (previousStrip.current !== strip || previousFocus.current !== selection.focus) &&
      selection.focus < count &&
      onPreview
    )
      virtualizer.scrollToIndex(Math.floor(selection.focus / columns), { align: 'auto' });
    previousStrip.current = strip;
    previousFocus.current = selection.focus;
  }, [strip, selection.focus, columns, virtualizer, count, onPreview]);
  const visibleColumns = (configuredColumns ?? columnOrder).filter(
    (key) =>
      (!['list', 'compact', 'columns'].includes(view) &&
        (size.width >= (configuredColumns ? 570 : 650) || key !== 'modified') &&
        (size.width >= (configuredColumns ? 420 : 470) || key !== 'kind')) ||
      key === 'name',
  );
  const template = visibleColumns
    .map((key) => (key === 'name' ? 'minmax(150px, 1fr)' : `${widths[key] ?? 120}px`))
    .join(' ');
  const minimumWidth = grid
    ? undefined
    : visibleColumns.reduce((n, key) => n + (key === 'name' ? 150 : (widths[key] ?? 120)), 0);
  const labels: Record<string, string> = {
    name: 'Name',
    kind: configuredColumns ? 'Type' : 'Kind',
    created: 'Date created',
    extension: 'Extension',
    permissions: 'Permissions',
    tag: 'Tags',
    rating: 'Rating',
    modified: 'Date modified',
    size: 'Size',
  };
  const moveColumn = (key: string, target: string) => {
    const old = configuredColumns ?? columnOrder;
    const a = old.indexOf(key),
      b = old.indexOf(target);
    if (a < 0 || b < 0) return;
    const next = old.filter((k) => k !== key);
    next.splice(b, 0, key);
    if (onColumnsChange) onColumnsChange(next);
    else setColumnOrder(next);
  };
  const rows = virtualizer.getVirtualItems();
  const viewStart = virtualizer.scrollOffset ?? initialScroll;
  const pixels = thumbnailPixels(thumbnailSize - 12);
  const first = (rows[0]?.index ?? 0) * columns;
  const last = Math.min(count - 1, ((rows.at(-1)?.index ?? 0) + 1) * columns - 1);
  useEffect(() => {
    onRange?.(first, last);
  }, [first, last, onRange]);
  const activeVisible = rows.some(
    (r) => selection.focus >= r.index * columns && selection.focus < (r.index + 1) * columns,
  );
  return (
    <div
      className={`file-canvas ${grid ? 'thumbnail-canvas' : 'details-canvas'}`}
      data-filmstrip={strip || undefined}
      ref={parent}
      onScroll={(event) =>
        onScrollPosition?.(strip ? event.currentTarget.scrollLeft : event.currentTarget.scrollTop)
      }
      tabIndex={0}
      role="grid"
      aria-label="Files"
      aria-rowcount={Math.ceil(count / columns) + (grid ? 0 : 1)}
      aria-colcount={grid ? columns : visibleColumns.length}
      aria-multiselectable="true"
      aria-activedescendant={activeVisible ? `${gridId}-file-row-${selection.focus}` : undefined}
      onPointerDown={(e) => {
        delete e.currentTarget.dataset.keyboard;
      }}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget || e.nativeEvent.isComposing || (e.ctrlKey && e.altKey))
          return;
        // WebKit may keep pointer focus styling after Shift+Arrow extends a range.
        e.currentTarget.dataset.keyboard = 'true';
        if (!e.shiftKey && !e.altKey && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') {
          e.preventDefault();
          onSelectAll?.();
          return;
        }
        if (onContext && count && (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10'))) {
          e.preventDefault();
          e.stopPropagation();
          const row = document.getElementById(`${gridId}-file-row-${selection.focus}`);
          const rect = (row ?? e.currentTarget).getBoundingClientRect();
          onContext(selection.focus, {
            x: rect.left + 12,
            y: Math.min(rect.bottom, innerHeight - 8),
          });
          return;
        }
        let next = selection.focus;
        const step = grid ? columns : 1;
        if (e.key === 'ArrowDown') next += step;
        else if (e.key === 'ArrowUp') next -= step;
        else if (e.key === 'ArrowRight' && grid) next++;
        else if (e.key === 'ArrowLeft' && grid) next--;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = count - 1;
        else if (e.key === 'PageDown')
          next += step * Math.max(1, Math.floor((strip ? size.width : size.height) / itemExtent));
        else if (e.key === 'PageUp')
          next -= step * Math.max(1, Math.floor((strip ? size.width : size.height) / itemExtent));
        else if (e.key === 'Enter') {
          if (count) onOpen(getFile(selection.focus));
          return;
        } else if (e.key === ' ') {
          e.preventDefault();
          if (onPreview && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
            if (!e.repeat) onPreview();
          } else select(next, false, true);
          return;
        } else return;
        e.preventDefault();
        if (!count) return;
        next = Math.max(0, Math.min(count - 1, next));
        if (!e.shiftKey && (e.ctrlKey || e.metaKey) && onFocusIndex) onFocusIndex(next);
        else select(next, e.shiftKey, e.ctrlKey || e.metaKey);
        virtualizer.scrollToIndex(Math.floor(next / columns), { align: 'auto' });
      }}
    >
      {!grid && (
        <div
          className="file-column-header"
          role="row"
          style={{ gridTemplateColumns: template, minWidth: minimumWidth }}
        >
          {visibleColumns.map((key) => (
            <div
              key={key}
              role="columnheader"
              aria-label={labels[key]}
              aria-sort={sort === key ? (descending ? 'descending' : 'ascending') : 'none'}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('application/x-explorer-column', key);
              }}
              onDragOver={(e) => {
                if (e.dataTransfer.types.includes('application/x-explorer-column')) {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                }
              }}
              onDrop={(e) => {
                if (!e.dataTransfer.types.includes('application/x-explorer-column')) return;
                e.preventDefault();
                e.stopPropagation();
                moveColumn(e.dataTransfer.getData('application/x-explorer-column'), key);
              }}
            >
              <button
                disabled={key === 'tag' || key === 'rating'}
                onClick={() => onSort(key)}
                onKeyDown={(e) => {
                  if (
                    e.altKey &&
                    !e.ctrlKey &&
                    !e.metaKey &&
                    (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
                  ) {
                    e.preventDefault();
                    e.stopPropagation();
                    const target = (configuredColumns ?? columnOrder)[
                      (configuredColumns ?? columnOrder).indexOf(key) +
                        (e.key === 'ArrowRight' ? 1 : -1)
                    ];
                    if (target) moveColumn(key, target);
                  }
                }}
              >
                {labels[key]}
                {sort === key && <Icon name={descending ? 'down' : 'up'} />}
              </button>
              {key !== 'name' && (
                <span
                  className="column-resizer"
                  role="separator"
                  aria-label={`Resize ${labels[key]} column`}
                  aria-orientation="vertical"
                  aria-valuenow={widths[key] ?? 120}
                  aria-valuemin={60}
                  aria-valuemax={240}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                      e.preventDefault();
                      setWidths((w) => ({
                        ...w,
                        [key]: Math.max(
                          60,
                          Math.min(240, (w[key] ?? 120) + (e.key === 'ArrowRight' ? 10 : -10)),
                        ),
                      }));
                    }
                  }}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    e.currentTarget.dataset.start = `${e.clientX},${widths[key] ?? 120}`;
                  }}
                  onPointerMove={(e) => {
                    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                    const [x, w] = e.currentTarget.dataset.start!.split(',').map(Number);
                    setWidths((old) => ({
                      ...old,
                      [key]: Math.max(60, Math.min(240, w! + e.clientX - x!)),
                    }));
                  }}
                  onPointerUp={(e) => e.currentTarget.releasePointerCapture(e.pointerId)}
                />
              )}
            </div>
          ))}
        </div>
      )}
      <div
        role="rowgroup"
        style={{
          height: strip ? '100%' : virtualizer.getTotalSize(),
          width: strip ? virtualizer.getTotalSize() : undefined,
          position: 'relative',
          minWidth: minimumWidth,
        }}
      >
        {rows.map((row) => (
          <div
            key={row.key}
            className="file-virtual-row"
            role={grid ? 'row' : 'presentation'}
            aria-rowindex={grid ? row.index + 1 : undefined}
            style={{
              position: 'absolute',
              left: strip ? row.start : undefined,
              top: strip ? 0 : row.start,
              width: strip ? row.size : '100%',
              height: strip ? '100%' : row.size,
              display: grid ? 'grid' : 'block',
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: Math.min(columns, count - row.index * columns) }, (_, col) => {
              const i = row.index * columns + col;
              const file = getFile(i);
              return (
                <div
                  key={i}
                  id={`${gridId}-file-row-${i}`}
                  title={file.name}
                  data-file-index={i}
                  data-grid-focus={i === selection.focus || undefined}
                  role={grid ? 'gridcell' : 'row'}
                  aria-rowindex={grid ? undefined : i + 2}
                  aria-colindex={grid ? col + 1 : undefined}
                  aria-selected={isSelected(selection, i)}
                  className={grid ? 'thumbnail-item' : 'file-detail-row'}
                  style={grid ? undefined : { gridTemplateColumns: template }}
                  onClick={(e) => {
                    if (e.button !== 0 || (e.ctrlKey && /Mac/.test(navigator.platform))) return;
                    parent.current?.focus();
                    select(i, e.shiftKey, e.metaKey || e.ctrlKey);
                  }}
                  onContextMenu={
                    onContext
                      ? (event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          parent.current?.focus();
                          onContext(i, { x: event.clientX, y: event.clientY });
                        }
                      : undefined
                  }
                  onDoubleClick={() => onOpen(file)}
                >
                  {grid ? (
                    <>
                      <div className="thumbnail-image">
                        <FileVisual
                          file={file}
                          thumbnail
                          pixels={pixels}
                          prefetch={
                            row.end <= viewStart ||
                            row.start >= viewStart + (strip ? size.width : size.height)
                          }
                        />
                        {thumbnailBadge(fileExtension(file.name, file.extension)) && (
                          <span className="raw-label">
                            {thumbnailBadge(fileExtension(file.name, file.extension))}
                          </span>
                        )}
                      </div>
                      <div className="thumbnail-name">{file.name}</div>
                      {view === 'gallery' || file.rating || file.tag ? (
                        <div className="thumbnail-meta">
                          {file.rating ? (
                            <span className="rating" aria-label={`${file.rating} stars`}>
                              {Array.from({ length: file.rating }, (_, n) => (
                                <Icon key={n} name="star" />
                              ))}
                            </span>
                          ) : (
                            file.kind
                          )}
                          <span>{file.size}</span>
                        </div>
                      ) : null}
                    </>
                  ) : (
                    visibleColumns.map((key) => (
                      <div role="gridcell" key={key} className={`file-cell cell-${key}`}>
                        {key === 'name' ? (
                          <>
                            <FileVisual file={file} />
                            <span>
                              {file.group && <small>{file.group} · </small>}
                              {file.name}
                            </span>
                            {file.tag && <span className="file-tag">{file.tag}</span>}
                          </>
                        ) : key === 'size' ? (
                          file.size
                        ) : key === 'kind' ? (
                          file.kind
                        ) : key === 'modified' ? (
                          file.modified
                        ) : key === 'rating' ? (
                          (file.rating ?? '—')
                        ) : key === 'tag' ? (
                          (file.tag ?? '—')
                        ) : (
                          (file[key as 'created' | 'extension' | 'permissions'] ?? '—')
                        )}
                      </div>
                    ))
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
