import { useEffect, useState } from 'react';
import { loadPreview } from '../gateway';
import type { Tile } from './geometry';

// Hold one slot until the webview has consumed its single-use PNG.
const queue = new Set<() => void>();
let running = 0;
function pump() {
  while (running < 2 && queue.size) {
    const next = queue.values().next().value!;
    queue.delete(next);
    running++;
    next();
  }
}
function TileImage({
  snapshot,
  index,
  tile,
  fullRaw,
  failed,
}: {
  snapshot: string;
  index: number;
  tile: Tile;
  fullRaw: boolean;
  failed: () => void;
}) {
  const { x, y, sample, ...style } = tile;
  const [src, setSrc] = useState<string>();
  const [error, setError] = useState(false);
  const [finish, setFinish] = useState<() => void>(() => () => {});
  useEffect(() => {
    const abort = new AbortController();
    let active = false;
    const release = () => {
      if (!active) return;
      active = false;
      running--;
      pump();
    };
    const run = () => {
      active = true;
      void loadPreview(snapshot, index, 1, abort.signal, {
        prefetch: false,
        fullRaw,
        tile: { x, y, sample },
      })
        .then((view) => {
          if (abort.signal.aborted) return;
          if (!view.url) throw new Error();
          setFinish(() => release);
          setSrc(view.url);
        })
        .catch(() => {
          release();
          if (!abort.signal.aborted) setError(true);
        });
    };
    const timer = setTimeout(() => {
      queue.add(run);
      pump();
    }, 85);
    return () => {
      clearTimeout(timer);
      queue.delete(run);
      abort.abort();
      release();
    };
  }, [snapshot, index, x, y, sample, fullRaw]);
  useEffect(() => {
    if (error) failed();
  }, [error, failed]);
  return src && !error ? (
    <img
      draggable={false}
      className="iv-tile"
      alt=""
      decoding="async"
      src={src}
      style={style}
      onLoad={(e) => {
        // A partially transparent tile replaces the overview against the same matte.
        e.currentTarget.classList.add('is-loaded');
        finish();
      }}
      onError={() => {
        finish();
        setError(true);
      }}
    />
  ) : null;
}

export function Detail({
  tiles,
  snapshot,
  index,
  fullRaw,
  failed,
}: {
  tiles: Tile[];
  snapshot: string;
  index: number;
  fullRaw: boolean;
  failed: () => void;
}) {
  return tiles.map((tile) => (
    <TileImage
      key={[tile.sample, tile.x, tile.y].join('-')}
      snapshot={snapshot}
      index={index}
      tile={tile}
      fullRaw={fullRaw}
      failed={failed}
    />
  ));
}
