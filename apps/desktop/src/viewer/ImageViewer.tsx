import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Icon, IconButton } from '@explorer/ui';
import type { PreviewTarget } from '../workspaces/NativeDirectory';
import type { Images, Photo } from './images';
import { fit, type Camera } from './geometry';
import { Miniature, Pane, type Controls } from './Pane';
import { materialPlatform } from '../shell/material';
import './viewer.css';
import './mac-viewer.css';

export interface Review {
  reference?: Photo;
  initialFull: boolean;
  first: number;
  last: number;
  isRaw: (index: number) => boolean;
  controls: (index: number) => React.ReactNode;
  shortcut: (index: number, key: string) => boolean;
}
type Props = {
  review?: Review | undefined;
  target: PreviewTarget;
  images: Images;
  close: () => void;
  full: boolean;
  toggle: () => void;
};
export function ImageViewer({ review, target, images, close, full, toggle }: Props) {
  const { index, snapshot, entry } = target;
  const mac = materialPlatform(navigator.platform) === 'mac';
  const [strip, setStrip] = useState<Photo[]>([target]);
  const [pinned, setPin] = useState<Photo | undefined>(review?.reference);
  const [sensor, setSensor] = useState<number>();
  // The grid publishes its new selection one effect after pinning.
  const pin = pinned?.index === index ? undefined : pinned;
  const [left, setLeft] = useState(false);
  const [sync, setSync] = useState(true);
  const [a, setA] = useState(fit),
    [b, setB] = useState(fit);
  const [inspect, setInspect] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [notice, setNotice] = useState('');
  const [scanning, setScanning] = useState(false);
  const controls = useRef<Controls>(null);
  const root = useRef<HTMLElement>(null);
  const scan = useRef<AbortController | null>(null);
  const selected = left && pin ? pin : target;
  const current = selected.index;
  const highlighted = mac ? selected : target;
  const sideFor = (photo: Photo) => {
    if (!mac || !pin) return;
    if (photo.index === pin.index) return 'A';
    if (photo.index === index) return 'B';
  };
  const camera = left ? a : b;
  const change = (side: boolean, next: Camera) => {
    if (side || sync) setA(next);
    if (!side || sync) setB(next);
  };
  const set = (next: Camera) => change(left, next);
  const reset = (zoom: number | null) => set({ ...fit, turn: camera.turn, zoom });
  const rotate = (direction: number) =>
    set({
      ...camera,
      turn: (camera.turn + direction + 4) % 4,
      x: direction === 1 ? 1 - camera.y : camera.y,
      y: direction === 1 ? camera.x : 1 - camera.x,
    });
  useEffect(() => {
    const abort = new AbortController();
    setNotice('');
    setScanning(false);
    void Promise.all([images.nearby(-1, abort.signal), images.nearby(1, abort.signal)])
      .then(([before, after]) => {
        if (!abort.signal.aborted) setStrip([...before.reverse(), { index, entry }, ...after]);
      })
      .catch(() => {
        if (!abort.signal.aborted) setNotice('Could not load nearby images.');
      });
    return () => {
      abort.abort();
      scan.current?.abort();
    };
  }, [images, entry, index]);
  useEffect(() => {
    root.current
      ?.querySelector('.iv-strip [aria-current]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [strip, highlighted.index]);
  const choose = useCallback(
    (photo: Photo) => {
      if (photo.index === pin?.index) {
        setLeft(true);
        return;
      }
      setLeft(false);
      if (photo.index === index) return;
      if (!pin || !sync) setB(fit);
      if (root.current?.querySelector('.iv-canvas:focus')) root.current.focus();
      images.select(photo);
    },
    [images, pin, index, sync],
  );
  const move = useCallback(
    (step: -1 | 1, compare = false) => {
      if (scanning) return;
      const next =
        step === 1
          ? strip.find((p) => p.index > index)
          : [...strip].reverse().find((p) => p.index < index);
      const finish = (photo?: Photo) => {
        if (!photo) {
          setPlaying(false);
          setNotice(step === 1 ? 'No next image.' : 'No previous image.');
          return;
        }
        if (compare) {
          setPin({ index, entry });
          setA(b);
          setSync(true);
        }
        if (photo.index === pin?.index) {
          setPin({ index, entry });
          setA(b);
          setB(a);
          images.select(photo);
          setLeft(false);
        } else if (compare) {
          images.select(photo);
          setLeft(false);
        } else choose(photo);
      };
      if (next) {
        finish(next);
        return;
      }
      const abort = new AbortController();
      scan.current = abort;
      setScanning(true);
      void images
        .nearby(step, abort.signal, true)
        .then((found) => {
          if (!abort.signal.aborted) finish(found[0]);
        })
        .catch(() => {
          if (!abort.signal.aborted) {
            setPlaying(false);
            setNotice('Folder unavailable. Refresh to retry.');
          }
        })
        .finally(() => {
          if (!abort.signal.aborted) setScanning(false);
        });
    },
    [scanning, strip, index, entry, b, a, pin, images, choose],
  );
  useEffect(() => {
    if (!playing || scanning) return;
    const id = setTimeout(() => move(1), 4000);
    return () => clearTimeout(id);
  }, [playing, move, scanning]);
  const compare = () => {
    setPlaying(false);
    if (pin) {
      setPin(undefined);
      setLeft(false);
      return;
    }
    move(strip.some((p) => p.index > index) || !strip.some((p) => p.index < index) ? 1 : -1, true);
  };
  const play = () => {
    setPlaying(!playing);
    if (!playing) {
      setPin(undefined);
      setLeft(false);
      setB(fit);
      setNotice('');
    }
  };
  const key = (event: KeyboardEvent<HTMLElement>) => {
    event.stopPropagation();
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const k = event.key.toLowerCase();
    if (review?.shortcut(current, k)) {
      event.preventDefault();
      return;
    }
    if (k === ' ' && (event.target as HTMLElement).closest('button,summary')) return;
    if (event.shiftKey && k.startsWith('arrow')) {
      controls.current?.pan(
        k === 'arrowleft' ? 64 : k === 'arrowright' ? -64 : 0,
        k === 'arrowup' ? 64 : k === 'arrowdown' ? -64 : 0,
      );
    } else
      switch (k) {
        case 'arrowleft':
        case 'arrowright':
          setPlaying(false);
          move(k === 'arrowleft' ? -1 : 1);
          break;
        case '+':
        case '=':
          controls.current?.zoom(1.25);
          break;
        case '-':
          controls.current?.zoom(0.8);
          break;
        case '0':
          reset(null);
          break;
        case '1':
          reset(1);
          break;
        case 'r':
          rotate(event.shiftKey ? -1 : 1);
          break;
        case 'f':
          toggle();
          break;
        case 'i':
          setInspect(!inspect);
          break;
        case 'c':
          compare();
          break;
        case 's':
          play();
          break;
        case ' ':
          if (!event.repeat) close();
          break;
        default:
          return;
      }
    event.preventDefault();
  };
  // Keyed neighbours retain decoded single-use PNGs when promoted into the viewport.
  const prev = [...strip].reverse().find((p) => p.index < index),
    next = strip.find((p) => p.index > index);
  const visible = pin ? [pin, target] : [target];
  const panes = [
    ...visible,
    ...[prev, next].filter(
      (p): p is Photo =>
        !!p &&
        p.index !== pin?.index &&
        p.entry.bytes != null &&
        Number(p.entry.bytes) <= 64 * 1024 * 1024,
    ),
  ];
  // Keep a distant reference reachable when the moving neighbourhood changes.
  const thumbnails =
    mac && pin && !strip.some((photo) => photo.index === pin.index) ? [pin, ...strip] : strip;
  return (
    <section
      ref={root}
      className="file-preview iv"
      aria-label="Image viewer"
      onKeyDown={key}
      tabIndex={-1}
    >
      <header className="iv-bar">
        <IconButton
          label="Previous image"
          disabled={scanning || index === (review?.first ?? 0)}
          onClick={() => {
            setPlaying(false);
            move(-1);
          }}
        >
          <Icon name="back" />
        </IconButton>
        <IconButton
          label="Next image"
          disabled={scanning || index === (review?.last ?? target.total - 1)}
          onClick={() => {
            setPlaying(false);
            move(1);
          }}
        >
          <Icon name="forward" />
        </IconButton>
        <strong aria-live="polite" title={highlighted.entry.name}>
          {highlighted.entry.name}
        </strong>
        <button aria-pressed={!!pin} onClick={compare} title="Side-by-side comparison (C)">
          <Icon name="compare" />
          <span>Compare</span>
        </button>
        {review?.isRaw(current) && (
          <button
            aria-pressed={sensor === current}
            title="Use the system RAW decoder for this image"
            onClick={() => setSensor(sensor === current ? undefined : current)}
          >
            {sensor === current ? 'Use embedded preview' : 'Decode full RAW'}
          </button>
        )}
        <button aria-pressed={playing} onClick={play} title="Advance every 4 seconds (S)">
          {mac && <Icon name={playing ? 'pause' : 'play'} />}
          <span>{playing ? 'Pause' : 'Slideshow'}</span>
        </button>
        <button
          aria-pressed={inspect}
          onClick={() => setInspect(!inspect)}
          title="Metadata and histograms (I)"
        >
          <Icon name="info" />
          <span>Info</span>
        </button>
        <button onClick={toggle} title={full ? 'Exit full screen (F)' : 'Full screen (F)'}>
          {mac && <Icon name={full ? 'collapse' : 'expand'} />}
          <span>{full ? 'Exit full screen' : 'Full screen'}</span>
        </button>
        <IconButton label="Close image viewer" onClick={close}>
          <Icon name="close" />
        </IconButton>
      </header>
      <div className="iv-stage">
        {panes.map((photo) => {
          const reference = photo.index === pin?.index;
          const hidden = !reference && photo.index !== index;
          const fullRaw = !hidden && sensor === photo.index;
          const active = !hidden && reference === left;
          return (
            <Pane
              key={photo.index + String(fullRaw)}
              fullRaw={fullRaw}
              photo={photo}
              snapshot={snapshot}
              hidden={hidden}
              active={active}
              compare={!!pin}
              side={sideFor(photo)}
              inspect={inspect}
              camera={reference ? a : b}
              change={(next) => change(reference, next)}
              activate={() => setLeft(reference)}
              controls={active ? controls : null}
            />
          );
        })}
      </div>
      {(notice || scanning) && (
        <span role="status" className="iv-notice">
          {scanning ? 'Looking for images…' : notice}
        </span>
      )}
      <div className="iv-bar iv-tools" role="group" aria-label="View controls">
        {pin && (
          <button
            title="Sync zoom & pan"
            aria-pressed={sync}
            onClick={() => {
              if (!sync) {
                setA(camera);
                setB(camera);
              }
              setSync(!sync);
            }}
          >
            {mac && <Icon name="linked" />}
            <span>Sync zoom &amp; pan</span>
          </button>
        )}
        <button
          aria-pressed={camera.zoom === null}
          title={review ? 'Fit to window' : 'Fit to window (0)'}
          onClick={() => reset(null)}
        >
          Fit to window
        </button>
        <button aria-label="Zoom out" onClick={() => controls.current?.zoom(0.8)}>
          {mac ? <Icon name="minus" /> : '−'}
        </button>
        <button
          aria-pressed={camera.zoom === 1}
          title={review ? 'Actual size' : 'Actual size (1)'}
          onClick={() => reset(1)}
        >
          100%
        </button>
        <button aria-label="Zoom in" onClick={() => controls.current?.zoom(1.25)}>
          {mac ? <Icon name="plus" /> : '+'}
        </button>
        <button aria-label="Rotate left" title="Rotate left (Shift+R)" onClick={() => rotate(-1)}>
          {mac ? <Icon name="rotateLeft" /> : '↶'}
        </button>
        <button aria-label="Rotate right" title="Rotate right (R)" onClick={() => rotate(1)}>
          {mac ? <Icon name="rotateRight" /> : '↷'}
        </button>
      </div>
      {review?.controls(current)}
      <nav className="iv-strip" aria-label="Filmstrip">
        {thumbnails.map((photo) => (
          <button
            key={photo.index}
            title={photo.entry.name}
            aria-label={photo.entry.name}
            aria-current={photo.index === highlighted.index ? true : undefined}
            data-side={sideFor(photo)}
            className={pin?.index === photo.index ? 'iv-pin' : ''}
            onClick={() => {
              setPlaying(false);
              choose(photo);
            }}
          >
            <Miniature photo={photo} snapshot={snapshot} />
            <small>{photo.entry.name}</small>
          </button>
        ))}
      </nav>
    </section>
  );
}
