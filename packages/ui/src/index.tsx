import { Icon, type IconName } from './Icon';
export { Icon } from './Icon';
export type { IconName } from './Icon';
export { Checkbox, Radio, Switch, Slider, Select } from './controls';
export { SegmentedControl, FilterChip, StatusBadge } from './choices';
export type { SegmentOption } from './choices';
import { useId, useRef, useState, useEffect, cloneElement, isValidElement } from 'react';
import type { ReactElement } from 'react';
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode, InputHTMLAttributes } from 'react';
import { PanelHandle } from './PanelHandle';
export { PanelHandle } from './PanelHandle';
export { AppearanceControls } from './appearance';
export { Menu, DropdownMenu, ContextMenu } from './menus';
export { VirtualizedGrid } from './VirtualizedGrid';
export function Button({
  variant = 'default',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'default' | 'primary' | 'danger' }) {
  return (
    <button
      type="button"
      {...props}
      onClick={(e) => {
        e.currentTarget.focus();
        props.onClick?.(e);
      }}
      data-variant={variant}
      className={`button ${props.className ?? ''}`}
    />
  );
}
export function IconButton({
  label,
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> & { label: string }) {
  return (
    <Button {...props} aria-label={label} className={`icon-button ${props.className ?? ''}`} />
  );
}
export function Toolbar({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      className="ui-toolbar"
      role="toolbar"
      aria-label={label}
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).matches('input, select')) return;
        const controls = [
          ...e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
        ];
        const index = controls.indexOf(document.activeElement as HTMLButtonElement);
        if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) && index >= 0) {
          e.preventDefault();
          controls[
            e.key === 'Home'
              ? 0
              : e.key === 'End'
                ? controls.length - 1
                : (index + (e.key === 'ArrowRight' ? 1 : controls.length - 1)) % controls.length
          ]?.focus();
        }
      }}
    >
      {children}
    </div>
  );
}
export function Dialog({
  open,
  title,
  children,
  actions,
  onClose,
}: {
  actions?: ReactNode;
  open: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const node = ref.current;
    if (!open || !node) return;
    const previous = document.activeElement as HTMLElement | null;
    node.showModal();
    return () => {
      node.close();
      previous?.focus();
    };
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="ui-dialog"
      aria-labelledby={id}
      onKeyDown={(e) => {
        if (e.key !== 'Tab') return;
        const controls = [
          ...e.currentTarget.querySelectorAll<HTMLElement>(
            'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]',
          ),
        ].filter((node) => node.getClientRects().length > 0);
        const first = controls[0];
        const last = controls.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <h2 id={id}>{title}</h2>
      {children}
      <footer>
        <Button onClick={onClose}>{actions ? 'Cancel' : 'Close'}</Button>
        {actions}
      </footer>
    </dialog>
  );
}
export function Sidebar({
  label,
  children,
  ...props
}: HTMLAttributes<HTMLElement> & { label: string }) {
  return (
    <aside {...props} className={`ui-sidebar ${props.className ?? ''}`} aria-label={label}>
      {children}
    </aside>
  );
}
export function TabList({
  id,
  label,
  items,
  value,
  onChange,
  panelId,
}: {
  id: string;
  label: string;
  items: readonly { id: string; label: string; icon?: IconName }[];
  value: string;
  onChange: (id: string) => void;
  panelId?: string;
}) {
  return (
    <div
      className="ui-tabs"
      role="tablist"
      aria-label={label}
      onKeyDown={(e) => {
        if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        const index = items.findIndex((item) => item.id === value);
        let next: number;
        if (e.key === 'ArrowRight') next = (index + 1) % items.length;
        else if (e.key === 'ArrowLeft') next = (index + items.length - 1) % items.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = items.length - 1;
        else return;
        e.preventDefault();
        const item = items[next];
        if (item) {
          onChange(item.id);
          document.getElementById(`${id}-tab-${item.id}`)?.focus();
        }
      }}
    >
      {items.map((item) => (
        <button
          key={item.id}
          id={`${id}-tab-${item.id}`}
          title={item.icon ? item.label : undefined}
          role="tab"
          aria-selected={value === item.id}
          aria-controls={panelId ?? `${id}-panel-${item.id}`}
          tabIndex={value === item.id ? 0 : -1}
          onClick={() => onChange(item.id)}
        >
          {item.icon && <Icon name={item.icon} />}
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function Tabs({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: { id: string; label: string; content: ReactNode }[];
  value: string;
  onChange: (id: string) => void;
}) {
  const id = useId();
  return (
    <>
      <TabList id={id} label={label} items={items} value={value} onChange={onChange} />
      {items.map((item) => (
        <div
          key={item.id}
          id={`${id}-panel-${item.id}`}
          role="tabpanel"
          aria-labelledby={`${id}-tab-${item.id}`}
          tabIndex={0}
          hidden={value !== item.id}
        >
          {item.content}
        </div>
      ))}
    </>
  );
}
export function SplitPanel({
  label,
  width,
  onResize,
  sidebar,
  children,
  min = 140,
  max = 360,
}: {
  label: string;
  width: number;
  onResize: (width: number) => void;
  sidebar: ReactNode;
  children: ReactNode;
  min?: number;
  max?: number;
}) {
  return (
    <div className="ui-split">
      <div className="ui-split-side" style={{ width }}>
        {sidebar}
      </div>
      <PanelHandle label={label} width={width} min={min} max={max} change={onResize} />
      <div>{children}</div>
    </div>
  );
}
export function DataTable<T>({
  label,
  rows,
  columns,
  rowKey,
}: {
  label: string;
  rows: T[];
  columns: {
    key: string;
    label: string;
    render: (row: T) => ReactNode;
    compare?: (a: T, b: T) => number;
  }[];
  rowKey: (row: T) => string;
}) {
  const [sort, setSort] = useState<{ key: string; descending: boolean } | null>(null);
  const comparator = columns.find((c) => c.key === sort?.key)?.compare;
  const sorted = comparator
    ? [...rows].sort((a, b) => comparator(a, b) * (sort?.descending ? -1 : 1))
    : rows;
  return (
    <table className="ui-table">
      <caption className="sr-only">{label}</caption>
      <thead>
        <tr>
          {columns.map((c) => (
            <th
              key={c.key}
              scope="col"
              aria-sort={
                sort?.key === c.key ? (sort.descending ? 'descending' : 'ascending') : undefined
              }
            >
              {c.compare ? (
                <Button
                  onClick={() =>
                    setSort({ key: c.key, descending: sort?.key === c.key && !sort.descending })
                  }
                >
                  {c.label}
                </Button>
              ) : (
                c.label
              )}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {sorted.map((row) => (
          <tr key={rowKey(row)}>
            {columns.map((c) => (
              <td key={c.key}>{c.render(row)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
export function Breadcrumbs({ items }: { items: { label: string; onClick: () => void }[] }) {
  return (
    <nav className="ui-breadcrumbs" aria-label="Breadcrumb">
      {items.map((item, i) => (
        <span key={i}>
          {i > 0 && <span aria-hidden="true"> / </span>}
          <Button aria-current={i === items.length - 1 ? 'page' : undefined} onClick={item.onClick}>
            {item.label}
          </Button>
        </span>
      ))}
    </nav>
  );
}
export function SearchField({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="ui-search">
      <Icon name="search" />
      <input {...props} type="search" aria-label={label} />
    </label>
  );
}
export function ProgressIndicator({ label, value }: { label: string; value?: number }) {
  return (
    <div className="ui-progress">
      <span>{label}</span>
      <progress aria-label={label} max={100} value={value} />
    </div>
  );
}
export function Tooltip({ text, children }: { text: string; children: ReactNode }) {
  const id = useId();
  const [dismissed, setDismissed] = useState(false);
  return (
    <span
      className="ui-tooltip-wrap"
      data-dismissed={dismissed}
      onMouseEnter={() => setDismissed(false)}
      onFocus={() => setDismissed(false)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setDismissed(true);
      }}
    >
      {isValidElement(children)
        ? cloneElement(children as ReactElement<{ 'aria-describedby'?: string }>, {
            'aria-describedby': id,
          })
        : children}
      <span className="ui-tooltip" id={id} role="tooltip">
        {text}
      </span>
    </span>
  );
}
export function Notification({
  children,
  onDismiss,
  tone = 'info',
}: {
  children: ReactNode;
  onDismiss: () => void;
  tone?: 'info' | 'error';
}) {
  return (
    <div className="ui-notice" data-tone={tone} role={tone === 'error' ? 'alert' : 'status'}>
      {children}
      <IconButton label="Dismiss notification" onClick={onDismiss}>
        <Icon name="close" />
      </IconButton>
    </div>
  );
}
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="ui-state">
      <h2>{title}</h2>
      <p>{children}</p>
      {action}
    </section>
  );
}
export function ErrorState({
  title,
  children,
  onRetry,
}: {
  title: string;
  children: ReactNode;
  onRetry: () => void;
}) {
  return (
    <section className="ui-state" data-error="true" role="alert">
      <h2>{title}</h2>
      <p>{children}</p>
      <Button onClick={onRetry}>Retry</Button>
    </section>
  );
}
export function StatusCard({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="status-card">
      <h2>{label}</h2>
      {children}
    </section>
  );
}
export { TrendChart, MetricBars } from './charts';
export type { ChartPoint, ChartSeries, ChartBar, ChartTone } from './charts';
