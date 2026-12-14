import { isImage, type Info, type Photo } from '../viewer/images';
import type { NativeEntry } from '../workspaces/NativeDirectory';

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
  const raw = ![
    'JPEG',
    'PNG',
    'TIF',
    'TIFF',
    'WEBP',
    'HEIC',
    'HEIF',
    'AVIF',
    'GIF',
    'BMP',
  ].includes(format);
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

export function capture(info: Info) {
  const tags = new Map<string, string>();
  for (const [group, name, value] of info.fields)
    if (group === 'EXIF' && !tags.has(name)) tags.set(name, value.trim());
  const get = (key: string) => tags.get(key) ?? '';
  const lens = get('LensModel') || get('Lens');
  const camera = get('Model');
  const combine = (make: string, model: string) =>
    model.toLowerCase().startsWith(make.toLowerCase())
      ? model
      : [make, model].filter(Boolean).join(' ');
  const seconds = Number(get('ExposureTime'));
  const shutter =
    seconds > 0 && Number.isFinite(seconds)
      ? seconds <= 0.5 && Math.abs(1 / seconds - Math.round(1 / seconds)) < 0.01
        ? '1/' + Math.round(1 / seconds) + ' s'
        : Number(seconds.toPrecision(4)) + ' s'
      : '';
  const taken = (get('DateTimeOriginal') || get('Date taken')).replace(
    /^(\d{4}):(\d\d):(\d\d)/,
    '$1-$2-$3',
  );
  const [w, h] = info.orientation >= 5 ? [info.height, info.width] : [info.width, info.height];
  const coordinate = (tag: string, max: number) => {
    const value = get('GPS' + tag),
      ref = get('GPS' + tag + 'Ref');
    if (!value || Math.abs(Number(value)) > max || !Number.isFinite(Number(value))) return '';
    return Number(value).toFixed(6) + '° ' + ref;
  };
  const lat = coordinate('Latitude', 90),
    lon = coordinate('Longitude', 180);
  return {
    camera: combine(get('Make'), camera),
    lens: combine(get('LensMake'), lens),
    date: taken.slice(0, 10),
    taken,
    iso: get('ISOSpeedRatings') || get('ISO'),
    aperture: get('FNumber') ? 'ƒ/' + get('FNumber') : '',
    shutter,
    focal: get('FocalLength') ? get('FocalLength') + ' mm' : '',
    orientation: w === h ? 'Square' : w > h ? 'Landscape' : 'Portrait',
    gps: lat && lon ? lat + ', ' + lon : '',
    dimensions: w + ' × ' + h,
  };
}
export type Capture = ReturnType<typeof capture>;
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
