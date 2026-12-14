import { useEffect, useRef, useState } from 'react';
import type { BrowsePage, BrowseRequest } from '@explorer/contracts';
import { browseDirectory, loadPreview } from '../gateway';
import { capture, shot, type Shot, type Capture } from './model';
import type { NativeEntry } from '../workspaces/NativeDirectory';
import { transact, type Catalog } from './catalog';
export const segmentSize = 4096;
export type Source = {
  page: BrowsePage;
  parent: () => void;
  refresh: () => void;
  options: Omit<BrowseRequest, 'version' | 'requestId' | 'snapshot' | 'offset'>;
  browse: typeof browseDirectory;
  navigate: (entry: NativeEntry) => void;
};
export function useFiles({ page, options, browse }: Source, start: number) {
  const [files, setFiles] = useState<Shot[]>([]);
  const [folders, setFolders] = useState<NativeEntry[]>([]);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const abort = new AbortController();
    const read = async () => {
      let offset = start;
      const photos: Shot[] = [],
        directories: NativeEntry[] = [];
      const end = Math.min(page.total, start + segmentSize);
      while (offset < end && !abort.signal.aborted) {
        const part =
          offset === 0
            ? page
            : await browse({ ...options, snapshot: page.snapshot, offset }, abort.signal);
        if (abort.signal.aborted) return;
        if (part.snapshot !== page.snapshot || part.offset !== offset || !part.entries.length)
          throw new Error();
        for (const entry of part.entries) {
          if (offset >= end) break;
          const item = shot(entry, offset++);
          if (item) photos.push(item);
          else if (entry.kind === 'Directory') directories.push(entry);
        }
        if (!abort.signal.aborted) {
          setFiles([...photos]);
          setFolders([...directories]);
        }
      }
    };
    void read()
      .catch(() => {
        if (!abort.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [page, options, browse, start]);
  return { files, folders, error, loading };
}

export function useCatalog(folder: string) {
  const [catalog, set] = useState<Catalog>();
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(0);
  useEffect(() => {
    let live = true;
    const channel =
      typeof BroadcastChannel === 'function' ? new BroadcastChannel('explorer.photography') : null;
    const load = () =>
      void transact(folder)
        .then((data) => {
          if (live) set(data);
        })
        .catch(() => {
          if (live) setFailure('Catalog unavailable. Culling is read-only.');
        });
    load();
    if (channel)
      channel.onmessage = (event) => {
        if (event.data === folder) load();
      };
    return () => {
      live = false;
      channel?.close();
    };
  }, [folder]);
  const update = (edit: (catalog: Catalog) => void) => {
    if (!catalog) return;
    setSaving((n) => n + 1);
    void transact(folder, edit)
      .then((data) => {
        set(data);
        setFailure('');
        if (typeof BroadcastChannel === 'function') {
          const channel = new BroadcastChannel('explorer.photography');
          channel.postMessage(folder);
          channel.close();
        }
      })
      .catch(() => setFailure('Could not save changes. Check local storage or refresh.'))
      .finally(() => setSaving((n) => n - 1));
  };
  return { catalog, update, failure, saving };
}

// Keep GPS and camera data in memory only. Share successful reads across
// query changes, but never across different native file versions.
const cache = new Map<string, Capture>();
export function useMetadata(folder: string, snapshot: string, files: Shot[], paused: boolean) {
  const [metadata, set] = useState(new Map<number, Capture | null>());
  const priority = useRef<number[]>([]);
  const prioritize = (indices: number[]) => {
    priority.current = indices;
  };
  const completed = useRef(new Map<number, Capture | null>());
  const [retry, again] = useState(0);
  useEffect(() => {
    if (paused) return;
    const abort = new AbortController();
    const done = completed.current;
    const pending = new Map<number, Shot>();
    for (const f of files) {
      if (done.has(f.index)) continue;
      const cached = cache.get(folder + f.key);
      if (cached) done.set(f.index, cached);
      else pending.set(f.index, f);
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const publish = () => {
      timer = undefined;
      set(new Map(done));
    };
    publish();
    const scan = async () => {
      while (pending.size && !abort.signal.aborted) {
        const index = priority.current.find((i) => pending.has(i)) ?? pending.keys().next().value!;
        const file = pending.get(index)!;
        pending.delete(index);
        const result = await loadPreview(snapshot, index, 1, abort.signal, {
          metadataOnly: true,
          prefetch: false,
        }).catch(() => undefined);
        if (abort.signal.aborted) return;
        const data = result?.image ? capture(result.image) : null;
        if (data) {
          cache.set(folder + file.key, data);
          if (cache.size > 8192) cache.delete(cache.keys().next().value!);
        }
        done.set(index, data);
        if (timer === undefined) timer = setTimeout(publish, 100);
      }
    };
    void scan();
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [folder, snapshot, files, paused, retry]);
  const retryFailed = () => {
    for (const [i, data] of completed.current) if (!data) completed.current.delete(i);
    again((n) => n + 1);
  };
  return { metadata, prioritize, retryFailed };
}
