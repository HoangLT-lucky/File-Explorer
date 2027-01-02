import { useEffect, useImperativeHandle, useId, useRef, useState } from 'react';
import { Button, Icon, type IconName } from '@explorer/ui';
import { fileOperation, type FileResponse, type ConflictDecision } from '../gateway';
import { selectedIndices, type Selection } from './selection';
import { formatBytes } from './file-format';
import { materialPlatform } from '../shell/material';
import type { PageCache } from './explorer-model';
import './mac-operations.css';

const groups: {
  title: string;
  actions: { key: string; label: string; icon: IconName; needsSelection?: boolean }[];
}[] = [
  {
    title: 'Create',
    actions: [
      { key: 'file', label: 'New file', icon: 'newFile' },
      { key: 'folder', label: 'New folder', icon: 'newFolder' },
    ],
  },
  {
    title: 'Clipboard',
    actions: [
      { key: 'copy', label: 'Copy', icon: 'copy', needsSelection: true },
      { key: 'cut', label: 'Cut', icon: 'cut', needsSelection: true },
      { key: 'paste', label: 'Paste', icon: 'clipboard' },
    ],
  },
  {
    title: 'Organize',
    actions: [
      { key: 'rename', label: 'Rename', icon: 'rename', needsSelection: true },
      { key: 'duplicate', label: 'Duplicate', icon: 'duplicate', needsSelection: true },
      { key: 'link', label: 'Create symbolic link', icon: 'linked', needsSelection: true },
    ],
  },
  {
    title: 'Remove',
    actions: [
      { key: 'trash', label: 'Move to Trash', icon: 'trash', needsSelection: true },
      { key: 'delete', label: 'Delete permanently', icon: 'delete', needsSelection: true },
    ],
  },
];
const planIcons: Record<string, IconName> = {
  File: 'newFile',
  Folder: 'newFolder',
  Copy: 'copy',
  Move: 'cut',
  Rename: 'rename',
  Duplicate: 'duplicate',
  Link: 'linked',
  Trash: 'trash',
  Delete: 'delete',
  Restore: 'restore',
};
export type OperationShortcut = 'trash' | 'rename' | 'copy' | 'cut' | 'paste' | 'folder';
export function FileOperations({
  shortcut,
  windows,
  provider,
  snapshot,
  total,
  selection,
  cache,
  refresh,
}: {
  shortcut?: React.Ref<(action: OperationShortcut) => void>;
  windows?: boolean;
  provider?: import('@explorer/contracts').BrowsePage['provider'];
  snapshot: string;
  total: number;
  selection: Selection;
  cache: PageCache;
  refresh: () => void;
}) {
  const formId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [indices, setIndices] = useState<number[]>([]);
  const [names, setNames] = useState<string[]>([]);
  const [editing, setEditing] = useState('');
  const [response, setResponse] = useState<FileResponse>({});
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [choices, setChoices] = useState<Record<number, ConflictDecision>>({});
  const [confirmation, setConfirmation] = useState('');
  const [dirty, setDirty] = useState(false);
  function supported(key: string) {
    if (!provider) return true;
    if (key === 'copy') return provider.read;
    if (key === 'cut' || key === 'rename') return provider.rename;
    if (key === 'trash') return provider.trash;
    if (key === 'delete') return provider.delete;
    return provider.write;
  }
  const mac = materialPlatform(navigator.platform) === 'mac';
  const selectedName = mac && indices.length === 1 ? cache.get(indices[0]!)?.name : undefined;
  const selected = indices.length > 0 && indices.length <= 256;
  async function run(action: string, selection = indices) {
    setBusy(action);
    setMessage('');
    setResponse({});
    setEditing('');
    const timer = setInterval(() => {
      void fileOperation('status')
        .then((p) => {
          if (live) setResponse(p);
        })
        .catch(() => {});
    }, 300);
    let live = true;
    try {
      if (action === 'execute') setDirty(true);
      const result = await fileOperation(
        action,
        action === 'execute'
          ? { plan: response.plan!, confirmation, decisions: Object.values(choices) }
          : { snapshot, indices: selection, names },
      );
      setResponse(result);
      if (action === 'copy' || action === 'cut')
        setMessage('Ready to paste in a destination folder.');
      if (action === 'execute')
        setMessage('Operation finished. Open the journal for individual results.');
    } catch (e) {
      setMessage(
        String(e) + (action === 'execute' ? ' Check the journal for partial results.' : ''),
      );
    } finally {
      live = false;
      clearInterval(timer);
      setBusy('');
    }
  }
  useImperativeHandle(shortcut, () => (action) => open(action));
  function open(action?: OperationShortcut) {
    if (busy || dialog.current?.open) return;
    const next = selectedIndices(selection, total, 257);
    setIndices(next);
    setNames([]);
    setChoices({});
    setConfirmation('');
    setMessage('');
    setResponse({});
    setEditing('');
    dialog.current?.showModal();
    if (action === 'trash' && !supported(action)) {
      setMessage(
        `${windows ? 'Recycle Bin' : 'Trash'} is unavailable at this location. No items were removed.`,
      );
      return;
    }
    if (
      !action ||
      !supported(action) ||
      (!['folder', 'paste'].includes(action) && (!next.length || next.length > 256))
    ) {
      void run('history', []);
    } else if (action === 'rename' || action === 'folder') {
      setEditing(action);
      setNames(action === 'folder' ? [''] : next.map((i) => cache.get(i)?.name ?? ''));
    } else void run(action, action === 'paste' ? [] : next);
  }
  function begin(action: string) {
    setChoices({});
    setConfirmation('');
    if (['file', 'folder', 'rename', 'link'].includes(action)) {
      setEditing(action);
      setMessage('');
      setResponse({});
      setNames(action === 'rename' ? indices.map((i) => cache.get(i)?.name ?? '') : ['']);
    } else void run(action, action === 'paste' ? [] : indices);
  }
  const permanent = response.operation === 'Delete';
  const planLabels: Record<string, string> = {
    File: 'Create file',
    Folder: 'Create folder',
    Copy: 'Copy',
    Move: 'Move',
    Rename: 'Rename',
    Duplicate: 'Duplicate',
    Link: 'Create symbolic link',
    Trash: windows ? 'Move to Recycle Bin' : 'Move to Trash',
    Delete: 'Permanently delete',
    Restore: 'Restore',
  };
  const planLabel = planLabels[response.operation ?? ''] ?? 'Run operation';
  const editAction = groups.flatMap((g) => g.actions).find((a) => a.key === editing);
  const title = busy
    ? 'Working…'
    : response.plan
      ? 'Review · ' + planLabel
      : editAction
        ? editing === 'rename' && indices.length > 1
          ? 'Batch rename'
          : editAction.label
        : 'File operations';
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (response.plan && !busy) cancel.current?.focus();
  }, [response.plan, busy]);
  useEffect(() => {
    if (editing) dialog.current?.querySelector<HTMLInputElement>('form input')?.focus();
  }, [editing]);
  const unresolved = response.items?.some((row, i) => row.conflict && !choices[i]);
  return (
    <>
      <Button aria-label="File operations" title="File operations" onClick={() => open()}>
        <Icon name="operations" />
        <span>File operations</span>
      </Button>
      <dialog
        className="file-operations operation-dialog"
        aria-label="File operations"
        ref={dialog}
        onKeyDown={(e) => e.stopPropagation()}
        onCancel={(e) => {
          if (busy === 'execute') e.preventDefault();
        }}
        onClose={() => {
          if (dirty) {
            setDirty(false);
            refresh();
          }
        }}
      >
        <header className="operation-header">
          <div className="operation-heading">
            <Icon
              name={
                response.plan
                  ? (planIcons[response.operation ?? ''] ?? 'operations')
                  : (editAction?.icon ?? 'operations')
              }
            />
            <h2>{title}</h2>
          </div>
          <Button
            className="icon-button"
            aria-label="Dismiss file operations"
            title="Close"
            disabled={busy === 'execute'}
            onClick={() => dialog.current?.close()}
          >
            <Icon name="close" />
          </Button>
        </header>
        <div className="operation-body">
          {busy ? (
            <div role="status" className="operation-progress">
              <progress
                aria-label="File operation progress"
                value={
                  response.total ? response.bytes : response.count ? response.itemsDone : undefined
                }
                max={response.total || response.count || 1}
              />
              <p>
                {response.paused
                  ? 'Paused'
                  : response.count
                    ? String(response.itemsDone) + ' of ' + response.count + ' items'
                    : 'Preparing…'}{' '}
                {response.total ? (
                  <>
                    {' '}
                    · {formatBytes(String(response.bytes))} of {formatBytes(String(response.total))}{' '}
                    · {formatBytes(String(response.speed))}/s{' '}
                    {response.remaining != null
                      ? ' · ' + response.remaining + ' s transfer remaining'
                      : ''}
                  </>
                ) : null}
              </p>
              <Button onClick={() => void fileOperation(response.paused ? 'resume' : 'pause')}>
                <Icon name={response.paused ? 'play' : 'pause'} />
                {response.paused ? 'Resume' : 'Pause'}
              </Button>
              <Button onClick={() => void fileOperation('cancel')}>
                <Icon name="close" />
                Cancel operation
              </Button>
            </div>
          ) : (
            <>
              {message && (
                <p className="operation-message" role="status">
                  <Icon name="info" />
                  {message}
                </p>
              )}
              {editing ? (
                <form
                  id={formId}
                  onSubmit={(e) => {
                    e.preventDefault();
                    void run(editing, editing === 'file' || editing === 'folder' ? [] : indices);
                  }}
                >
                  {names.map((name, i) => (
                    <label key={i}>
                      {editing === 'rename'
                        ? (cache.get(indices[i]!)?.name ?? 'Item ' + (indices[i]! + 1))
                        : 'Name'}{' '}
                      <input
                        required
                        maxLength={255}
                        value={name}
                        onChange={(e) =>
                          setNames(names.map((v, j) => (j === i ? e.target.value : v)))
                        }
                      />
                    </label>
                  ))}
                </form>
              ) : response.plan ? (
                <div className="operation-review">
                  {response.items && (
                    <p>
                      {response.items.length} {response.items.length === 1 ? 'item' : 'items'}
                    </p>
                  )}
                  {response.transferBytes && response.transferBytes !== '0' && (
                    <p>
                      {formatBytes(response.transferBytes)} before conflict decisions. Only metadata
                      supported by the destination can be preserved.
                      {response.operation === 'Move'
                        ? ' The source is removed after verification.'
                        : ''}
                    </p>
                  )}
                  {response.items?.map((row, i) => (
                    <div key={i} className="operation-row">
                      <bdi>{row.from}</bdi>
                      {row.from && row.to ? ' → ' : ''}
                      <bdi>{row.to}</bdi>
                      {row.conflict && (
                        <>
                          <label>
                            Already exists{' '}
                            <select
                              value={choices[i]?.choice ?? ''}
                              onChange={(e) =>
                                setChoices({
                                  ...choices,
                                  [i]: {
                                    index: i,
                                    choice: e.target.value as ConflictDecision['choice'],
                                    remaining: false,
                                  },
                                })
                              }
                            >
                              <option disabled value="">
                                Choose…
                              </option>
                              <option value="skip">Skip</option>
                              <option value="both">Keep both</option>
                              <option value="rename">Rename</option>
                              <option value="replace">
                                Replace permanently (including contents)
                              </option>
                            </select>
                          </label>
                          {choices[i]?.choice === 'rename' ? (
                            <input
                              aria-label="Conflict name"
                              value={choices[i]?.name ?? ''}
                              onChange={(e) =>
                                setChoices({
                                  ...choices,
                                  [i]: { ...choices[i]!, name: e.target.value },
                                })
                              }
                            />
                          ) : (
                            choices[i] && (
                              <Button
                                onClick={() => {
                                  const next = { ...choices };
                                  response.items?.forEach((v, j) => {
                                    if (j >= i && v.conflict)
                                      next[j] = { ...choices[i]!, index: j, remaining: i === j };
                                  });
                                  setChoices(next);
                                }}
                              >
                                Apply to remaining conflicts
                              </Button>
                            )
                          )}
                        </>
                      )}
                    </div>
                  ))}
                  {permanent && (
                    <label className="operation-danger-note">
                      <Icon name="warning" /> This permanently deletes the listed items and their
                      contents. This cannot be undone.{' '}
                      <span className="operation-prompt">
                        Type <strong>DELETE</strong> to confirm.
                      </span>
                      <input
                        value={confirmation}
                        onChange={(e) => setConfirmation(e.target.value)}
                      />
                    </label>
                  )}
                </div>
              ) : (
                <>
                  <div className="operation-selection">
                    <Icon name="checklist" />
                    {selectedName && <bdi title={selectedName}>{selectedName}</bdi>}
                    <span>
                      {indices.length > 256
                        ? 'Select at most 256 items.'
                        : indices.length === 1
                          ? '1 item selected'
                          : indices.length + ' items selected'}
                    </span>
                  </div>
                  {provider?.write === false && (
                    <p className="operation-message">
                      <Icon name="lock" />
                      Read-only location. Copy files to a writable folder to edit them.
                    </p>
                  )}
                  {groups.map((group) => (
                    <section className="operation-group" key={group.title} aria-label={group.title}>
                      <h3>{group.title}</h3>
                      <div className="operation-action-grid">
                        {group.actions.map(({ key, label, icon, needsSelection }) => (
                          <Button
                            key={key}
                            className={key === 'delete' ? 'operation-destructive' : ''}
                            disabled={
                              !supported(key) ||
                              (!!needsSelection && !selected) ||
                              (key === 'link' && indices.length !== 1) ||
                              dirty
                            }
                            onClick={() => begin(key)}
                          >
                            <Icon name={icon} />
                            <span>
                              {key === 'trash' && windows
                                ? 'Move to Recycle Bin'
                                : key === 'rename' && indices.length > 1
                                  ? 'Batch rename'
                                  : label}
                            </span>
                          </Button>
                        ))}
                      </div>
                    </section>
                  ))}
                  {response.undo && (
                    <Button className="operation-undo" onClick={() => begin('undo')}>
                      <Icon name="restore" />
                      {response.undo}
                    </Button>
                  )}
                  {response.interrupted ? (
                    <p role="alert">
                      {response.interrupted === 1
                        ? 'One journal item needs review.'
                        : response.interrupted + ' journal items need review.'}{' '}
                      Check the first entries below and keep all copies until verified. Nothing was
                      replayed.
                    </p>
                  ) : null}
                  {response.history ? (
                    <details className="operation-journal" open={!!response.interrupted}>
                      <summary>
                        <Icon name="journal" />
                        Operation journal
                      </summary>
                      {mac && !response.history.length && <p>No operations recorded yet.</p>}
                      {response.history.map((v, i) => (
                        <p key={i}>{v}</p>
                      ))}
                    </details>
                  ) : (
                    <Button onClick={() => void run('history', [])}>
                      <Icon name="journal" />
                      View journal
                    </Button>
                  )}
                </>
              )}
            </>
          )}
        </div>
        <footer className="operation-footer">
          {busy !== 'execute' && (
            <button className="button" ref={cancel} onClick={() => dialog.current?.close()}>
              {response.plan || editing ? 'Cancel' : 'Close'}
            </button>
          )}
          {!busy && editing && (
            <Button type="submit" form={formId} variant="primary">
              <Icon name="forward" />
              Review plan
            </Button>
          )}
          {!busy && response.plan && (
            <Button
              disabled={
                !!unresolved ||
                Object.values(choices).some((c) => c.choice === 'rename' && !c.name) ||
                (permanent && confirmation !== 'DELETE')
              }
              variant={permanent ? 'danger' : 'primary'}
              onClick={() => void run('execute')}
            >
              <Icon name={planIcons[response.operation ?? ''] ?? 'check'} />
              {planLabel}
            </Button>
          )}
        </footer>
      </dialog>
    </>
  );
}
