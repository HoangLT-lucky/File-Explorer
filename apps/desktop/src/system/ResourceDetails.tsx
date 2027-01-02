import { useState, useLayoutEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { Icon } from '@explorer/ui';
import type { SystemInventoryView } from '@explorer/contracts';
import { MemoryDetails } from './MemoryMonitor';
import { CpuDetails } from './CpuMonitor';
import { DiskMonitor } from './DiskMonitor';
import type { DiskView } from './useDiskMonitor';
import type { HostHistory } from './monitor-model';

type Sample = Extract<SystemInventoryView, { kind: 'resources' }>['data'];
export type DetailMetric = 'cpu' | 'memory' | 'disk';
export function ResourceDetails({
  sample,
  history,
  showDetails,
  disk,
}: {
  disk: DiskView;
  showDetails?: Ref<(metric: DetailMetric) => void>;
  sample: Sample | undefined;
  history: HostHistory;
}) {
  const [open, setOpen] = useState(false);
  const memory = useRef<HTMLElement>(null);
  const cpu = useRef<HTMLElement>(null);
  const diskPanel = useRef<HTMLElement>(null);
  const pending = useRef<DetailMetric | null>(null);
  const focusDetail = (metric: DetailMetric) => {
    const target =
      metric === 'cpu' ? cpu.current : metric === 'memory' ? memory.current : diskPanel.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView?.({ block: 'center' });
  };
  useImperativeHandle(
    showDetails,
    () => (metric) => {
      if (open) return focusDetail(metric);
      pending.current = metric;
      setOpen(true);
    },
    [open],
  );
  useLayoutEffect(() => {
    if (open && pending.current) {
      focusDetail(pending.current);
      pending.current = null;
    }
  }, [open]);
  return (
    <details
      open={open}
      className="monitor-advanced"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>
        <Icon name="analyze" /> Resource details <span>CPU cores · Memory · Disk devices</span>
      </summary>
      {open && (
        <div className="monitor-advanced-grid">
          <CpuDetails ref={cpu} sample={sample} history={history} />
          <MemoryDetails ref={memory} sample={sample} history={history} />
          <DiskMonitor view={disk} ref={diskPanel} />
        </div>
      )}
    </details>
  );
}
