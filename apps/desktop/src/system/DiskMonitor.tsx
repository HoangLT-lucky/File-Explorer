import { useMemo, type Ref } from 'react';
import { Button, Icon, TrendChart, type ChartPoint } from '@explorer/ui';
import { VolumeChoices } from '../features/VolumeChoices';
import { displayPath, formatBytes } from '../features/file-format';
import { processKey } from './disk-model';
import { numberValue } from './monitor-model';
import type { DiskView } from './useDiskMonitor';

const rate = (value: number | null) =>
  value == null ? 'Unavailable' : formatBytes(String(Math.round(value))) + '/s';

function DiskCapacity({
  source,
  hasDevices,
}: {
  source: Extract<DiskView['source'], { kind: 'volume' }>;
  hasDevices: boolean;
}) {
  const { volume, apfs, capacity } = source;
  return (
    <>
      <div className="monitor-caption disk-mount">
        Logical volume · {volume.filesystem || 'Unknown filesystem'} · {displayPath(volume.mount)}
      </div>
      {capacity ? (
        <>
          <div className="monitor-rate-pair">
            <div>
              <span>Reported capacity</span>
              <strong>{formatBytes(volume.total)}</strong>
            </div>
            <div>
              <span>Available to you</span>
              <strong>
                {capacity.available == null ? 'Unavailable' : formatBytes(capacity.available)}
              </strong>
            </div>
          </div>
          <progress aria-label="Reported space utilization" max={100} value={capacity.percentage} />
          <div className="monitor-caption">
            {capacity.percentage.toFixed(1)}% in use at last volume refresh
          </div>
        </>
      ) : (
        <div className="ui-chart-empty">Capacity unavailable</div>
      )}
      {apfs && (
        <div className="monitor-caption">
          APFS volumes in one container share free space. Usage can include other volumes. Do not
          add their capacities.
        </div>
      )}
      <div className="monitor-caption">
        Per-volume throughput unavailable.{' '}
        {hasDevices && 'Choose a physical disk to inspect device traffic.'}
      </div>
    </>
  );
}

function peak(points: ChartPoint[] = []) {
  let max: number | null = null;
  for (const { value } of points) if (value != null && (max == null || value > max)) max = value;
  return rate(max);
}

function Throughput({ view, detailed }: { view: DiskView; detailed: boolean }) {
  const { source, points, rates } = view;
  if (source.kind === 'volume' || source.kind === 'missing') return null;
  const device = source.kind === 'device' ? source.device : undefined;
  if (!device && !rates)
    return (
      <div className="ui-chart-empty">
        {view.hasProcesses === false ? 'Disk throughput unavailable' : 'No disk readings yet'}
      </div>
    );
  const label = device
    ? device.name + ' physical disk throughput history'
    : 'Observed process disk throughput history in detail';
  const scope = device
    ? device.aggregate
      ? 'All physical disks combined'
      : 'Whole device · ' +
        (device.capacityBytes
          ? formatBytes(device.capacityBytes) + ' capacity'
          : 'Capacity unavailable')
    : `Read: ${rates?.read.known}/${rates?.read.count} · Write: ${rates?.write.known}/${rates?.write.count} accessible processes`;
  return (
    <>
      <div className="monitor-rate-pair">
        <div>
          <span>
            <Icon name="down" /> Read
          </span>
          <strong>
            {rate(device ? numberValue(device.readBytesPerSecond) : (rates?.read.value ?? null))}
          </strong>
        </div>
        <div>
          <span>
            <Icon name="up" /> Write
          </span>
          <strong>
            {rate(device ? numberValue(device.writeBytesPerSecond) : (rates?.write.value ?? null))}
          </strong>
        </div>
      </div>
      <TrendChart
        key={view.key}
        label={
          detailed
            ? label
            : device
              ? device.name + ' disk activity'
              : 'Observed process disk throughput history'
        }
        series={[
          { label: 'Read', tone: 'disk', points: points?.read ?? [] },
          { label: 'Write', tone: 'write', points: points?.write ?? [] },
        ]}
        format={rate}
        inspect
      />
      {detailed && points && (
        <div className="monitor-caption">
          Peak read · {peak(points.read)} · Peak write · {peak(points.write)}
        </div>
      )}
      <div className="monitor-caption">{scope}</div>
      {detailed && (
        <div className="monitor-caption">
          {device
            ? 'These rates cover all volumes on the selected hardware. Choose a logical volume for its reported space.'
            : 'These rates cover accessible processes across drives. Cached activity can differ from device traffic.'}
        </div>
      )}
    </>
  );
}

export function DiskMonitor({
  view,
  onDetails,
  ref,
}: {
  view: DiskView;
  onDetails?: () => void;
  ref?: Ref<HTMLElement>;
}) {
  const { devices, entries, inventory, source, key, select } = view;
  const detailed = !onDetails;
  const pending = inventory?.phase === 'loading';
  const partial =
    inventory?.volumes &&
    (!inventory.volumes.complete ||
      inventory.volumes.unavailableCount > 0 ||
      inventory.volumes.volumes?.some((volume) => !volume.mountIdentity));
  const options = useMemo(() => <VolumeChoices volumes={entries} />, [entries]);
  return (
    <article
      className="monitor-card disk-monitor"
      data-metric="disk"
      ref={ref}
      tabIndex={detailed ? -1 : undefined}
      aria-label={detailed ? 'Disk activity details' : 'Disk activity'}
    >
      <div className="monitor-card-title">
        <span className="monitor-icon">
          <Icon name="drive" />
        </span>
        <h2>{detailed ? 'Disk activity details' : 'Disk activity'}</h2>
        {onDetails && (
          <Button onClick={onDetails}>
            Disk details <Icon name="forward" />
          </Button>
        )}
      </div>
      <select
        aria-label={detailed ? 'Select disk device' : 'Disk activity source'}
        value={key}
        disabled={!devices.length && !entries.length && !view.hasProcesses}
        onChange={(event) => select(event.target.value)}
      >
        {source.kind === 'missing' && (
          <option value={key} disabled>
            Selection unavailable
          </option>
        )}
        {devices.length > 0 && (
          <optgroup label="Physical disks">
            {devices.map((device) => (
              <option value={device.id} key={device.id}>
                {device.name}
              </option>
            ))}
          </optgroup>
        )}
        {(view.hasProcesses || key === processKey) && (
          <option value={processKey} disabled={!view.hasProcesses}>
            {view.hasProcesses ? 'Observed processes' : 'Process I/O unavailable'}
          </option>
        )}
        {options}
      </select>
      {source.kind === 'missing' ? (
        <div className="ui-chart-empty" role="status">
          {pending
            ? 'Checking mounted volumes…'
            : 'Selected source unavailable. Choose another source.'}
        </div>
      ) : source.kind === 'volume' ? (
        <DiskCapacity source={source} hasDevices={devices.length > 0} />
      ) : (
        <Throughput view={view} detailed={detailed} />
      )}
      {detailed && inventory && (
        <div className="monitor-detail-heading">
          <small>
            {pending
              ? 'Checking volumes…'
              : inventory.phase !== 'ready'
                ? 'Volume inventory unavailable'
                : `${entries.length} logical volume${entries.length === 1 ? '' : 's'}${partial ? ' · Partial inventory' : ''}`}
          </small>
          <Button disabled={pending} onClick={inventory.refresh}>
            <Icon name="refresh" /> Refresh volumes
          </Button>
        </div>
      )}
    </article>
  );
}
