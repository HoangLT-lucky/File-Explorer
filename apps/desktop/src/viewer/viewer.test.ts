import { it, expect, vi } from 'vitest';
import { fit, layout } from './geometry';
import { isImage, neighbors, type Info } from './images';
import type { NativeEntry } from '../workspaces/NativeDirectory';

const info: Info = {
  width: 10000,
  height: 6000,
  orientation: 1,
  raw: false,
  fields: [],
  histogram: [],
  profile: 'sRGB',
};
const screen = { width: 1000, height: 600, dpr: 2 };

it('fits the orientation, maps actual pixels on Retina and anchors zoom to the cursor', () => {
  const fitted = layout(info, screen, fit);
  expect(fitted.percent).toBe(20);
  expect(fitted.tiles).toHaveLength(6);
  expect(fitted.tiles[0]?.sample).toBe(4);
  expect(layout({ ...info, orientation: 6 }, screen, fit).percent).toBe(12);
  const next = fitted.zoom(5, 250, 0);
  expect(next.zoom).toBe(1);
  expect(next.x).toBeCloseTo(0.7);
  const actual = layout(info, screen, next);
  expect(actual.transform).toContain('scale(0.5,0.5)');
  expect(actual.tiles.every((t) => t.sample === 1)).toBe(true);
  expect(actual.pan(100000, 0).x).toBeCloseTo(0.1);
  expect(actual.pan(-100000, 0).x).toBeCloseTo(0.9);
});
it('bounds detail working sets and covers the viewport for all EXIF transforms', () => {
  for (const width of [6000, 10000, 40000, 131072]) {
    for (let orientation = 1; orientation <= 8; orientation++) {
      for (const zoom of [0.1, 1, 16]) {
        const { tiles } = layout(
          { ...info, orientation, width, height: 1500 },
          { width: 6000, height: 3000, dpr: 2 },
          { ...fit, x: 0.13, y: 0.9, zoom },
        );
        expect(tiles.length).toBeLessThanOrEqual(zoom >= 1 ? 24 : 12);
        for (const t of tiles) {
          expect(t.width).toBeLessThanOrEqual(t.sample * 1024);
          expect(t.top + t.height).toBeLessThanOrEqual(1500);
          expect(t.left + t.width).toBeLessThanOrEqual(width);
        }
      }
    }
  }
  const frame = layout({ ...info, orientation: 6 }, screen, { ...fit, zoom: 2, x: 0, y: 0 });
  expect(frame.tiles[0]).toMatchObject({ x: 0, y: 5 });
});
it('skips folders and non-images, limits speculative pages and cancels stale reads', async () => {
  const entry = (name: string): NativeEntry => ({
    name,
    id: name,
    path: { Unix: [1] },
    kind: 'File',
  });
  expect(isImage({ ...entry('test.ARW'), kind: 'Directory' })).toBe(false);
  const abort = new AbortController();
  const read = vi.fn(async (offset: number) => ({
    offset,
    entries: [entry('doc.txt'), entry('shot.DNG')],
  }));
  const found = await neighbors(0, 20000, 1, abort.signal, () => undefined, read);
  expect(found.map((p) => p.index)).toEqual([2, 4]);
  expect(read).toHaveBeenCalledTimes(2);
  abort.abort();
  expect(await neighbors(0, 20000, 1, abort.signal, () => undefined, read)).toEqual([]);
  expect(read).toHaveBeenCalledTimes(2);
});
