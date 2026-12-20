import { useEffect, useState } from 'react';
import { Button, Icon } from '@explorer/ui';
import type { BrowsePage, ShellVolumes } from '@explorer/contracts';
import { browseDirectory, releaseDirectory } from '../gateway';
import { displayPath } from '../features/file-format';
import type { Location } from '../features/explorer-model';
import { isTechnicalMount, uniqueVolumes } from '../features/volume-model';
import { useStoredState } from '../hooks/useStoredState';
import {
  maxSearchLocations,
  locationKey,
  locationTitle,
  distinctLocations,
} from './location-model';

function validLocations(value: unknown): value is Location[] {
  return (
    Array.isArray(value) &&
    value.length <= 30 &&
    value.every((v) => {
      if (!v || typeof v.label !== 'string' || v.label.length > 32768 || !v.path) return false;
      const units = v.path.Unix ?? v.path.Windows;
      const max = 'Unix' in v.path ? 255 : 65535;
      return (
        Array.isArray(units) &&
        units.length > 0 &&
        units.length <= 32768 &&
        units.every(
          (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= max,
        )
      );
    })
  );
}
function savedFavorites(): Location[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem('explorer:favorites') ?? '[]');
    return validLocations(v) ? v : [];
  } catch {
    return [];
  }
}

