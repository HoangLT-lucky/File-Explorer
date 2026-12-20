import type { Info } from '../viewer/images';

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
