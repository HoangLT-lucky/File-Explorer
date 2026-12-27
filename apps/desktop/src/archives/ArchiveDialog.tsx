import { useEffect, useRef, useState } from 'react';
import { Button, Icon } from '@explorer/ui';
import {
  errorMessage,
  type ArchiveFormat,
  type ArchiveLimits,
  type ArchivePage,
  type ArchiveRequest,
} from '@explorer/contracts';
import { useStoredState } from '../hooks/useStoredState';
import { manageArchive } from '../gateway';
import { selectedIndices, type Selection } from '../features/selection';
import { formatBytes } from '../features/file-format';
import type { PageCache } from '../features/explorer-model';
import { materialPlatform } from '../shell/material';
import './archives.css';
import './mac-archives.css';

const formats: Record<ArchiveFormat, string> = {
  Zip: 'zip',
  Tar: 'tar',
  TarGz: 'tar.gz',
  Gzip: 'gz',
  Seven: '7z',
};
const fields = [
  ['entries', 'Entries', 20000],
  ['depth', 'Path depth', 64],
  ['memberMib', 'Per file (MiB)', 2048],
  ['totalMib', 'Total (MiB)', 2048],
  ['ratio', 'Expansion ratio', 2000],
  ['seconds', 'Seconds', 1800],
] as const;
const defaults = {
  entries: 10000,
  depth: 32,
  memberMib: 256,
  totalMib: 1024,
  ratio: 200,
  seconds: 300,
};
function valid(v: unknown): v is ArchiveLimits {
  const l = v as ArchiveLimits;
  return (
    !!l &&
    fields.every(([key, , max]) => Number.isInteger(l[key]) && l[key] > 0 && l[key] <= max) &&
    l.memberMib <= l.totalMib
  );
}
const suffix = /\.(tar\.gz|zip|tar|tgz|gz|gzip|7z)$/i;

