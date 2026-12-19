import type { BrowsePage } from '@explorer/contracts';
import type { FileView } from './FileCanvas';
export type Location = { label: string; path: BrowsePage['path'] | null };
export const columnLabels: Record<string, string> = {
  name: 'Name',
  kind: 'Type',
  size: 'Size',
  created: 'Date created',
  modified: 'Date modified',
  extension: 'Extension',
  permissions: 'Permissions',
  tag: 'Tags',
  rating: 'Rating',
};
export interface FolderPreferences {
  view: FileView;
  columns: string[];
  sort: string;
  descending: boolean;
  hidden: boolean;
  extensions: boolean;
  foldersFirst: boolean;
  group: string;
}
export const defaults: FolderPreferences = {
  view: 'details',
  columns: ['name', 'kind', 'size', 'modified'],
  sort: 'name',
  descending: false,
  hidden: false,
  extensions: true,
  foldersFirst: true,
  group: '',
};
export const folderDefaultsKey = 'explorer.folder-defaults.v1';
export function validFolderPreferences(value: unknown): value is FolderPreferences {
  if (!value || typeof value !== 'object') return false;
  const p = value as FolderPreferences;
  return (
    ['list', 'details', 'grid', 'compact', 'columns', 'gallery'].includes(p.view) &&
    Array.isArray(p.columns) &&
    p.columns.length <= 20 &&
    p.columns.every((c) => typeof c === 'string' && Object.hasOwn(columnLabels, c)) &&
    p.columns.includes('name') &&
    ['name', 'kind', 'size', 'created', 'modified', 'extension', 'permissions'].includes(p.sort) &&
    ['', 'kind', 'extension'].includes(p.group) &&
    ['descending', 'hidden', 'extensions', 'foldersFirst'].every(
      (k) => typeof p[k as keyof FolderPreferences] === 'boolean',
    )
  );
}
export function readFolderDefaults(): FolderPreferences {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(folderDefaultsKey) ?? 'null');
    if (validFolderPreferences(saved)) return saved;
  } catch {
    /* Invalid or unavailable settings use the application defaults. */
  }
  return defaults;
}
export function readPreferences(
  key: string,
  fallback: FolderPreferences = readFolderDefaults(),
): FolderPreferences {
  try {
    const p: unknown = JSON.parse(localStorage.getItem(`explorer:folder:${key}`) ?? 'null');
    if (validFolderPreferences(p)) return p;
  } catch {
    /* corrupt or unavailable storage */
  }
  return fallback;
}
export function breadcrumbs(location: Location): Location[] {
  if (!location.path) return [location];
  const windows = 'Windows' in location.path;
  const units = 'Windows' in location.path ? location.path.Windows : location.path.Unix;
  const cuts: number[] = [];
  // Keep drive roots and UNC server/share roots intact. Never reconstruct native paths from labels.
  const separators = units.flatMap((n, i) => (n === 47 || (windows && n === 92) ? [i] : []));
  const unc = windows && separators[0] === 0 && separators[1] === 1;
  const extendedShare =
    unc && String.fromCharCode(...units.slice(0, 8)).toUpperCase() === '\\\\?\\UNC\\';
  const rootEnd = separators[extendedShare ? 5 : 3] ?? units.length;
  for (const i of separators)
    if (i > 0 && (!unc || i >= rootEnd))
      cuts.push(windows && (i === 2 || (unc && i === rootEnd)) ? i + 1 : i);
  if (!windows) cuts.unshift(1);
  if (windows && !unc && units[1] === 58) cuts.unshift(3);
  cuts.push(units.length);
  // Bound prefix copies and DOM nodes even for very deep verbatim paths.
  const visible = cuts.length > 32 ? [cuts[0]!, ...cuts.slice(-31)] : cuts;
  return [...new Set(visible)]
    .filter((n) => n > 0)
    .map((n) => {
      const value = units.slice(0, n);
      const label = windows
        ? String.fromCharCode(...value)
        : new TextDecoder().decode(new Uint8Array(value));
      return { label, path: windows ? { Windows: value } : { Unix: value } };
    });
}
export const emptySelection = () => ({
  anchor: 0,
  focus: 0,
  start: 0,
  end: -1,
  toggles: new Set<number>(),
});
export const PAGE_SIZE = 256;
export const CACHE_PAGES = 12;
/** Bounded LRU, independent of directory size. */
export class PageCache {
  pages = new Map<number, BrowsePage['entries']>();
  put(offset: number, entries: BrowsePage['entries']) {
    // Native byte budgets may return fewer than 256 rows; responses may also span buckets.
    let relative = 0;
    while (relative < entries.length) {
      const index = offset + relative;
      const bucket = Math.floor(index / PAGE_SIZE) * PAGE_SIZE;
      const values = this.pages.get(bucket) ?? [];
      const end = Math.min(entries.length, bucket + PAGE_SIZE - offset);
      while (relative < end) {
        values[offset + relative - bucket] = entries[relative]!;
        relative++;
      }
      this.pages.delete(bucket);
      this.pages.set(bucket, values);
    }
    while (this.pages.size > CACHE_PAGES) this.pages.delete(this.pages.keys().next().value!);
  }
  get(index: number) {
    return this.pages.get(Math.floor(index / PAGE_SIZE) * PAGE_SIZE)?.[index % PAGE_SIZE];
  }
}
