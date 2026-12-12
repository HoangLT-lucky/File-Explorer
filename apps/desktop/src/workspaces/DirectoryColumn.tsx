import { useEffect, useMemo, useState } from 'react';
import type { BrowsePage } from '@explorer/contracts';
import { browseDirectory } from '../gateway';
import { FileCanvas } from '../features/FileCanvas';
import { emptySelection, PageCache, type Location } from '../features/explorer-model';
import { useDirectoryPages } from '../features/use-directory-pages';
import { nextSelection, type Selection } from '../features/selection';
/** A full virtualized ancestor snapshot, with a separate bounded cache. */
export function DirectoryColumn({
  page,
  browse,
  navigate,
}: {
  page: BrowsePage;
  browse: typeof browseDirectory;
  navigate: (location: Location) => void;
}) {
  const [cache] = useState(() => {
    const c = new PageCache();
    c.put(0, page.entries);
    return c;
  });
  const [signal, setSignal] = useState<AbortSignal>();
  const [selection, setSelection] = useState<Selection>(emptySelection);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => setSignal(controller.signal), 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, []);
  const options = useMemo(
    () => ({
      location: page.location,
      path: page.path,
      query: '',
      sort: 'name',
      descending: false,
    }),
    [page],
  );
  const range = useDirectoryPages(
    signal ? page : undefined,
    cache,
    options,
    browse,
    signal,
    setError,
  );
  return (
    <div className="explorer-parent-column" aria-label="Parent column">
      <button onClick={() => navigate({ label: page.location, path: page.path })}>
        {page.location}
      </button>
      {error ? (
        <p role="alert">{error}</p>
      ) : (
        <FileCanvas
          count={page.total}
          getFile={(i) => {
            const e = cache.get(i);
            return {
              id: i,
              name: e?.name ?? 'Loading…',
              kind: e?.kind ?? '',
              size: '',
              bytes: 0,
              modified: '',
              icon: e?.kind === 'Directory' ? 'folder' : 'document',
            };
          }}
          view="list"
          selection={selection}
          select={(i, shift, toggle) => {
            setSelection((s) => nextSelection(s, i, shift, toggle));
          }}
          thumbnailSize={128}
          onOpen={(f) => {
            const e = cache.get(f.id);
            if (e?.kind === 'Directory') navigate({ label: e.name, path: e.path });
          }}
          onSort={() => {}}
          sort=""
          descending={false}
          onRange={range}
        />
      )}
    </div>
  );
}
