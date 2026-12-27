import { FolderIcon } from '../shell/Visuals';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Button, Icon, IconButton } from '@explorer/ui';
import { loadPreview, enterPreviewFullscreen } from '../gateway';
import { formatBytes, displayPath } from '../features/file-format';
import { availabilityLabel, isResident } from '../features/availability';
import { FileVisual } from '../features/FileVisual';
import { fileExtension } from '../features/media-formats';
import { InspectorMetadata } from './InspectorMetadata';
import type { PreviewTarget, NativeEntry } from '../workspaces/NativeDirectory';
import { ImageViewer, type Review } from '../viewer/ImageViewer';
import { isImage } from '../viewer/images';
import { DocumentView } from './Document';
import { materialPlatform } from '../shell/material';
import './preview.css';
import './mac-preview.css';

function Properties({ entry }: { entry: NativeEntry }) {
  const date = (value: number | null | undefined) =>
    value == null || !Number.isFinite(value) || Math.abs(value) > 8.64e12
      ? 'Unknown'
      : new Date(value * 1000).toLocaleString();
  return (
    <dl>
      <dt>Kind</dt>
      <dd>{entry.kind}</dd>
      <dt>Logical size</dt>
      <dd>{formatBytes(entry.bytes)}</dd>
      {entry.availability && (
        <>
          <dt>Availability</dt>
          <dd>{availabilityLabel(entry) || 'Local'}</dd>
        </>
      )}
      <dt>Modified</dt>
      <dd>{date(entry.modified)}</dd>
      <dt>Created</dt>
      <dd>{date(entry.created)}</dd>
      <dt>Read-only attribute</dt>
      <dd>{entry.readOnly == null ? 'Unknown' : entry.readOnly ? 'Yes' : 'No'}</dd>
      {entry.permissions && (
        <>
          <dt>Permissions</dt>
          <dd>{entry.permissions}</dd>
        </>
      )}
    </dl>
  );
}

type View = Awaited<ReturnType<typeof loadPreview>>;
function Playback({ view, name, failed }: { view: View; name: string; failed: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const media = host.current?.querySelector('audio,video') as HTMLMediaElement | null;
    if (!media || !view.url) return;
    media.src = view.url;
    return () => {
      media.pause();
      media.removeAttribute('src');
      media.load();
    };
  }, [view.url]);
  return (
    <div ref={host} className="preview-viewport preview-media">
      {view.kind === 'video' ? (
        <video controls playsInline preload="metadata" aria-label={name} onError={failed} />
      ) : (
        <audio controls preload="metadata" aria-label={name} onError={failed} />
      )}
    </div>
  );
}

function Content({ target }: { target: PreviewTarget }) {
  const { snapshot, index, entry } = target;
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [view, setView] = useState<View>();
  const [error, setError] = useState('');
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (entry.kind !== 'File' || entry.error) return;
    const abort = new AbortController();
    setError('');
    setView(undefined);
    const timer = setTimeout(() => {
      void loadPreview(snapshot, index, page, abort.signal)
        .then((result) => {
          if (!abort.signal.aborted) setView(result);
        })
        .catch(() => {
          if (!abort.signal.aborted)
            setError('Preview unavailable. Try again or refresh the folder.');
        });
    }, 65);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [snapshot, index, page, entry.kind, entry.error, attempt]);
  const reason =
    entry.error ||
    error ||
    view?.error ||
    (entry.kind !== 'File' ? 'Only regular files can be previewed.' : '');
  if (reason)
    return (
      <div className="preview-viewport preview-message">
        <Icon name={entry.kind === 'Directory' ? 'folder' : 'document'} />
        <span role="status">{reason}</span>
        {entry.kind === 'File' && !entry.error && (
          <Button onClick={() => retry((n) => n + 1)}>Retry preview</Button>
        )}
        {page > 1 && <Button onClick={() => setPage(page - 1)}>Previous page</Button>}
      </div>
    );
  if (!view)
    return (
      <div className="preview-viewport preview-message" role="status">
        Loading preview…
      </div>
    );
  const badMedia = () =>
    setError('Playback unavailable. The system may not support this container or codec.');
  const hint = (
    {
      docx: 'Document text',
      pptx: 'Slide text',
      xlsx: 'Sheet 1 · cached values',
      rtf: 'Plain text',
      md: 'Markdown source',
      markdown: 'Markdown source',
      gif: 'First frame',
      tif: 'First image',
      tiff: 'First image',
    } as Record<string, string>
  )[view.extension];
  const mac = materialPlatform(navigator.platform) === 'mac';
  const options = (
    <div className="preview-tools preview-options">
      <span className="preview-format">{hint ?? view.extension.toUpperCase()}</span>
      {view.zoom && (
        <div className="preview-tools preview-zoom" role="group" aria-label="Zoom">
          <Button aria-label="Zoom out" disabled={zoom <= 50} onClick={() => setZoom(zoom - 25)}>
            {mac ? <Icon name="minus" /> : '−'}
          </Button>
          <Button aria-label="Reset zoom" title="Reset zoom" onClick={() => setZoom(100)}>
            {zoom}%
          </Button>
          <Button aria-label="Zoom in" disabled={zoom >= 400} onClick={() => setZoom(zoom + 25)}>
            {mac ? <Icon name="plus" /> : '+'}
          </Button>
        </div>
      )}
    </div>
  );
  const documentTools = mac && !view.playback && !view.url;
  return (
    <>
      {!documentTools && options}
      {view.playback ? (
        <Playback view={view} name={entry.name} failed={badMedia} />
      ) : view.url ? (
        <div className="preview-viewport" tabIndex={0}>
          <div className="preview-raster" style={{ width: zoom + '%', height: zoom + '%' }}>
            <img
              alt={view.kind === 'pdf' ? `Page ${page} of ${view.pages}` : entry.name}
              src={view.url}
              onError={() => setError('The image could not be displayed.')}
            />
          </div>
        </div>
      ) : (
        <DocumentView view={view} zoom={zoom} tools={documentTools ? options : undefined} />
      )}
      {view.kind === 'pdf' && (
        <div className="preview-tools">
          <IconButton label="Previous page" disabled={page === 1} onClick={() => setPage(page - 1)}>
            <Icon name="back" />
          </IconButton>
          <span role="status">
            Page {page} / {view.pages}
          </span>
          <IconButton
            label="Next page"
            disabled={page === view.pages}
            onClick={() => setPage(page + 1)}
          >
            <Icon name="forward" />
          </IconButton>
        </div>
      )}
    </>
  );
}

