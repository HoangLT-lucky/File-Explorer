import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { capture, empty, matches, shot, shortcut, stacks } from './model';
import { readXmp } from './xmp';
import { Filters, Marks } from './Controls';
import { transact } from './catalog';
import type { NativeEntry } from '../workspaces/NativeDirectory';

const entry = (name: string): NativeEntry => ({
  kind: 'File',
  name,
  id: name,
  bytes: '4000',
  modified: 1,
  path: { Windows: [67, 58, 92, ...Array.from(name, (c) => c.charCodeAt(0))] },
});
const metadata = capture({
  width: 6000,
  height: 4000,
  orientation: 6,
  raw: true,
  histogram: [],
  profile: '',
  fields: [
    ['EXIF', 'Make', 'Sony'],
    ['EXIF', 'Model', 'ILCE'],
    ['EXIF', 'LensModel', 'Prime'],
    ['EXIF', 'ExposureTime', '0.004'],
    ['EXIF', 'FNumber', '2.8'],
    ['EXIF', 'FocalLength', '50'],
    ['EXIF', 'ISOSpeedRatings', '320'],
    ['EXIF', 'DateTimeOriginal', '2026:07:20 11:55:07'],
    ['EXIF', 'GPSLatitude', '35.7'],
    ['EXIF', 'GPSLatitudeRef', 'N'],
    ['EXIF', 'GPSLongitude', '139.7'],
    ['EXIF', 'GPSLongitudeRef', 'E'],
  ],
});

it('pairs unambiguous JPEG companions without collapsing other files or identities', () => {
  for (const ext of ['ARW', 'RAF', 'CR2', 'CR3', 'NEF', 'DNG', 'orf', 'rw2']) {
    const raw = shot(entry('A.' + ext), 2)!;
    const jpeg = shot(entry('a.jpg'), 1)!;
    expect(raw.raw).toBe(true);
    expect(stacks([jpeg, raw], true)).toEqual([{ ...raw, jpeg }]);
    expect(stacks([jpeg, raw], false)).toHaveLength(2);
    expect(stacks([jpeg, raw, shot(entry('A.JPEG'), 3)!], true)).toHaveLength(3);
    expect(shot({ ...raw.entry, modified: 2 }, 2)?.key).not.toBe(raw.key);
    expect(shot({ ...raw.entry, id: 'another snapshot' }, 4)?.key).toBe(raw.key);
  }
  expect(shot({ ...entry('A.arw'), kind: 'Directory' }, 0)).toBeUndefined();
});
it('normalizes camera fields, rotation and exposure and intersects smart rules', () => {
  const file = shot(entry('frame.ARW'), 5)!;
  expect(metadata.gps).toBe('35.700000° N, 139.700000° E');
  const rules = {
    camera: 'Sony ILCE',
    lens: 'Prime',
    shutter: '1/250 s',
    aperture: 'ƒ/2.8',
    iso: '320',
    focal: '50 mm',
    format: 'RAW',
    date: '2026-07-20',
    orientation: 'Portrait',
    rating: '4+',
    color: 'Blue',
    flag: 'Pick',
  };
  expect(matches(file, metadata, { color: 'Blue', rating: 5, flag: 'Pick' }, rules)).toBe(true);
  expect(matches(file, metadata, { color: 'Blue', rating: 3, flag: 'Pick' }, rules)).toBe(false);
  expect(matches(file, undefined, empty, { lens: 'Prime' })).toBe(false);
  expect(matches(file, undefined, empty, { rating: '0', color: 'None', flag: 'None' })).toBe(true);
});
it('uses the same accessible controls and shortcuts for rating, labeling and flags', () => {
  const apply = vi.fn();
  render(<Marks mark={empty} apply={apply} />);
  for (const [name, key] of [
    ['4 stars', '4'],
    ['Pick', 'p'],
    ['Reject', 'x'],
    ['Unflag', 'u'],
    ['Purple label', 'v'],
    ['Clear color label', 'b'],
  ] as const) {
    fireEvent.click(screen.getByRole('button', { name }));
    expect(apply).toHaveBeenLastCalledWith(shortcut(key));
  }
  expect(shortcut('r')).toBeUndefined();
});
it('keeps selected rules when no metadata has arrived and supports clearing them', () => {
  const change = vi.fn();
  render(
    <Filters
      rules={{ camera: 'Unavailable' }}
      formats={['DNG']}
      metadata={new Map()}
      change={change}
    />,
  );
  expect(screen.getByRole('combobox', { name: 'Camera' })).toHaveValue('Unavailable');
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(change).toHaveBeenCalledWith({});
});
it('accepts namespace-aware XMP, rejects invalid or dangerous XML and preserves omitted marks', () => {
  const wrap = (attrs: string, body = '') =>
    `<r:Description xmlns:r="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:m="http://ns.adobe.com/xap/1.0/" xmlns:fe="urn:dev.fileexplorer:photography:1.0/" ${attrs}>${body}</r:Description>`;
  expect(readXmp(wrap('m:Rating="4" fe:Flag="Pick"', '<m:Label>blue</m:Label>'))).toEqual({
    rating: 4,
    flag: 'Pick',
    color: 'Blue',
  });
  expect(readXmp(wrap('m:Rating="-1"'))).toEqual({ flag: 'Reject' });
  expect(readXmp(wrap('m:Label="" fe:Flag=""'))).toEqual({ flag: '', color: '' });
  for (const xml of [
    '<!DOCTYPE x>' + wrap('m:Rating="5"'),
    wrap('m:Rating="7"'),
    '<broken',
    'a'.repeat(262145),
    wrap('Rating="2"'),
  ])
    expect(() => readXmp(xml)).toThrow();
});
it('surfaces unavailable local storage without pretending an edit was saved', async () => {
  vi.stubGlobal('indexedDB', {
    open: () => {
      throw new Error('unavailable');
    },
  });
  try {
    await expect(transact('fixture', () => {})).rejects.toThrow('unavailable');
  } finally {
    vi.unstubAllGlobals();
  }
});
