import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Button } from '@explorer/ui';
import { errorMessage } from '@explorer/contracts';
import { nativeItem, type NativeDetails, type NativeTarget } from '../gateway';
import type { NativeEntry } from './NativeDirectory';

export type ItemCommand = 'describe' | 'open' | 'preview' | 'reveal';

export function NativeActions({
  entry,
  snapshot,
  index,
  command,
  contents,
}: {
  entry: NativeEntry;
  snapshot: string;
  index: number;
  command: Ref<(action: ItemCommand) => void>;
  contents: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [details, setDetails] = useState<NativeDetails>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [icon, setIcon] = useState('');
  const generation = useRef(0);
  const target: NativeTarget = { snapshot, index, entryId: entry.id };
  const bundle = entry.kind === 'Application' || entry.kind === 'Package';
  async function loadIcon(id: number) {
    try {
      const data = await nativeItem(target, 'icon');
      if (!dialog.current?.open || id !== generation.current) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (dialog.current?.open && id === generation.current) setIcon(String(reader.result));
      };
      reader.readAsDataURL(new Blob([data], { type: 'image/png' }));
    } catch {
      /* System icons are optional. */
    }
  }
  async function run(action: ItemCommand) {
    if (busy || !dialog.current) return;
    const id = ++generation.current;
    if (!dialog.current.open) dialog.current.showModal();
    setBusy(true);
    setMessage('');
    try {
      const facts = details ?? (await nativeItem(target, 'describe'));
      if (!dialog.current?.open || id !== generation.current) return;
      setDetails(facts);
      if (!icon) void loadIcon(id);
      if (action === 'describe') return;
      if (action === 'open' && !facts.canOpen)
        return setMessage('No supported default application. Use Reveal to choose an app.');
      if (action === 'preview' && !facts.preview)
        return setMessage('System preview unavailable. Use Space for the built-in preview.');
      await nativeItem(target, action);
      if (id === generation.current) dialog.current?.close();
    } catch (error) {
      if (id === generation.current) setMessage(errorMessage(error));
    } finally {
      if (id === generation.current) setBusy(false);
    }
  }
  useImperativeHandle(command, () => (action) => void run(action));
  return (
    <>
      <Button onClick={() => void run('describe')}>System actions</Button>
      <dialog
        className="file-operations system-actions"
        ref={dialog}
        aria-label="System actions"
        onKeyDown={(event) => event.stopPropagation()}
        onClose={() => {
          generation.current++;
          setBusy(false);
          setDetails(undefined);
          setIcon('');
        }}
      >
        <h2>
          {icon && <img src={icon} width="36" height="36" alt="" />}
          <bdi>{entry.name}</bdi>
        </h2>
        {details && (
          <>
            <dl>
              <dt>Kind</dt>
              <dd>{entry.kind}</dd>
              {entry.kind === 'File' && (
                <>
                  <dt>Opens with</dt>
                  <dd>{details.association ?? 'Unknown'}</dd>
                </>
              )}
              <dt>Owner</dt>
              <dd>{details.owner ?? 'Unavailable'}</dd>
              <dt>Permissions</dt>
              <dd>
                {details.permissions ?? 'Unavailable'}
                {details.readOnly && ' · Read-only'}
              </dd>
            </dl>
            <p>
              {details.viewer === 'Finder'
                ? 'For denied folders, check Files and Folders in Privacy & Security.'
                : 'Check Security in file properties and share permissions for network files.'}{' '}
              The system checks access at use time.
            </p>
            <div className="operation-actions">
              <Button disabled={busy} onClick={() => void run('reveal')}>
                Reveal in {details.viewer}
              </Button>
              {details.canOpen && (
                <Button disabled={busy} onClick={() => void run('open')}>
                  {entry.kind === 'Application' ? 'Launch application…' : 'Open in default app…'}
                </Button>
              )}
              {details.preview && (
                <Button disabled={busy} onClick={() => void run('preview')}>
                  {details.viewer === 'Finder' ? 'Quick Look' : 'Show in Explorer for preview'}
                </Button>
              )}
            </div>
            {details.preview && details.viewer === 'Explorer' && (
              <p>Enable the preview pane in Explorer with Alt+P to use the registered handler.</p>
            )}
          </>
        )}
        {bundle && (
          <Button
            disabled={busy}
            onClick={() => {
              dialog.current?.close();
              contents();
            }}
          >
            Show Package Contents
          </Button>
        )}
        {busy && <p role="status">Checking system actions…</p>}
        {message && <p role="alert">{message}</p>}
        <Button onClick={() => dialog.current?.close()}>Close</Button>
      </dialog>
    </>
  );
}
