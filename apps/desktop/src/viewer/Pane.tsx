import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { loadPreview } from '../gateway';
import type { Photo } from './images';
import { layout, fit, type Camera, type Size } from './geometry';
import { Information } from './Information';
import { Detail } from './Detail';
import { FileVisual } from '../features/FileVisual';

export function Miniature({
  photo,
  snapshot,
  pixels = 128,
  prefetch = false,
}: {
  photo: Photo;
  snapshot: string;
  pixels?: number;
  prefetch?: boolean;
}) {
  return (
    <FileVisual
      thumbnail
      pixels={pixels}
      prefetch={prefetch}
      file={{
        thumbnailSnapshot: snapshot,
        id: photo.index,
        name: photo.entry.name,
        icon: 'image',
        kind: 'File',
        size: '',
        bytes: 0,
        modified: '',
      }}
    />
  );
}
export type Controls = { zoom: (factor: number) => void; pan: (x: number, y: number) => void };
type Props = {
  photo: Photo;
  snapshot: string;
  hidden: boolean;
  active: boolean;
  compare: boolean;
  side: 'A' | 'B' | undefined;
  inspect: boolean;
  fullRaw: boolean;
  camera: Camera;
  change: (next: Camera) => void;
  activate: () => void;
  controls: Ref<Controls> | null;
};
export function Pane({
  photo,
  snapshot,
  hidden,
  active,
  compare,
  side,
  inspect,
  fullRaw,
  camera,
  change,
  activate,
  controls,
}: Props) {
  const { index, entry } = photo;
  const [background, setBackground] = useState(hidden);
  const started = useRef(false);
  // Promote a neighbour immediately when selected during the idle delay.
  useEffect(() => {
    if (!hidden && !started.current) setBackground(false);
  }, [hidden]);
  const [attempt, retry] = useState(0);
  const [view, setView] = useState<Awaited<ReturnType<typeof loadPreview>>>();
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [partial, setPartial] = useState(false);
  const failed = useCallback(() => setPartial(true), []);
  const host = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [size, setSize] = useState<Size>({ width: 1, height: 1, dpr: 1 });
  useEffect(() => {
    const abort = new AbortController();
    setError('');
    setView(undefined);
    setReady(false);
    setPartial(false);
    const prefetch = background && attempt === 0;
    const timer = setTimeout(
      () => {
        started.current = true;
        void loadPreview(snapshot, index, 1, abort.signal, { prefetch, fullRaw })
          .then((result) => {
            if (abort.signal.aborted) return;
            if (!result.image || !result.url) setError(result.error || 'Image unavailable.');
            else setView(result);
          })
          .catch(() => {
            if (!abort.signal.aborted)
              setError('Could not load image. Refresh the folder or retry.');
          });
      },
      prefetch ? 180 : 0,
    );
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [snapshot, index, attempt, background, fullRaw]);
  useEffect(() => {
    if (hidden) return;
    const node = host.current!;
    const update = () =>
      setSize({
        width: Math.max(1, node.clientWidth),
        height: Math.max(1, node.clientHeight),
        dpr: window.devicePixelRatio || 1,
      });
    const observer = new ResizeObserver(update);
    update();
    observer.observe(node);
    // Keep trackpad pinch gestures inside the image even on hosts with page zoom.
    const preventPageZoom = (e: WheelEvent) => e.preventDefault();
    node.addEventListener('wheel', preventPageZoom, { passive: false });
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      node.removeEventListener('wheel', preventPageZoom);
      window.removeEventListener('resize', update);
    };
  }, [hidden]);
  const info = view?.image;
  const frame = info ? layout(info, size, camera) : undefined;
  useImperativeHandle(controls, () => ({
    zoom: (factor) => {
      if (frame) change(frame.zoom(factor));
    },
    pan: (x, y) => {
      if (frame) change(frame.pan(x, y));
    },
  }));
  return (
    <>
      <section
        hidden={hidden}
        aria-label={entry.name}
        className={'iv-pane' + (active && compare ? ' is-active' : '')}
        onFocus={activate}
        onPointerDown={activate}
      >
        <div
          ref={host}
          tabIndex={hidden ? -1 : 0}
          className="iv-canvas"
          aria-label={'View ' + entry.name}
          onWheel={(e) => {
            if (!frame) return;
            const box = e.currentTarget.getBoundingClientRect();
            const delta = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
            activate();
            change(
              frame.zoom(
                Math.exp(-Math.max(-300, Math.min(300, delta)) * (e.ctrlKey ? 0.01 : 0.002)),
                e.clientX - box.left - box.width / 2,
                e.clientY - box.top - box.height / 2,
              ),
            );
          }}
          onDoubleClick={() =>
            change({ ...fit, turn: camera.turn, zoom: camera.zoom === null ? 1 : null })
          }
          onPointerDown={(e) => {
            if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
            e.currentTarget.focus();
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerMove={(e) => {
            const last = drag.current;
            if (!frame || !last || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            change(frame.pan(e.clientX - last.x, e.clientY - last.y));
            drag.current = { x: e.clientX, y: e.clientY };
          }}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
        >
          {error ? (
            <div className="iv-message" role="alert">
              {error}
              <button onClick={() => retry((n) => n + 1)}>Retry</button>
            </div>
          ) : (
            <>
              {!ready && !hidden && (
                <div className="iv-loading">
                  <Miniature photo={photo} snapshot={snapshot} pixels={512} />
                  <span role="status">Loading image…</span>
                </div>
              )}
              {info && frame && (
                <div
                  className="iv-raster"
                  style={{ width: info.width, height: info.height, transform: frame.transform }}
                >
                  <img
                    className="iv-base"
                    draggable={false}
                    alt={entry.name}
                    decoding="async"
                    src={view.url}
                    onLoad={() => setReady(true)}
                    onError={() => setError('Image could not be displayed.')}
                  />
                  {ready && !hidden && (
                    <Detail
                      fullRaw={fullRaw}
                      tiles={frame.tiles}
                      snapshot={snapshot}
                      index={index}
                      failed={failed}
                    />
                  )}
                </div>
              )}
            </>
          )}
        </div>
        <div className="iv-caption">
          {side && (
            <span
              className="iv-side"
              aria-label={side === 'A' ? 'Reference image' : 'Comparison image'}
            >
              {side}
            </span>
          )}
          <b title={entry.name}>{entry.name}</b>
          {info && frame && (
            <>
              <span>
                {fullRaw ? 'Full RAW · ' : info.raw ? 'RAW preview · ' : ''}
                {info.width} × {info.height}
              </span>
              <span>{Number(frame.percent.toFixed(1))}%</span>
            </>
          )}
          {partial && <span role="status">Some detail unavailable</span>}
        </div>
      </section>
      {inspect && active && (
        <Information fullRaw={fullRaw} info={info ?? undefined} photo={photo} />
      )}
    </>
  );
}
