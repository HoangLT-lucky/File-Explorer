import { ActivityState } from './ActivityState';
import { activityShortcut, escapePanel } from '../shell/activity-keys';
import { useId, useMemo, useRef, useState } from 'react';
import { ProcessViewport } from './ProcessViewport';
import { Button, Icon, SearchField } from '@explorer/ui';
import type { ProcessInventory } from './ProcessTable';
import { monitorReasons, quitReviewKey, type Process } from './process-model';
import {
  columns,
  defaultColumns,
  defaultSort,
  emptyFilters,
  initialSort,
  processRows,
  statuses,
  type Column,
  type Filters,
} from './process-columns';
import { ProcessActions, type ProcessMenu } from './ProcessActions';
import './process-monitor.css';

type Props = {
  inventory: ProcessInventory | undefined;
  selected: Process | undefined;
  onSelect: (process: Process) => void;
  sampling: boolean;
  onSample: () => void;
  focusDetails: () => void;
};
function current(rows: Process[], target?: Process) {
  if (!target) return;
  return rows.find(
    (p) =>
      p === target ||
      (target.instanceId && p.pid === target.pid && p.instanceId === target.instanceId),
  );
}

export function ProcessMonitor({
  inventory,
  selected,
  onSelect,
  sampling,
  onSample,
  focusDetails,
}: Props) {
  const id = useId();
  const monitorRoot = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<ProcessMenu>();
  const [filters, setFilters] = useState(emptyFilters);
  const [sort, setSort] = useState(defaultSort);
  const [visible, setVisible] = useState(defaultColumns);
  const [choosing, setChoosing] = useState(false);
  const canReview = useMemo(() => inventory?.processes.some(quitReviewKey), [inventory]);
  const items = useMemo(
    () => (inventory ? processRows(inventory.processes, filters, sort) : []),
    [inventory, filters, sort],
  );
  // Reconcile by instance, never by virtual row position or PID alone.
  const selection = current(items, selected);
  const target = current(items, menu?.target);
  if (
    menu &&
    (!target ||
      menu.target.appKey !== target.appKey ||
      quitReviewKey(menu.target) !== quitReviewKey(target) ||
      (menu.anchor && target !== selection))
  )
    setMenu(undefined);
  const update = (change: Partial<Filters>) => setFilters((old) => ({ ...old, ...change }));
  function order(key: Column) {
    setSort((previous) =>
      previous.key === key
        ? { key, direction: previous.direction === 'ascending' ? 'descending' : 'ascending' }
        : initialSort(key),
    );
  }
  function toggle(key: Column) {
    if (visible.includes(key)) {
      setVisible(visible.filter((k) => k !== key));
      if (sort.key === key) setSort(initialSort('name'));
    } else setVisible([...visible, key]);
  }
  if (inventory && !inventory.supported)
    return (
      <ActivityState
        kind="unavailable"
        title="Process metrics are not available on this platform."
        detail="Open Overview to review available system readings."
      />
    );
  return (
    <div className="process-table process-monitor" ref={monitorRoot}>
      <div className="system-toolbar">
        <SearchField
          aria-keyshortcuts={activityShortcut('F')}
          label="Filter processes"
          placeholder="Process, application or PID"
          value={filters.query}
          onChange={(event) => update({ query: event.target.value })}
        />
        <select
          aria-label="Filter by process status"
          value={filters.status}
          onChange={(e) => update({ status: e.target.value })}
        >
          <option value="">All statuses</option>
          {Object.entries(statuses).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
          <option value="unknown">Unavailable</option>
        </select>
        <select
          aria-label="Filter by safety reason"
          value={filters.reason}
          onChange={(e) => update({ reason: e.target.value })}
        >
          <option value="">All safety reasons</option>
          <option value="creative">Photo and video apps</option>
          <option value="protected">Protected processes</option>
          <option value="quitReview">Quit review available</option>
          {Object.entries(monitorReasons).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <label className="process-check">
          <input
            type="checkbox"
            checked={filters.linkedOnly}
            onChange={(e) => update({ linkedOnly: e.target.checked })}
          />{' '}
          Matched apps only
        </label>
        <Button
          data-columns=""
          aria-controls={choosing ? id + '-columns' : undefined}
          aria-expanded={choosing}
          onClick={() => setChoosing(!choosing)}
        >
          <Icon name="columns" /> Columns
        </Button>
      </div>
      {choosing && (
        <fieldset
          id={id + '-columns'}
          className="process-columns"
          onKeyDown={(event) =>
            escapePanel(event, () => {
              setChoosing(false);
              monitorRoot.current?.querySelector<HTMLElement>('[data-columns]')?.focus();
            })
          }
        >
          <legend>Visible columns</legend>
          {columns.map(([key, label]) => (
            <label key={key} className="process-check">
              <input
                type="checkbox"
                checked={visible.includes(key)}
                disabled={key === 'name'}
                onChange={() => toggle(key)}
              />
              {label}
            </label>
          ))}
          <Button
            onClick={() => {
              setVisible(defaultColumns);
              setSort(defaultSort);
            }}
          >
            Reset columns and sort
          </Button>
        </fieldset>
      )}
      <div className="process-summary">
        {inventory && (
          <span>
            {items.length.toLocaleString()} of {inventory.processes.length.toLocaleString()}{' '}
            {inventory.processes.length === 1 ? 'process' : 'processes'}
            {!inventory.complete && ' · Partial sample'}
            {inventory.unavailable > 0 && ` · ${inventory.unavailable} inaccessible or exited`}
          </span>
        )}
        {Object.values(filters).some(Boolean) && (
          <Button
            onClick={() => {
              setFilters(emptyFilters);
              monitorRoot.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
            }}
          >
            Clear filters
          </Button>
        )}
        <ProcessActions
          selected={selection}
          sampling={sampling}
          onSample={onSample}
          menu={menu && target ? { ...menu, target } : undefined}
          setMenu={setMenu}
          onInspect={(p) => {
            onSelect(p);
            focusDetails();
          }}
        />
        {inventory && (
          <span>
            <Icon name="lock" /> {canReview ? 'Quit requires review' : 'Monitor only'}
          </span>
        )}
      </div>
      {items.length ? (
        <ProcessViewport
          items={items}
          visible={visible}
          sort={sort}
          filters={filters}
          order={order}
          selection={selection}
          setMenu={setMenu}
          onSelect={onSelect}
          focusDetails={focusDetails}
        />
      ) : (
        inventory && (
          <ActivityState
            title={
              inventory.processes.length
                ? 'No matching processes.'
                : inventory.complete
                  ? 'No processes were reported.'
                  : 'No accessible processes in this sample.'
            }
            detail={
              inventory.processes.length
                ? 'Clear filters to see the sampled processes.'
                : inventory.complete
                  ? 'Use Sample now to check again.'
                  : 'This sample is incomplete. Processes may have exited or been inaccessible.'
            }
          />
        )
      )}
      <p className="system-footnote">
        100% CPU equals one logical core. Resident RAM can include shared pages. Disk rates measure
        process I/O. A dash means unavailable.
      </p>
    </div>
  );
}
