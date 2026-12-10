import { useEffect, useRef, useState, useLayoutEffect, useId } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Icon } from '@explorer/ui';
import { FileVisual } from './FileVisual';
import type { FileItem } from './demo-data';
export type FileView = 'details' | 'list' | 'grid' | 'gallery' | 'columns';
import { isSelected } from './selection';
import type { Selection } from './selection';
export function FileCanvas({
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
}: {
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
    modified: 135,
    size: 80,
  });
  useEffect(() => {
    const node = parent.current;
    if (!node) return;
    const observer = new ResizeObserver(() =>
      setSize({ width: node.clientWidth, height: node.clientHeight }),
    );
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
      observer.disconnect();
      density.disconnect();
    };
  }, []);
  const grid = view === 'grid';
  const columns = grid ? Math.max(1, Math.floor(size.width / thumbnailSize)) : 1;
  const itemHeight = grid ? thumbnailSize * 0.76 + 63 : rowHeight;
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: Math.ceil(count / columns),
    getScrollElement: () => parent.current,
    estimateSize: () => itemHeight,
    overscan: 3,
  });
  useLayoutEffect(() => virtualizer.measure(), [itemHeight, columns, virtualizer]);
  const visibleColumns = columnOrder.filter(
    (key) =>
      (view !== 'list' &&
        (size.width >= 650 || key !== 'modified') &&
        (size.width >= 470 || key !== 'kind')) ||
      key === 'name',
  );
  const template = visibleColumns
    .map((key) => (key === 'name' ? 'minmax(150px, 1fr)' : `${widths[key]}px`))
    .join(' ');
  const labels: Record<string, string> = {
    name: 'Name',
    kind: 'Kind',
    modified: 'Date modified',
    size: 'Size',
  };
  const moveColumn = (key: string, target: string) =>
    setColumnOrder((old) => {
      const a = old.indexOf(key),
        b = old.indexOf(target);
      if (a < 0 || b < 0) return old;
      const next = old.filter((k) => k !== key);
      next.splice(b, 0, key);
      return next;
    });
  const rows = virtualizer.getVirtualItems();
  const activeVisible = rows.some(
    (r) => selection.focus >= r.index * columns && selection.focus < (r.index + 1) * columns,
  );
  return (
    <div
      className={`file-canvas ${grid ? 'thumbnail-canvas' : 'details-canvas'}`}
      ref={parent}
      tabIndex={0}
      role="grid"
      aria-label="Files"
      aria-rowcount={Math.ceil(count / columns) + (grid ? 0 : 1)}
      aria-colcount={grid ? columns : visibleColumns.length}
      aria-multiselectable="true"
      aria-activedescendant={activeVisible ? `${gridId}-file-row-${selection.focus}` : undefined}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        let next = selection.focus;
        const step = grid ? columns : 1;
        if (e.key === 'ArrowDown') next += step;
        else if (e.key === 'ArrowUp') next -= step;
        else if (e.key === 'ArrowRight' && grid) next++;
        else if (e.key === 'ArrowLeft' && grid) next--;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = count - 1;
        else if (e.key === 'PageDown')
          next += step * Math.max(1, Math.floor(size.height / itemHeight));
        else if (e.key === 'PageUp')
          next -= step * Math.max(1, Math.floor(size.height / itemHeight));
        else if (e.key === 'Enter') {
          if (count) onOpen(getFile(selection.focus));
          return;
        } else if (e.key === ' ') {
          e.preventDefault();
          select(next, false, true);
          return;
        } else return;
        e.preventDefault();
        if (!count) return;
        next = Math.max(0, Math.min(count - 1, next));
        select(next, e.shiftKey, e.ctrlKey || e.metaKey);
        virtualizer.scrollToIndex(Math.floor(next / columns), { align: 'auto' });
      }}
    >
      {!grid && (
        <div className="file-column-header" role="row" style={{ gridTemplateColumns: template }}>
          {visibleColumns.map((key) => (
            <div
              key={key}
              role="columnheader"
              aria-label={labels[key]}
              aria-sort={sort === key ? (descending ? 'descending' : 'ascending') : 'none'}
              draggable
              onDragStart={(e) => e.dataTransfer.setData('application/x-explorer-column', key)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                moveColumn(e.dataTransfer.getData('application/x-explorer-column'), key);
              }}
            >
              <button
                onClick={() => onSort(key)}
                onKeyDown={(e) => {
                  if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
                    e.preventDefault();
                    const target =
                      columnOrder[columnOrder.indexOf(key) + (e.key === 'ArrowRight' ? 1 : -1)];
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
                  aria-valuenow={widths[key]}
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
                          Math.min(240, w[key]! + (e.key === 'ArrowRight' ? 10 : -10)),
                        ),
                      }));
                    }
                  }}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    e.currentTarget.dataset.start = `${e.clientX},${widths[key]}`;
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
      <div role="rowgroup" style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
        {rows.map((row) => (
          <div
            key={row.key}
            className="file-virtual-row"
            role={grid ? 'row' : 'presentation'}
            aria-rowindex={grid ? row.index + 1 : undefined}
            style={{
              position: 'absolute',
              top: row.start,
              width: '100%',
              height: row.size,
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
                  data-file-index={i}
                  role={grid ? 'gridcell' : 'row'}
                  aria-rowindex={grid ? undefined : i + 2}
                  aria-colindex={grid ? col + 1 : undefined}
                  aria-selected={isSelected(selection, i)}
                  className={grid ? 'thumbnail-item' : 'file-detail-row'}
                  style={grid ? undefined : { gridTemplateColumns: template }}
                  onClick={(e) => {
                    parent.current?.focus();
                    select(i, e.shiftKey, e.metaKey || e.ctrlKey);
                  }}
                  onDoubleClick={() => onOpen(file)}
                >
                  {grid ? (
                    <>
                      <div className="thumbnail-image">
                        <FileVisual file={file} thumbnail />
                        {file.kind === 'RAW image' && <span className="raw-label">RAW</span>}
                      </div>
                      <div className="thumbnail-name">{file.name}</div>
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
                    </>
                  ) : (
                    visibleColumns.map((key) => (
                      <div role="gridcell" key={key} className={`file-cell cell-${key}`}>
                        {key === 'name' ? (
                          <>
                            <FileVisual file={file} />
                            <span>{file.name}</span>
                            {file.tag && <span className="file-tag">{file.tag}</span>}
                          </>
                        ) : key === 'size' ? (
                          file.size
                        ) : key === 'kind' ? (
                          file.kind
                        ) : (
                          file.modified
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
