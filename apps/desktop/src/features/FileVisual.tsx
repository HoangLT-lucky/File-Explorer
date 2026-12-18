import { memo, useEffect, useRef, useState } from 'react';
import { Icon } from '@explorer/ui';
import { loadThumbnail } from '../gateway';
import type { FileItem } from './demo-data';
import { photoUrl } from './demo-data';
import { scheduleThumbnail } from './thumbnailQueue';

function NativeThumbnail({
  snapshot,
  index,
  pixels,
  prefetch,
  fallback,
}: {
  snapshot: string;
  index: number;
  pixels: number;
  prefetch: boolean;
  fallback: React.ReactNode;
}) {
  const [url, setUrl] = useState<string>();
  const scheduled = useRef<ReturnType<typeof scheduleThumbnail> | undefined>(undefined);
  const priority = useRef(prefetch);
  useEffect(() => {
    priority.current = prefetch;
    scheduled.current?.prioritize(prefetch);
  }, [prefetch]);
  useEffect(() => {
    const work = scheduleThumbnail(priority.current, async (background, signal) => {
      try {
        const resource = await loadThumbnail(snapshot, index, pixels, background, signal);
        if (resource && !signal.aborted) setUrl(resource);
      } catch {
        // The tile keeps its file icon when a provider or queue is unavailable.
      }
    });
    scheduled.current = work;
    return () => {
      work.cancel();
    };
  }, [snapshot, index, pixels]);
  return url ? (
    <img
      className="file-thumbnail native-file-thumbnail"
      src={url}
      alt=""
      decoding="async"
      draggable={false}
      onError={() => setUrl(undefined)}
    />
  ) : (
    fallback
  );
}

export const FileVisual = memo(function FileVisual({
  file,
  thumbnail = false,
  prefetch = false,
  pixels = 256,
}: {
  file: FileItem;
  thumbnail?: boolean;
  prefetch?: boolean;
  pixels?: number;
}) {
  if (file.photo !== undefined)
    return (
      <img
        className={thumbnail ? 'file-thumbnail' : 'file-miniature'}
        src={photoUrl(file.photo)}
        alt=""
        draggable={false}
      />
    );
  const fallback = (
    <span className={`file-visual file-${file.icon} ${thumbnail ? 'large' : ''}`}>
      <Icon name={file.icon} />
      {thumbnail && file.icon !== 'folder' && (
        <small>{(file.extension ?? file.name.split('.').at(-1))?.toUpperCase()}</small>
      )}
    </span>
  );
  return thumbnail && file.thumbnailSnapshot ? (
    <NativeThumbnail
      key={`${file.thumbnailSnapshot}:${file.id}:${pixels}`}
      snapshot={file.thumbnailSnapshot}
      index={file.id}
      pixels={pixels}
      prefetch={prefetch}
      fallback={fallback}
    />
  ) : (
    fallback
  );
});
