import { fileExtension, isRawExtension } from '../features/media-formats';
import { isImage, type Photo } from '../viewer/images';
import type { NativeEntry } from '../workspaces/NativeDirectory';
import type { Capture } from '../features/image-metadata';
export { capture, type Capture } from '../features/image-metadata';

export const colors = ['Red', 'Yellow', 'Green', 'Blue', 'Purple'] as const;
export type Mark = {
  rating: number;
  color: (typeof colors)[number] | '';
  flag: 'Pick' | 'Reject' | '';
};
export const empty: Mark = { rating: 0, color: '', flag: '' };
export const labels = {
  camera: 'Camera',
  lens: 'Lens',
  date: 'Capture date',
  format: 'Format',
  rating: 'Rating',
  color: 'Color label',
  flag: 'Flag',
  iso: 'ISO',
  aperture: 'Aperture',
  shutter: 'Shutter speed',
  focal: 'Focal length',
  orientation: 'Orientation',
};
export type Field = keyof typeof labels;
export type Rules = Partial<Record<Field, string>>;
export type Shot = Photo & { key: string; format: string; raw: boolean; jpeg?: Shot };

export function shot(entry: NativeEntry, index: number): Shot | undefined {
  if (!isImage(entry)) return;
  const format = entry.name
    .split('.')
    .at(-1)!
    .toUpperCase()
    .replace(/^JP(E?G|E)$/, 'JPEG');
  const raw = isRawExtension(fileExtension(entry.name));
  // The catalog is scoped by the lossless parent path. A label is never a key.
  const windows = 'Windows' in entry.path;
  const units = 'Windows' in entry.path ? entry.path.Windows : entry.path.Unix;
  const start = Math.max(units.lastIndexOf(47), windows ? units.lastIndexOf(92) : -1) + 1;
  return {
    index,
    entry,
    raw,
    format,
    key: JSON.stringify([units.slice(start), entry.bytes, entry.modified]),
  };
}

export function stacks(files: Shot[], paired: boolean) {
  if (!paired) return files;
  const groups = new Map<string, Shot[]>();
  for (const file of files) {
    if (!file.raw && file.format !== 'JPEG') continue;
    const stem = file.entry.name.replace(/\.[^.]+$/, '').toLowerCase();
    if (stem.includes('�')) continue;
    const group = groups.get(stem) ?? [];
    group.push(file);
    groups.set(stem, group);
  }
  const matches = new Map<number, Shot>();
  const removed = new Set<number>();
  for (const group of groups.values()) {
    if (group.length !== 2) continue;
    const raw = group.find((f) => f.raw),
      jpeg = group.find((f) => f.format === 'JPEG');
    if (raw && jpeg) {
      matches.set(raw.index, jpeg);
      removed.add(jpeg.index);
    }
  }
  return files
    .filter((f) => !removed.has(f.index))
    .map((f) => {
      const jpeg = matches.get(f.index);
      return jpeg ? { ...f, jpeg } : f;
    });
}

export function matches(file: Shot, data: Capture | null | undefined, mark: Mark, rules: Rules) {
  for (const field of Object.keys(rules) as Field[]) {
    const value = rules[field];
    if (!value) continue;
    if (field === 'format') {
      if (file.format !== value && file.jpeg?.format !== value && !(value === 'RAW' && file.raw))
        return false;
    } else if (field === 'rating') {
      if (
        value.endsWith('+')
          ? mark.rating < Number(value.slice(0, -1))
          : String(mark.rating) !== value
      )
        return false;
    } else if (field === 'color' || field === 'flag') {
      if ((mark[field] || 'None') !== value) return false;
    } else if (data?.[field] !== value) return false;
  }
  return true;
}

export function shortcut(key: string): Partial<Mark> | undefined {
  if (/^[0-5]$/.test(key)) return { rating: Number(key) };
  if (/^[6-9]$/.test(key)) return { color: colors[Number(key) - 6]! };
  if (key === 'p' || key === 'x' || key === 'u')
    return { flag: key === 'p' ? 'Pick' : key === 'x' ? 'Reject' : '' };
  if (key === 'v') return { color: 'Purple' };
  if (key === 'b') return { color: '' };
}
