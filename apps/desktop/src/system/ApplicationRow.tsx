import { useId } from 'react';
import { Icon } from '@explorer/ui';
import type { SystemInventoryView } from '@explorer/contracts';
import { formatBytes } from '../features/file-format';
import { ApplicationIcon } from './ApplicationIcon';
import { ProcessTable, type ProcessInventory } from './ProcessTable';
import type { AppObservation, Field } from './application-model';

type Application = Extract<
  SystemInventoryView,
  { kind: 'applications' }
>['data']['applications'][number];

export function ApplicationRow({
  app,
  field,
  inventory,
  group,
  selected,
  expanded,
  onSelect,
  onExpand,
}: {
  app: Application;
  field: Field;
  inventory: ProcessInventory | undefined;
  group: AppObservation | undefined;
  selected: boolean;
  expanded: boolean;
  onSelect: (keyboard: boolean) => void;
  onExpand: () => void;
}) {
  const id = useId();
  const metric = group?.metrics[field];
  const total = metric?.total;
  const value =
    total == null
      ? '—'
      : field === 'cpuPercent'
        ? total.toFixed(1) + '%'
        : formatBytes(String(Math.round(total))) + (field === 'residentBytes' ? '' : '/s');
  return (
    <div className="application-group">
      <div className="application-group-heading">
        {group && (
          <button
            type="button"
            className="application-disclosure"
            aria-label={`Matched processes for ${app.name}`}
            title={expanded ? 'Hide matched processes' : 'Show matched processes'}
            aria-expanded={expanded}
            aria-controls={expanded ? id : undefined}
            onClick={onExpand}
          >
            <Icon name={expanded ? 'down' : 'forward'} />
          </button>
        )}
        <button
          type="button"
          className="system-app-row"
          aria-pressed={selected}
          onClick={(event) => onSelect(event.detail === 0)}
        >
          <ApplicationIcon appKey={app.key} />
          <span className="system-app-name">
            <strong>{app.name}</strong>
            <small title={app.location}>{app.location}</small>
          </span>
          <span className="system-scope">{app.scope}</span>
          {inventory?.supported && (
            <span className="application-row-activity">
              <strong>{value}</strong>
              <small>
                {!group
                  ? 'Not observed'
                  : metric && metric.known < group.count
                    ? `${metric.known} of ${group.count} reporting`
                    : group.count === 1
                      ? '1 process'
                      : group.count + ' processes'}
              </small>
            </span>
          )}
        </button>
      </div>
      {expanded && group && inventory && (
        <div
          id={id}
          role="region"
          aria-label={`Processes in ${app.name}`}
          className="application-members"
        >
          <ProcessTable inventory={inventory} appKey={app.key} showRates />
        </div>
      )}
    </div>
  );
}
