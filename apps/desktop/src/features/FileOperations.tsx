import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Button, Icon } from '@explorer/ui';
import { fileOperation, type FileResponse, type ConflictDecision } from '../gateway';
import { isSelected, type Selection } from './selection';
import { formatBytes } from './file-format';
import type { PageCache } from './explorer-model';

const actions = [
  ['file', 'New file'],
  ['folder', 'New folder'],
  ['paste', 'Paste'],
  ['copy', 'Copy'],
  ['cut', 'Cut'],
  ['duplicate', 'Duplicate'],
  ['rename', 'Rename'],
  ['link', 'Create symbolic link'],
  ['trash', 'Move to Trash'],
  ['delete', 'Delete permanently'],
] as const;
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
    const next: number[] = [];
    for (let i = 0; i < total && next.length <= 256; i++)
      if (isSelected(selection, i)) next.push(i);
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
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (response.plan && !busy) cancel.current?.focus();
  }, [response.plan, busy]);
  const unresolved = response.items?.some((row, i) => row.conflict && !choices[i]);
  return (
    <>
      <Button aria-label="File operations" title="File operations" onClick={() => open()}>
        <Icon name="operations" />
        <span>File operations</span>
      </Button>
      <dialog
        className="file-operations"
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
        <h2>{response.plan ? 'Review · ' + planLabel : busy ? 'Working…' : 'File operations'}</h2>
        {busy ? (
          <div role="status">
            <progress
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
                  · {formatBytes(String(response.bytes))} of {formatBytes(String(response.total))} ·{' '}
                  {formatBytes(String(response.speed))}/s{' '}
                  {response.remaining != null
                    ? ' · ' + response.remaining + ' s transfer remaining'
                    : ''}
                </>
              ) : null}
            </p>
            <Button onClick={() => void fileOperation(response.paused ? 'resume' : 'pause')}>
              {response.paused ? 'Resume' : 'Pause'}
            </Button>
            <Button onClick={() => void fileOperation('cancel')}>Cancel operation</Button>
            {busy !== 'execute' && <Button onClick={() => dialog.current?.close()}>Close</Button>}
          </div>
        ) : (
          <>
            {message && <p role="status">{message}</p>}
            {editing ? (
              <form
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
                <Button type="submit">Review plan</Button>
              </form>
            ) : response.plan ? (
              <div>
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
                  <label>
                    This permanently deletes the listed items and their contents. This cannot be
                    undone. Type DELETE to confirm.
                    <input value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />
                  </label>
                )}
                <Button
                  disabled={
                    !!unresolved ||
                    Object.values(choices).some((c) => c.choice === 'rename' && !c.name) ||
                    (permanent && confirmation !== 'DELETE')
                  }
                  variant={permanent ? 'danger' : 'primary'}
                  onClick={() => void run('execute')}
                >
                  {planLabel}
                </Button>
              </div>
            ) : (
              <>
                <p>
                  {indices.length > 256
                    ? 'Select at most 256 items.'
                    : indices.length + ' selected'}
                </p>
                {provider?.write === false && (
                  <p>Read-only location. Copy files to a writable folder to edit them.</p>
                )}
                <div className="operation-actions">
                  {actions.map(([key, label], i) => (
                    <Button
                      key={key}
                      disabled={
                        !supported(key) ||
                        (i > 2 && !selected) ||
                        (key === 'link' && indices.length !== 1) ||
                        dirty
                      }
                      onClick={() => begin(key)}
                    >
                      {key === 'trash' && windows
                        ? 'Move to Recycle Bin'
                        : key === 'rename' && indices.length > 1
                          ? 'Batch rename'
                          : label}
                    </Button>
                  ))}
                </div>
                {response.undo && <Button onClick={() => begin('undo')}>{response.undo}</Button>}
                {response.interrupted ? (
                  <p role="alert">
                    {response.interrupted} unfinished journal items appear first. Compare the
                    source, destination and any partial or previous copies before retrying. Nothing
                    was replayed.
                  </p>
                ) : null}
                {response.history ? (
                  <details>
                    <summary>Operation journal</summary>
                    {response.history.map((v, i) => (
                      <p key={i}>{v}</p>
                    ))}
                  </details>
                ) : (
                  <Button onClick={() => void run('history', [])}>View journal</Button>
                )}
              </>
            )}
            <button ref={cancel} onClick={() => dialog.current?.close()}>
              {response.plan ? 'Cancel' : 'Close'}
            </button>
          </>
        )}
      </dialog>
    </>
  );
}
