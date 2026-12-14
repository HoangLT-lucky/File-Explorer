import { isResident } from '../features/availability';
import type { NativeEntry } from '../workspaces/NativeDirectory';
import type { PreviewView } from '@explorer/contracts';

export type Info = NonNullable<PreviewView['image']>;
export type Photo = { index: number; entry: NativeEntry };
export interface Images {
  nearby(step: -1 | 1, signal: AbortSignal, exhaustive?: boolean): Promise<Photo[]>;
  select(photo: Photo): void;
}

export function isImage(entry: NativeEntry) {
  return (
    entry.kind === 'File' &&
    isResident(entry) &&
    /\.(jpe?g|jpe|png|tiff?|webp|heic|heif|avif|gif|bmp|arw|sr2|srf|cr2|cr3|crw|nef|nrw|raf|dng|orf|rw2|pef|rwl|srw|3fr|iiq|mos|raw)$/i.test(
      entry.name,
    )
  );
}

// Scanning for neighbours must never evict the selected grid page.
export async function neighbors(
  index: number,
  total: number,
  step: -1 | 1,
  signal: AbortSignal,
  cached: (i: number) => NativeEntry | undefined,
  read: (offset: number) => Promise<{ offset: number; entries: NativeEntry[] }>,
  exhaustive = false,
) {
  const photos: Photo[] = [];
  let page: Awaited<ReturnType<typeof read>> | undefined;
  let reads = 0;
  for (let i = index + step; i >= 0 && i < total && !signal.aborted; i += step) {
    let entry = cached(i) ?? (page && page.entries[i - page.offset]);
    if (!entry) {
      if (!exhaustive && reads >= 2) break;
      page = await read(step === 1 ? i : Math.max(0, i - 255));
      reads++;
      if (signal.aborted) break;
      if (!page.entries[i - page.offset]) page = await read(i);
      entry = page.entries[i - page.offset];
      if (!entry) throw new Error('Directory changed');
    }
    if (isImage(entry)) photos.push({ index: i, entry });
    if (photos.length >= (exhaustive ? 1 : 5)) break;
  }
  return photos;
}
