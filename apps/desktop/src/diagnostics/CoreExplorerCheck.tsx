import { directoryChanged } from '../monitoring';
import { useState } from 'react';
import type { BrowsePage, BrowseRequest } from '@explorer/contracts';
import { NativeDirectory } from '../workspaces/NativeDirectory';
import '../workspaces/native.css';
import '../workspaces/workspace.css';
const noop = () => {};
let sequence = 0;
let entryCount = 100_000;
const snapshots = new Map<string, { options: BrowseRequestOptions; indices: number[] }>();
type BrowseRequestOptions = Omit<BrowseRequest, 'version' | 'requestId'>;
const path = (s: string): BrowsePage['path'] => ({ Unix: Array.from(new TextEncoder().encode(s)) });
const label = (p: BrowsePage['path'] | null | undefined) =>
  p && 'Unix' in p ? new TextDecoder().decode(new Uint8Array(p.Unix)) : '/fixture';
/** Development-only injected transport. The production gateway never substitutes fixture data. */
const client = {
  async releaseDirectory(snapshot: string) {
    snapshots.delete(snapshot);
  },
  async browseDirectory(options: BrowseRequestOptions, signal?: AbortSignal): Promise<BrowsePage> {
    await new Promise((resolve) => setTimeout(resolve, options.location === '/slow' ? 500 : 5));
    // Intentionally let a cancelled transport respond: the UI must still reject stale results.
    if (signal?.aborted && options.snapshot) throw new DOMException('Cancelled', 'AbortError');
    let snapshot = options.snapshot;
    if (!snapshot) {
      snapshot = String(++sequence);
      const indices = Array.from({ length: entryCount }, (_, i) => i).filter((i) =>
        `file-${String(i).padStart(6, '0')}.txt`.includes(options.query),
      );
      if (options.descending) indices.reverse();
      snapshots.set(snapshot, { options, indices });
      while (snapshots.size > 4) snapshots.delete(snapshots.keys().next().value!);
    }
    const saved = snapshots.get(snapshot);
    if (!saved) throw new Error('Expired');
    const root = saved.options.path
      ? label(saved.options.path)
      : saved.options.location === 'Home'
        ? '/fixture'
        : saved.options.location;
    return {
      snapshot,
      location: root,
      path: path(root),
      parent: root === '/' ? null : path('/'),
      offset: options.offset,
      total: saved.indices.length,
      partial: false,
      errors: '0',
      entries: saved.indices
        .slice(options.offset, options.offset + (options.snapshot ? 37 : 256))
        .map((i) => ({
          id: `${snapshot}:${i}`,
          name: `file-${String(i).padStart(6, '0')}.txt`,
          path: path(`${root}/file-${String(i).padStart(6, '0')}.txt`),
          kind: i === 0 ? 'Directory' : 'File',
          bytes: String(i * 16),
          modified: 1700000000,
          created: 1600000000,
          readOnly: false,
          error: null,
        })),
    };
  },
  async loadVolumes() {
    return {
      complete: true,
      labels: ['Fixture disk'],
      unavailableCount: 0,
      volumes: [
        { label: 'Fixture disk', mount: path('/fixture'), kind: 'Fixed', capacityError: false },
      ],
    };
  },
};
export function CoreExplorerCheck() {
  const [query, setQuery] = useState('');
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <label>
        Fixture filter
        <input
          aria-label="Fixture filter"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <button
        type="button"
        onClick={() => {
          entryCount++;
          directoryChanged([...snapshots.keys()]);
        }}
      >
        Simulate external creation
      </button>
      <NativeDirectory
        location="Home"
        query={query}
        gallery={false}
        client={client}
        onRoot={noop}
        onInspect={noop}
        onQueue={noop}
      />
    </div>
  );
}