function Viewer({
  target,
  open,
  close,
  full,
  toggle,
}: {
  target: PreviewTarget;
  open?: () => void;
  close?: () => void;
  full?: boolean;
  toggle?: () => void;
}) {
  const mac = materialPlatform(navigator.platform) === 'mac';
  const fullLabel = full ? 'Exit full screen' : 'Full screen';
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const navigation = useRef<AbortController | null>(null);
  const { entry, index, snapshot, total } = target;
  useEffect(() => {
    setNotice('');
    setLoading(false);
    return () => {
      navigation.current?.abort();
    };
  }, [index, snapshot]);
  const move = (step: number) => {
    if (loading) return;
    const abort = new AbortController();
    navigation.current = abort;
    setLoading(true);
    void target
      .move(step, abort.signal)
      .then((moved) => {
        if (!moved && !abort.signal.aborted)
          setNotice(step < 0 ? 'No previous file.' : 'No next file.');
      })
      .catch(() => {
        if (!abort.signal.aborted) setNotice('Could not read the next directory page.');
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
  };
  const key = (event: KeyboardEvent<HTMLElement>) => {
    const source = event.target as HTMLElement;
    if (close) event.stopPropagation();
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f') {
      const search = event.currentTarget.querySelector<HTMLInputElement>('input[type="search"]');
      if (search) {
        event.preventDefault();
        search.focus();
        search.select();
      }
      return;
    }
    if (
      source.closest('input,video,audio,summary') ||
      event.altKey ||
      event.metaKey ||
      event.ctrlKey
    )
      return;
    if (event.key === ' ' && !source.closest('button') && (close || open)) {
      event.preventDefault();
      if (!event.repeat) (close ?? open)?.();
    }
    if (close && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
    }
  };
  return (
    <section
      className="file-preview native-inspector"
      aria-label="File preview"
      onKeyDown={key}
      tabIndex={-1}
    >
      <div className="preview-tools preview-heading">
        <div className="preview-tools">
          <IconButton
            label="Previous file"
            title="Previous file"
            disabled={!index || loading}
            onClick={() => move(-1)}
          >
            <Icon name="back" />
          </IconButton>
          <IconButton
            label="Next file"
            title="Next file"
            disabled={index + 1 >= total || loading}
            onClick={() => move(1)}
          >
            <Icon name="forward" />
          </IconButton>
        </div>
        {mac && !close && !open && (
          <span className="preview-position">
            {(index + 1).toLocaleString()} / {total.toLocaleString()}
          </span>
        )}
        {close && (
          <strong title={entry.name} aria-live="polite">
            {entry.name}
          </strong>
        )}
        {open && (
          <Button onClick={open} title="Space">
            <Icon name="quickPreview" />
            {isImage(entry) ? 'Open image viewer' : 'Quick preview'}
          </Button>
        )}
        {toggle &&
          (mac ? (
            <IconButton label={fullLabel} title={fullLabel} onClick={toggle}>
              <Icon name={full ? 'collapse' : 'expand'} />
            </IconButton>
          ) : (
            <Button onClick={toggle}>{fullLabel}</Button>
          ))}
        {close && (
          <IconButton label="Close preview" onClick={close}>
            <Icon name="close" />
          </IconButton>
        )}
      </div>
      {notice && <span role="status">{notice}</span>}
      <Content key={snapshot + ':' + index} target={target} />
      {close && (
        <details className="preview-properties">
          <summary>Properties · {formatBytes(entry.bytes)}</summary>
          <Properties entry={entry} />
        </details>
      )}
    </section>
  );
}

export function PreviewPanel({
  mark = '',
  target,
  open,
  queue,
  system,
}: {
  target: PreviewTarget;
  open: () => void;
  mark?: string;
  queue: () => void;
  system?: () => void;
}) {
  const { entry, snapshot, index } = target;
  const allowed = target.previewAllowed !== false && isResident(entry);
  const image = allowed && isImage(entry);
  const file = entry.kind === 'File';
  const extension = fileExtension(entry.name);
  const artwork = {
    id: index,
    name: entry.name,
    kind: entry.kind,
    extension,
    size: formatBytes(entry.bytes),
    icon: 'document' as const,
    bytes: 0,
    modified: '',
    windows: 'Windows' in entry.path,
    ...(image ? { thumbnailSnapshot: snapshot } : {}),
  };
  return (
    <div className="native-inspector inspector-panel" key={`${snapshot}:${index}`}>
      {entry.kind === 'Directory' ? (
        <div className="inspector-media">
          <FolderIcon name={entry.name} windows={'Windows' in entry.path} mark={mark} />
        </div>
      ) : image || !allowed || !file ? (
        <div className="inspector-media">
          <FileVisual file={artwork} thumbnail pixels={512} />
        </div>
      ) : (
        <Viewer target={target} />
      )}
      <div className="inspector-identity-block">
        <h3 title={entry.name}>
          <bdi>{entry.name}</bdi>
        </h3>
        <p>
          {entry.kind === 'Directory'
            ? 'Folder'
            : extension
              ? extension.toUpperCase() + ' file'
              : entry.kind}
          {entry.bytes != null && ` · ${formatBytes(entry.bytes)}`}
        </p>
        {!allowed && (
          <p className="inspector-note" role="status">
            {availabilityLabel(entry) || 'Preview not available for this location.'}
          </p>
        )}
      </div>
      <div className="inspector-actions" role="group" aria-label="Selected item actions">
        {allowed && file && (
          <Button onClick={open} title="Space">
            <Icon name="quickPreview" />
            {image ? 'Open image viewer' : 'Quick preview'}
          </Button>
        )}
        {system && (
          <Button onClick={system} aria-label="Selected item system actions">
            <Icon name="more" />
            System actions
          </Button>
        )}
        <Button onClick={queue}>
          <Icon name="checklist" />
          Add to review queue
        </Button>
      </div>
      <section className="inspector-section" aria-label="File properties">
        <h4>Details</h4>
        <Properties entry={entry} />
        <details className="inspector-metadata-group">
          <summary>Location</summary>
          <p className="inspector-path" title={displayPath(entry.path)}>
            <bdi>{displayPath(entry.path)}</bdi>
          </p>
        </details>
      </section>
      {image && <InspectorMetadata key={`${snapshot}:${index}`} target={target} />}
    </div>
  );
}

export function PreviewDialog({
  target,
  close,
  review,
}: {
  target: PreviewTarget;
  close: () => void;
  review?: Review;
}) {
  const image = isImage(target.entry) && target.images;
  const dialog = useRef<HTMLDialogElement>(null);
  const [full, setFull] = useState(review?.initialFull ?? false);
  useEffect(() => {
    const node = dialog.current!;
    const previous = document.activeElement as HTMLElement | null;
    const selectedGrid = document.querySelector<HTMLElement>(
      '.native-directory [role="grid"]:has([aria-selected="true"])',
    );
    node.showModal();
    node.querySelector<HTMLElement>('.file-preview')?.focus();
    return () => {
      node.close();
      (previous?.isConnected && previous !== document.body ? previous : selectedGrid)?.focus();
    };
  }, []);
  useEffect(() => {
    const node = dialog.current;
    if (node && !node.contains(document.activeElement))
      node.querySelector<HTMLElement>('.file-preview')?.focus();
  }, [image]);
  useEffect(() => {
    if (!full) return;
    const restore = enterPreviewFullscreen().catch(() => undefined);
    return () => {
      void restore.then((exit) => exit?.()).catch(() => {});
    };
  }, [full]);
  return (
    <dialog
      ref={dialog}
      aria-label="Quick preview"
      className={'preview-dialog' + (image ? ' image-dialog' : '') + (full ? ' preview-full' : '')}
      onCancel={(e) => {
        e.preventDefault();
        if (full) setFull(false);
        else close();
      }}
    >
      {image ? (
        <ImageViewer
          key={target.snapshot}
          target={target}
          review={review}
          images={image}
          close={close}
          full={full}
          toggle={() => setFull(!full)}
        />
      ) : (
        <Viewer target={target} close={close} full={full} toggle={() => setFull(!full)} />
      )}
    </dialog>
  );
}
