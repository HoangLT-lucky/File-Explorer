import { Icon, IconButton } from '@explorer/ui';
import type { BrowsePage, ShellVolumes } from '@explorer/contracts';
import { displayPath } from '../features/file-format';
import {
  isTechnicalMount,
  pathKey,
  uniqueVolumes,
  volumeKey,
  type MountedVolume,
} from '../features/volume-model';

type Destination = { label: string; path: BrowsePage['path'] };
export function SidebarDrives({
  inventory,
  phase,
  activePath,
  open,
  refresh,
}: {
  inventory: ShellVolumes | null;
  phase: 'idle' | 'loading' | 'ready' | 'unavailable';
  activePath: BrowsePage['path'] | null;
  open: (drive: Destination) => void;
  refresh: () => void;
}) {
  const mounts = uniqueVolumes(inventory?.volumes);
  const ordinary = mounts.filter((mount) => !isTechnicalMount(mount));
  const technical = mounts.filter(isTechnicalMount);
  const counts = new Map<string, number>();
  mounts.forEach((mount) => counts.set(mount.label, (counts.get(mount.label) ?? 0) + 1));
  const item = (mount: MountedVolume) => {
    const path = displayPath(mount.mount);
    const duplicate = (counts.get(mount.label) ?? 0) > 1;
    return (
      <button
        type="button"
        className="sidebar-item sidebar-drive"
        key={volumeKey(mount)}
        title={mount.label + ' · ' + path}
        aria-label={duplicate ? mount.label + ' · ' + path : mount.label}
        aria-current={
          activePath && pathKey(activePath) === pathKey(mount.mount) ? 'page' : undefined
        }
        disabled={phase !== 'ready'}
        onClick={() => open({ label: mount.label, path: mount.mount })}
      >
        <Icon name={mount.kind === 'Network' ? 'network' : 'drive'} />
        <span className="sidebar-drive-name">
          <span>{mount.label}</span>
          {duplicate && <small>{path}</small>}
        </span>
      </button>
    );
  };
  return (
    <div className="sidebar-drives" role="group" aria-label="Mounted drives">
      <div className="sidebar-drive-status">
        <span role="status">
          {phase === 'loading' || phase === 'idle'
            ? 'Loading drives…'
            : phase === 'unavailable'
              ? 'Drives unavailable'
              : mounts.length === 0
                ? inventory?.labels.length
                  ? 'Drive details unavailable'
                  : 'No mounted drives'
                : mounts.length + ' mounted'}
        </span>
        <IconButton label="Refresh drives" disabled={phase === 'loading'} onClick={refresh}>
          <Icon name="refresh" />
        </IconButton>
      </div>
      {ordinary.map(item)}
      {technical.length > 0 && (
        <details className="sidebar-technical-drives">
          <summary>System mounts ({technical.length})</summary>
          {technical.map(item)}
        </details>
      )}
      {phase === 'ready' &&
        inventory?.managed?.map((root) => (
          <button
            key={pathKey(root.path)}
            className="sidebar-item sidebar-drive"
            title={displayPath(root.path)}
            onClick={() => open(root)}
            aria-current={
              activePath && pathKey(activePath) === pathKey(root.path) ? 'page' : undefined
            }
          >
            <Icon name="folder" />
            <span>{root.label}</span>
          </button>
        ))}
      {phase === 'ready' && inventory && !inventory.complete && (
        <small role="status">Partial drive list · {inventory.unavailableCount} unavailable</small>
      )}
    </div>
  );
}