export function ArchiveDialog({
  readOnly = false,
  snapshot,
  selection,
  total,
  cache,
  refresh,
}: {
  readOnly?: boolean;
  snapshot: string;
  selection: Selection;
  total: number;
  cache: PageCache;
  refresh: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const running = useRef<AbortController | null>(null);
  const [indices, setIndices] = useState<number[]>([]);
  const [limits, setLimits] = useStoredState<ArchiveLimits>(
    'explorer.archive.limits',
    defaults,
    valid,
  );
  const [create, setCreate] = useState(false);
  const [format, setFormat] = useState<ArchiveFormat>('Zip');
  const [level, setLevel] = useState(5);
  const [password, setPassword] = useState('');
  const [both, setBoth] = useState(false);
  const [name, setName] = useState('');
  const [page, setPage] = useState<ArchivePage>();
  const mac = materialPlatform(navigator.platform) === 'mac';
  const [preview, setPreview] = useState<{ path: string; data: ArchivePage }>();
  const [paths, setPaths] = useState<string[]>([]);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [output, setOutput] = useState('');
  const [source, setSource] = useState('');
  useEffect(() => () => running.current?.abort(), []);
  function open() {
    const list = selectedIndices(selection, total, 257);
    const file = list.length === 1 ? (cache.get(list[0]!)?.name ?? '') : '';
    setIndices(list);
    setSource(file);
    setCreate(!readOnly && !suffix.test(file));
    setName('Archive');
    setBoth(false);
    setError('');
    setPassword('');
    setOutput('');
    setPaths([]);
    setPage(undefined);
    setPreview(undefined);
    dialog.current?.showModal();
  }
  async function run(action: ArchiveRequest['action']) {
    if (running.current) return;
    const task = new AbortController();
    running.current = task;
    setProgress('Preparing…');
    setError('');
    setPreview(undefined);
    try {
      const result = await manageArchive(snapshot, action, task.signal, setProgress);
      if (result.output) {
        setOutput(result.output);
        setPassword('');
        return;
      }
      task.signal.throwIfAborted();
      if (action.type === 'preview') setPreview({ path: action.path, data: result });
      else {
        if (action.type === 'open') setName(source.replace(suffix, '') || 'Extracted');
        setPage(result);
      }
    } catch (e) {
      setError(task.signal.aborted ? 'Cancelled.' : errorMessage(e));
    } finally {
      running.current = null;
      setProgress('');
    }
  }
  const browse = (parent: string, offset = 0) =>
    page && void run({ type: 'list', parent, offset, scan: page.scan });
  const extract = (all: boolean) =>
    page &&
    void run({
      type: 'extract',
      all,
      paths: all ? [] : paths,
      scan: page.scan,
      both,
      name,
      password,
    });
  const canSelect = indices.length > 0 && indices.length <= 256;
  const encrypted = create
    ? format === 'Zip' || format === 'Seven'
    : /\.(zip|7z)$/i.test(source) || !source;
  return (
    <>
      <Button title="Archives" aria-label="Archives" onClick={open}>
        <Icon name="archive" />
        <span>Archives</span>
      </Button>
      <dialog
        aria-label="Archives"
        className="archive-dialog"
        ref={dialog}
        onKeyDown={(e) => e.stopPropagation()}
        onCancel={(e) => {
          if (running.current) {
            e.preventDefault();
            running.current.abort();
          }
        }}
        onClose={() => {
          setPassword('');
          setPage(undefined);
          setPreview(undefined);
          setPaths([]);
          if (output) refresh();
        }}
      >
        <header className="archive-header">
          <div className="archive-title">
            <Icon name="archive" />
            <h2>{page ? 'Archive contents' : 'Archives'}</h2>
          </div>
          <Button disabled={!!progress} onClick={() => dialog.current?.close()}>
            Close
          </Button>
        </header>
        {output ? (
          <p role="status">
            Saved <strong>{output}</strong> in the current folder.
          </p>
        ) : !canSelect ? (
          <p>Select one archive to browse, or up to 256 files and folders to compress.</p>
        ) : (
          <fieldset className="archive-form" disabled={!!progress}>
            <div className="archive-scroll">
              {!page && (
                <div className="archive-mode" role="group" aria-label="Archive mode">
                  <Button
                    aria-pressed={!create}
                    disabled={indices.length !== 1}
                    onClick={() => {
                      setCreate(false);
                      setPassword('');
                      setError('');
                    }}
                  >
                    Browse &amp; extract
                  </Button>
                  <Button
                    aria-pressed={create}
                    disabled={readOnly}
                    onClick={() => {
                      setCreate(true);
                      setPassword('');
                      setError('');
                    }}
                  >
                    Create
                  </Button>
                </div>
              )}
              <p className="archive-source">
                <strong>{source || indices.length + ' selected'}</strong>
                {page
                  ? ' · Read only · ' + formatBytes(page.total) + ' unpacked'
                  : create
                    ? ' · Selected items, including contents of any folders'
                    : ' · ZIP, TAR, TAR.GZ, GZIP or 7Z'}
              </p>
              {page ? (
                <>
                  <div className="archive-actions">
                    <Button
                      disabled={!page.parent}
                      onClick={() => browse(page.parent.split('/').slice(0, -1).join('/'))}
                    >
                      Up
                    </Button>
                    <strong>/{page.parent}</strong>
                    <span>
                      {page.count
                        ? page.offset +
                          1 +
                          '–' +
                          (page.offset + page.entries.length) +
                          ' of ' +
                          page.count
                        : 'Empty folder'}
                    </span>
                    <Button
                      disabled={!page.offset}
                      onClick={() => browse(page.parent, page.offset - 64)}
                    >
                      Previous
                    </Button>
                    <Button
                      disabled={page.offset + page.entries.length >= page.count}
                      onClick={() => browse(page.parent, page.offset + 64)}
                    >
                      Next
                    </Button>
                  </div>
                  <div className="archive-browser">
                    <div className="archive-list">
                      {page.entries.map((item) => {
                        const checked = paths.includes(item.path);
                        return (
                          <div className="archive-row" key={item.path}>
                            <input
                              type="checkbox"
                              aria-label={'Select ' + item.path}
                              checked={checked}
                              disabled={!checked && paths.length >= 256}
                              onChange={() =>
                                setPaths(
                                  checked
                                    ? paths.filter((p) => p !== item.path)
                                    : [...paths, item.path],
                                )
                              }
                            />
                            <button
                              aria-current={mac && preview?.path === item.path ? 'true' : undefined}
                              title={item.path}
                              onClick={() =>
                                item.directory
                                  ? browse(item.path)
                                  : void run({
                                      type: 'preview',
                                      path: item.path,
                                      scan: page.scan,
                                      password,
                                    })
                              }
                            >
                              {mac && <Icon name={item.directory ? 'folder' : 'document'} />}
                              <bdi>
                                {item.path.split('/').at(-1)}
                                {item.directory ? '/' : ''}
                              </bdi>
                            </button>
                            <span>{item.directory ? 'Folder' : formatBytes(item.bytes)}</span>
                          </div>
                        );
                      })}
                    </div>
                    <section aria-label="Member preview">
                      {preview ? (
                        <>
                          <strong>{preview.path}</strong>
                          {preview.data.picture ? (
                            <img src={preview.data.picture} alt={preview.path} />
                          ) : (
                            <pre>{preview.data.excerpt}</pre>
                          )}
                        </>
                      ) : (
                        <p>
                          {mac && <Icon name="quickPreview" />}
                          Choose a file to preview an image, first PDF page, text or hex sample.
                          Check files or folders to extract them.
                        </p>
                      )}
                    </section>
                  </div>
                  <div className="archive-actions">
                    <span>{paths.length} selected across folders</span>
                    <Button disabled={!paths.length} onClick={() => setPaths([])}>
                      Clear selection
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  {create && (
                    <div className="archive-fields">
                      <label>
                        Format
                        <select
                          value={format}
                          onChange={(e) => {
                            setFormat(e.target.value as ArchiveFormat);
                            setLevel(5);
                            setPassword('');
                          }}
                        >
                          {Object.entries(formats).map(([key, ext]) => (
                            <option key={key} value={key}>
                              {key === 'Gzip' ? 'GZIP' : ext.toUpperCase()}
                            </option>
                          ))}
                        </select>
                      </label>
                      {format !== 'Tar' && (
                        <label>
                          Compression level
                          <select value={level} onChange={(e) => setLevel(Number(e.target.value))}>
                            {Array.from({ length: format === 'Seven' ? 7 : 10 }, (_, n) => (
                              <option key={n} value={n}>
                                {n}
                                {n === 0 ? (format === 'Seven' ? ' · Fastest' : ' · Store') : ''}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      {format === 'Gzip' && <span>One file only</span>}
                    </div>
                  )}
                  {encrypted && (
                    <label className="archive-password">
                      Password (optional)
                      <input
                        type="password"
                        autoComplete="off"
                        maxLength={256}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </label>
                  )}
                  {create && password && format === 'Zip' && (
                    <p>ZIP encrypts file contents. Names remain visible.</p>
                  )}
                  <details className="archive-advanced">
                    <summary>Advanced · Archive limits</summary>
                    <div className="archive-limits">
                      {fields.map(([key, label, max]) => (
                        <label key={key}>
                          {label}
                          <input
                            type="number"
                            min={1}
                            max={max}
                            value={limits[key] || ''}
                            onChange={(e) =>
                              setLimits({ ...limits, [key]: Number(e.target.value) })
                            }
                          />
                        </label>
                      ))}
                    </div>
                    <Button onClick={() => setLimits(defaults)}>Reset limits</Button>
                  </details>
                  {!valid(limits) && (
                    <p role="alert">
                      Use positive values within each limit. Per file must fit within Total.
                    </p>
                  )}
                </>
              )}
              {(create || page) && (
                <>
                  <div className="archive-fields archive-destination">
                    <label>
                      {page ? 'New folder' : 'Archive name'}
                      <div className="archive-name-field">
                        <input
                          maxLength={245}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                        />
                        {!page && <span>{'.' + formats[format]}</span>}
                      </div>
                    </label>
                    <label>
                      If name exists
                      <select
                        value={both ? 'both' : 'stop'}
                        onChange={(e) => setBoth(e.target.value === 'both')}
                      >
                        <option value="stop">Stop</option>
                        <option value="both">Keep both</option>
                      </select>
                    </label>
                  </div>
                  <p className="archive-destination-note">
                    Saved in the current folder. Existing items stay untouched.
                  </p>
                </>
              )}
            </div>
            <footer>
              {page ? (
                <>
                  <Button disabled={readOnly || !name.trim()} onClick={() => extract(true)}>
                    Extract all
                  </Button>
                  <Button
                    variant="primary"
                    disabled={readOnly || !name.trim() || !paths.length}
                    onClick={() => extract(false)}
                  >
                    Extract selected
                  </Button>
                </>
              ) : create ? (
                <Button
                  variant="primary"
                  disabled={
                    readOnly ||
                    !valid(limits) ||
                    !name.trim() ||
                    (format === 'Gzip' && indices.length !== 1)
                  }
                  onClick={() =>
                    void run({
                      type: 'create',
                      format,
                      level,
                      limits,
                      password,
                      indices,
                      both,
                      name,
                    })
                  }
                >
                  Create archive
                </Button>
              ) : (
                <Button
                  variant="primary"
                  disabled={!valid(limits)}
                  onClick={() => void run({ type: 'open', index: indices[0]!, limits, password })}
                >
                  Open archive
                </Button>
              )}
            </footer>
          </fieldset>
        )}
        {progress && (
          <div className="archive-actions archive-progress" role="status">
            <progress aria-label="Archive progress" />
            {progress}
            <Button onClick={() => running.current?.abort()}>Cancel operation</Button>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </dialog>
    </>
  );
}
