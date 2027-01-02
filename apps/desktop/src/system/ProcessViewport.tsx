import {
  memo,
  useId,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Icon } from '@explorer/ui';
import { cellText, columns, type Column, type Filters, type Sort } from './process-columns';
import type { Process } from './process-model';
import type { ProcessMenu } from './ProcessActions';

type Props = {
  items: Process[];
  visible: Column[];
  sort: Sort;
  filters: Filters;
  order: (key: Column) => void;
  selection: Process | undefined;
  setMenu: (menu: ProcessMenu) => void;
  onSelect: (process: Process) => void;
  focusDetails: () => void;
};
const rowHeight = 38;
const headerHeight = 36;
const rowKey = (p: Process) => p.pid + ':' + (p.instanceId ?? 'snapshot');

// Keep virtual scroll updates local to the table. The filters, column chooser
// and process controls do not need to render as rows enter the viewport.
export function ProcessViewport({
  items,
  visible,
  sort,
  filters,
  order,
  selection,
  setMenu,
  onSelect,
  focusDetails,
}: Props) {
  const id = useId();
  const shown = useMemo(() => columns.filter(([key]) => visible.includes(key)), [visible]);
  const scroll = useRef<HTMLDivElement>(null);
  const pending = useRef<number | null>(null);
  const [focused, setFocused] = useState<string>();
  const getItemKey = useCallback((i: number) => rowKey(items[i]!), [items]);
  // Keep the header in the native table, outside the virtual body.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtual = useVirtualizer({
    count: items.length,
    estimateSize: () => rowHeight,
    getScrollElement: () => scroll.current,
    getItemKey,
    paddingStart: headerHeight,
    scrollPaddingStart: headerHeight,
    overscan: 5,
    useAnimationFrameWithResizeObserver: true,
  });
  const rows = virtual.getVirtualItems();
  const start = rows[0]?.index ?? 0;
  const end = (rows.at(-1)?.index ?? Math.min(items.length, 12) - 1) + 1;
  const mounted = items.slice(start, end);
  const active = mounted.some((p) => rowKey(p) === focused) ? focused : undefined;
  useLayoutEffect(() => {
    pending.current = null;
    if (scroll.current) scroll.current.scrollTop = 0;
  }, [filters, sort]);
  useLayoutEffect(() => {
    const target = pending.current;
    if (target == null) return;
    const button = scroll.current?.querySelector<HTMLButtonElement>(
      `[data-index="${target}"] button`,
    );
    if (button) {
      pending.current = null;
      button.focus({ preventScroll: true });
    }
  });
  const navigate = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
      const page = Math.max(
        1,
        Math.floor(((scroll.current?.clientHeight ?? 0) - headerHeight) / rowHeight),
      );
      const positions: Record<string, number> = {
        ArrowDown: index + 1,
        ArrowUp: index - 1,
        PageDown: index + page,
        PageUp: index - page,
        Home: 0,
        End: items.length - 1,
      };
      const next = positions[event.key];
      if (next == null || event.altKey || event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      const target = Math.max(0, Math.min(next, items.length - 1));
      virtual.scrollToIndex(target, { align: 'auto' });
      const button = scroll.current?.querySelector<HTMLButtonElement>(
        `[data-index="${target}"] button`,
      );
      if (button) button.focus({ preventScroll: true });
      else pending.current = target;
    },
    [items.length, virtual],
  );
  return (
    <div
      ref={scroll}
      className="process-scroll"
      tabIndex={0}
      role="region"
      aria-label="Scrollable processes"
      aria-describedby={id + '-keys'}
    >
      <span className="sr-only" id={id + '-keys'}>
        Use Up and Down to move through processes, Enter to inspect, Shift+F10 for actions and
        Escape to leave details.
      </span>
      <div style={{ minHeight: headerHeight + rowHeight * items.length }}>
        <table
          aria-label="System processes"
          aria-rowcount={items.length + 1}
          style={{ minWidth: shown.reduce((sum, [, , width]) => sum + width, 0) }}
        >
          <colgroup>
            {shown.map(([key, , width]) => (
              <col key={key} style={key === 'name' ? undefined : { width }} />
            ))}
          </colgroup>
          <thead>
            <tr aria-rowindex={1}>
              {shown.map(([key, label]) => (
                <th
                  key={key}
                  scope="col"
                  data-column={key}
                  aria-sort={sort.key === key ? sort.direction : undefined}
                >
                  <button type="button" onClick={() => order(key)}>
                    {label}
                    {sort.key === key && (
                      <Icon name={sort.direction === 'ascending' ? 'up' : 'down'} />
                    )}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {spacer(start)}
            {mounted.map((p, i) => (
              <ProcessRow
                key={rowKey(p)}
                process={p}
                index={start + i}
                pressed={p === selection}
                tabStop={active ? active === rowKey(p) : i === 0}
                id={id}
                shown={shown}
                setMenu={setMenu}
                setFocused={setFocused}
                navigate={navigate}
                onSelect={onSelect}
                focusDetails={focusDetails}
              />
            ))}
            {spacer(items.length - end)}
          </tbody>
        </table>
      </div>
    </div>
  );
}
function spacer(count: number) {
  return count > 0 ? (
    <tr aria-hidden="true" className="process-spacer">
      <td style={{ height: count * rowHeight, padding: 0, border: 0 }} />
    </tr>
  ) : null;
}

type RowProps = Pick<Props, 'onSelect' | 'focusDetails'> & {
  process: Process;
  index: number;
  pressed: boolean;
  tabStop: boolean;
  id: string;
  shown: readonly (typeof columns)[number][];
  setMenu: (menu: ProcessMenu) => void;
  setFocused: (key: string) => void;
  navigate: (event: KeyboardEvent<HTMLButtonElement>, index: number) => void;
};

// Adjacent virtual windows overlap. Reuse only unchanged rows, including
// their sample object, tab stop and handlers. A PID alone is not an identity.
const ProcessRow = memo(function ProcessRow({
  process: p,
  index,
  pressed,
  tabStop,
  id,
  shown,
  setMenu,
  setFocused,
  navigate,
  onSelect,
  focusDetails,
}: RowProps) {
  return (
    <tr
      aria-rowindex={index + 2}
      data-index={index}
      data-selected={pressed}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.querySelector('button')?.focus({ preventScroll: true });
        setMenu({ target: p, position: { x: e.clientX, y: e.clientY } });
      }}
    >
      {shown.map(([key]) => {
        const text = cellText(p, key);
        return (
          <td
            key={key}
            data-column={key}
            id={key === 'monitorOnlyReason' ? id + '-safety-' + index : undefined}
            title={text === '—' ? 'Unavailable' : text}
          >
            {key === 'name' ? (
              <button
                className="process-name-button"
                aria-label={`Inspect ${p.name}, PID ${p.pid}`}
                aria-pressed={pressed}
                tabIndex={tabStop ? 0 : -1}
                onFocus={() => setFocused(rowKey(p))}
                aria-describedby={
                  shown.some(([column]) => column === 'monitorOnlyReason')
                    ? id + '-safety-' + index
                    : undefined
                }
                aria-haspopup="menu"
                aria-keyshortcuts="Shift+F10"
                onKeyDown={(e) => {
                  if (e.altKey || e.metaKey || e.ctrlKey || e.nativeEvent.isComposing) return;
                  if (e.key !== 'ContextMenu' && !(e.shiftKey && e.key === 'F10'))
                    return navigate(e, index);
                  e.preventDefault();
                  e.stopPropagation();
                  const rect = e.currentTarget.getBoundingClientRect();
                  setMenu({
                    target: p,
                    position: { x: rect.left, y: rect.bottom },
                  });
                }}
                onClick={(event) => {
                  onSelect(p);
                  if (event.detail === 0) focusDetails();
                }}
              >
                <strong>{p.name}</strong>
              </button>
            ) : (
              text
            )}
          </td>
        );
      })}
    </tr>
  );
});