export function SearchLocations({
  current,
  selected,
  change,
  inventory,
  refresh,
  busy,
  includeSubfolders,
  onRecursiveChange,
}: {
  current: Location;
  selected: Location[] | null;
  change: (locations: Location[] | null) => void;
  inventory?: ShellVolumes | null | undefined;
  refresh?: (() => void) | undefined;
  busy: boolean;
  includeSubfolders: boolean;
  onRecursiveChange: (enabled: boolean) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [recent, setRecent] = useStoredState<Location[]>(
    'explorer.search.locations',
    [],
    validLocations,
  );
  const [custom, setCustom] = useState('');
  const [picker, setPicker] = useState<Location>();
  const [folder, setFolder] = useState<BrowsePage>();
  const [folderOffset, setFolderOffset] = useState(0);
  const [pickerError, setPickerError] = useState('');
  const [pickerBusy, setPickerBusy] = useState(false);
  const chosen = selected ?? [current];
  const volumes = uniqueVolumes(inventory?.volumes).filter((v) => !isTechnicalMount(v));
  const drives = distinctLocations(volumes.map((v) => ({ label: v.label, path: v.mount })));
  const local = distinctLocations(
    volumes.filter((v) => v.kind !== 'Network').map((v) => ({ label: v.label, path: v.mount })),
  );
  const startup = drives.some(
    (v) => v.path && 'Unix' in v.path && v.path.Unix.length === 1 && v.path.Unix[0] === 47,
  );
  const withHome = (items: Location[]) =>
    distinctLocations([...(startup ? [{ label: 'Home', path: null }] : []), ...items]);
  const managed = inventory?.managed ?? [];
  const favorites = distinctLocations([
    ...['Home', 'Desktop', 'Documents', 'Downloads', 'Pictures', 'Music', 'Videos'].map(
      (label) => ({ label, path: null }),
    ),
    ...savedFavorites(),
  ]);
  const choose = (items: Location[]) => {
    const next = distinctLocations(items);
    change(next);
    setRecent((old) => distinctLocations([...next.filter((v) => v.path), ...old]).slice(0, 20));
  };
  const checked = (v: Location) => chosen.some((x) => locationKey(x) === locationKey(v));
  const toggle = (v: Location) =>
    choose(checked(v) ? chosen.filter((x) => locationKey(x) !== locationKey(v)) : [...chosen, v]);
  const addFolder = (v: Location) => {
    if (!v.path || (chosen.length >= maxSearchLocations && !checked(v))) return;
    choose([...chosen, v]);
  };
  const navigate = (v: Location) => {
    setFolder(undefined);
    setPicker(v);
    setFolderOffset(0);
  };
  useEffect(() => {
    if (!picker || !expanded || busy) return;
    const abort = new AbortController();
    setFolder(undefined);
    setPickerError('');
    setPickerBusy(true);
    void browseDirectory(
      {
        location: picker.label,
        path: picker.path,
        offset: folderOffset,
        query: '',
        sort: 'name',
        descending: false,
        foldersFirst: true,
      },
      abort.signal,
    )
      .then((page) => {
        if (!abort.signal.aborted) setFolder(page);
        void releaseDirectory(page.snapshot).catch(() => {});
      })
      .catch(() => {
        if (!abort.signal.aborted) setPickerError('Folder unavailable. Choose another location.');
      })
      .finally(() => {
        if (!abort.signal.aborted) setPickerBusy(false);
      });
    return () => abort.abort();
  }, [picker, expanded, folderOffset, busy]);
  const options = (items: Location[]) =>
    items.map((v) => (
      <div className="search-location-option" key={locationKey(v)} title={locationTitle(v)}>
        <label>
          <input
            type="checkbox"
            checked={checked(v)}
            disabled={busy || (!checked(v) && chosen.length >= maxSearchLocations)}
            onChange={() => toggle(v)}
          />
          <span>
            {v.label}
            <small>{v.path ? locationTitle(v) : ''}</small>
          </span>
        </label>
        <Button disabled={busy} aria-label={'Browse ' + v.label} onClick={() => navigate(v)}>
          <Icon name="folder" />
        </Button>
      </div>
    ));
  return (
    <div className="search-location-panel">
      <div className="search-scope">
        <Icon name="folder" />
        <div>
          <span>Search in</span>
          <bdi>
            {selected === null
              ? locationTitle(current)
              : chosen.length === 1
                ? locationTitle(chosen[0]!)
                : chosen.length + ' locations selected'}
          </bdi>
        </div>
        <label className="search-recursive">
          <input
            type="checkbox"
            checked={includeSubfolders}
            disabled={busy}
            onChange={(e) => onRecursiveChange(e.target.checked)}
          />{' '}
          Include subfolders
        </label>
        <Button
          disabled={busy}
          aria-expanded={expanded}
          aria-controls="search-location-choices"
          onClick={() => setExpanded(!expanded)}
        >
          <Icon name="folder" />
          {expanded ? 'Done' : 'Choose locations'}
        </Button>
      </div>
      {expanded && (
        <div className="search-location-choices" id="search-location-choices">
          <div className="search-actions">
            <Button disabled={busy} onClick={() => change(null)}>
              Current folder
            </Button>
            <Button
              disabled={busy || !local.length || withHome(local).length > maxSearchLocations}
              onClick={() => choose(withHome(local))}
            >
              All local drives
            </Button>
            <Button
              disabled={busy || !drives.length || withHome(drives).length > maxSearchLocations}
              onClick={() => choose(withHome(drives))}
            >
              All mounted drives
            </Button>
            <Button disabled={busy || !chosen.length} onClick={() => choose([])}>
              Clear selection
            </Button>
            {refresh && (
              <Button disabled={busy} onClick={refresh}>
                <Icon name="refresh" />
                Refresh drives
              </Button>
            )}
          </div>
          <div className="search-location-grid">
            <fieldset>
              <legend>Drives &amp; locations</legend>
              {options(distinctLocations([...drives, ...managed]))}
              {!drives.length && <p>No drive inventory available.</p>}
              {inventory && !inventory.complete && <p>Drive inventory is partial.</p>}
            </fieldset>
            <fieldset>
              <legend>Favorites</legend>
              {options(favorites)}
            </fieldset>
            {recent.length > 0 && (
              <fieldset>
                <legend>Recent folders</legend>
                {options(recent)}
              </fieldset>
            )}
          </div>
          <div className="search-actions">
            <Button disabled={busy} onClick={() => navigate(current)}>
              Browse current folder
            </Button>
            <input
              aria-label="Custom folder path"
              placeholder="Enter an absolute folder path"
              value={custom}
              disabled={busy}
              onChange={(e) => setCustom(e.target.value)}
              maxLength={32768}
            />
            <Button
              disabled={busy || !custom.trim()}
              onClick={() => navigate({ label: custom.trim(), path: null })}
            >
              Browse path
            </Button>
          </div>
          {picker && (
            <div className="search-folder-picker">
              <div className="search-actions">
                <strong>{folder ? displayPath(folder.path) : locationTitle(picker)}</strong>
                <Button
                  disabled={busy || !folder?.parent}
                  onClick={() =>
                    folder?.parent &&
                    navigate({ label: displayPath(folder.parent), path: folder.parent })
                  }
                >
                  Up
                </Button>
                <Button
                  disabled={busy || !folder || chosen.length >= maxSearchLocations}
                  onClick={() =>
                    folder && addFolder({ label: displayPath(folder.path), path: folder.path })
                  }
                >
                  Add this folder
                </Button>
                <Button onClick={() => setPicker(undefined)}>Close browser</Button>
              </div>
              {pickerBusy && <p role="status">Loading folders…</p>}
              {pickerError && <p role="alert">{pickerError}</p>}
              {folder && (
                <>
                  <div className="search-folder-list">
                    {(folder.entries ?? [])
                      .filter((e) => e.kind === 'Directory')
                      .map((e) => (
                        <Button
                          key={e.id}
                          disabled={busy}
                          onClick={() => navigate({ label: e.name, path: e.path })}
                        >
                          <Icon name="folder" />
                          {e.name}
                        </Button>
                      ))}
                  </div>
                  <div className="search-actions">
                    <Button
                      disabled={!folderOffset || busy}
                      onClick={() => setFolderOffset(Math.max(0, folderOffset - 256))}
                    >
                      Previous folders
                    </Button>
                    <Button
                      disabled={
                        busy ||
                        folderOffset + folder.entries.length >= folder.total ||
                        !folder.entries.length
                      }
                      onClick={() => setFolderOffset(folderOffset + folder.entries.length)}
                    >
                      Next folders
                    </Button>
                    {folder.partial && <span>Partial folder listing</span>}
                  </div>
                </>
              )}
            </div>
          )}
          <div className="search-selected-locations" aria-label="Selected search locations">
            {chosen.map((v) => (
              <Button
                key={locationKey(v)}
                disabled={busy}
                title={locationTitle(v)}
                aria-label={'Remove ' + v.label}
                onClick={() => toggle(v)}
              >
                {v.label}
                <Icon name="close" />
              </Button>
            ))}
          </div>
          <p>
            {chosen.length}/{maxSearchLocations} locations. Protected items and linked folders
            remain excluded. Presets exclude technical system mounts. Search runs within each
            selected filesystem. On macOS, select Home as well as the startup disk to include your
            personal files.
          </p>
        </div>
      )}
    </div>
  );
}
