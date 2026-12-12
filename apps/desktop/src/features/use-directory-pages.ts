import { useCallback, useRef, useState } from 'react';
import type { BrowsePage, BrowseRequest } from '@explorer/contracts';
import { PageCache, PAGE_SIZE } from './explorer-model';
type Options = Omit<BrowseRequest, 'version' | 'requestId' | 'snapshot' | 'offset'>;
type Browse = (
  options: Omit<BrowseRequest, 'version' | 'requestId'>,
  signal?: AbortSignal,
) => Promise<BrowsePage>;
/** One outstanding page request per viewport; flings replace the desired range. */
export function useDirectoryPages(
  page: BrowsePage | undefined,
  cache: PageCache,
  options: Options,
  browse: Browse,
  signal: AbortSignal | undefined,
  onError: (message: string) => void,
) {
  const [, redraw] = useState(0);
  const session = useRef({ snapshot: '', running: false, start: 0, end: -1 });
  return useCallback(
    (start: number, end: number) => {
      if (!page || signal?.aborted) return;
      if (session.current.snapshot !== page.snapshot)
        session.current = { snapshot: page.snapshot, running: false, start, end };
      const work = session.current;
      work.start = Math.floor(start / PAGE_SIZE) * PAGE_SIZE;
      work.end = Math.min(page.total - 1, Math.ceil((end + 1) / PAGE_SIZE) * PAGE_SIZE - 1);
      if (work.running) return;
      work.running = true;
      void (async () => {
        try {
          while (!signal?.aborted && session.current === work) {
            let missing: number | undefined;
            for (let offset = work.start; offset <= work.end; offset++) {
              if (!cache.get(offset)) {
                missing = offset;
                break;
              }
            }
            if (missing === undefined) break;
            const result = await browse(
              { ...options, snapshot: page.snapshot, offset: missing },
              signal,
            );
            if (signal?.aborted || session.current !== work) return;
            if (!result.entries.length && missing < page.total)
              throw new Error('Empty directory page');
            cache.put(missing, result.entries);
            redraw((n) => n + 1);
          }
        } catch {
          if (!signal?.aborted && session.current === work)
            onError('The directory snapshot expired or could not be read. Refresh to retry.');
        } finally {
          work.running = false;
        }
      })();
    },
    [page, cache, options, browse, signal, onError],
  );
}
