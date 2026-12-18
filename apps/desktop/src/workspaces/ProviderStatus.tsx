import { useRef, useState } from 'react';
import { Button } from '@explorer/ui';
import { errorMessage, type BrowsePage } from '@explorer/contracts';
import { downloadItem } from '../gateway';
import { formatBytes } from '../features/file-format';
import type { NativeEntry } from './NativeDirectory';

export function ProviderStatus({ provider }: { provider: NonNullable<BrowsePage['provider']> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const capabilities = [
    ['Read', provider.read],
    ['Write', provider.write],
    ['Rename', provider.rename],
    ['Permanent deletion', provider.delete],
    ['Trash or Recycle Bin', provider.trash],
    ['List', provider.list],
    ['Watch', provider.watch],
    ['Search', provider.search],
    ['Preview', provider.preview],
    ['Available space', provider.availableSpace],
    ['Offline access to local files', provider.offlineAccess],
  ] as const;
  return (
    <>
      <Button onClick={() => dialog.current?.showModal()} aria-label="Storage capabilities">
        {provider.label}
        {!provider.write && ' · Read only'}
        {provider.availableSpace && ' · ' + formatBytes(provider.available) + ' available'}
      </Button>
      <dialog
        className="file-operations storage-info"
        aria-label="Storage capabilities"
        ref={dialog}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <h2>{provider.label}</h2>
        <dl>
          {capabilities.map(([name, supported]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{supported ? 'Supported' : 'Unavailable'}</dd>
            </div>
          ))}
        </dl>
        <p>
          Access depends on file permissions and sync status. Space reflects the mounted volume.
        </p>
        <Button onClick={() => dialog.current?.close()}>Close</Button>
      </dialog>
    </>
  );
}

export function DownloadItem({
  entry,
  snapshot,
  index,
  refresh,
  dialog,
}: {
  entry: NativeEntry;
  snapshot: string;
  index: number;
  refresh: () => void;
  dialog: React.RefObject<HTMLDialogElement | null>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function confirm() {
    if (busy) return;
    dialog.current?.close();
    setBusy(true);
    setError('');
    try {
      await downloadItem(snapshot, index, entry.id);
      if (dialog.current) refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {busy ? (
        <span role="status">Downloading…</span>
      ) : (
        <Button onClick={() => dialog.current?.showModal()}>Download…</Button>
      )}
      {error && <span role="alert">{error}</span>}
      <dialog
        ref={dialog}
        className="file-operations storage-info"
        aria-label="Download online-only file"
        onKeyDown={(e) => e.stopPropagation()}
      >
        <h2>Download this file?</h2>
        <p>
          <bdi>{entry.name}</bdi> · {formatBytes(entry.bytes)}
        </p>
        <p>
          Your storage provider will download this file to this device. Network and disk usage may
          apply. Refresh after syncing to use the file.
        </p>
        <Button onClick={() => dialog.current?.close()}>Cancel</Button>
        <Button variant="primary" onClick={() => void confirm()}>
          Download file
        </Button>
      </dialog>
    </>
  );
}
