import { memo, useEffect, useRef, useState } from 'react';
import { FileArtwork } from '../shell/Visuals';
import { loadThumbnail } from '../gateway';
import type { FileItem } from './demo-data';
import { photoUrl } from './demo-data';
import { scheduleThumbnail } from './thumbnailQueue';
import { fileExtension, supportsThumbnail } from './media-formats';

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
  fallback: (state?: 'pending' | 'unavailable') => React.ReactNode;
}) {
  const [url, setUrl] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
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
        if (signal.aborted) return;
        if (resource) setUrl(resource);
        else setFailed(true);
      } catch {
        if (!signal.aborted) setFailed(true);
      }
    });
    scheduled.current = work;
    return () => {
      work.cancel();
    };
  }, [snapshot, index, pixels, attempt]);
  return url ? (
    <img
      className="file-thumbnail native-file-thumbnail"
      src={url}
      alt=""
      decoding="async"
      draggable={false}
      onError={() => {
        setUrl(undefined);
        // Local resource tokens are single-use. Retry one delivery failure, not indefinitely.
        if (attempt === 0) setAttempt(1);
        else setFailed(true);
      }}
    />
  ) : (
    fallback(failed ? 'unavailable' : 'pending')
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
  const fallback = (state?: 'pending' | 'unavailable') => (
    <span
      className={`file-visual file-${file.icon} ${thumbnail ? 'large' : ''}`}
      data-preview-state={state}
      title={state === 'unavailable' ? 'Preview unavailable' : undefined}
    >
      <FileArtwork file={file} thumbnail={thumbnail} />
    </span>
  );
  return thumbnail &&
    file.thumbnailSnapshot &&
    supportsThumbnail(
      fileExtension(file.name, file.extension),
      file.windows ?? navigator.platform.startsWith('Win'),
    ) ? (
    <NativeThumbnail
      key={`${file.thumbnailSnapshot}:${file.id}:${pixels}`}
      snapshot={file.thumbnailSnapshot}
      index={file.id}
      pixels={pixels}
      prefetch={prefetch}
      fallback={fallback}
    />
  ) : (
    fallback()
  );
});
