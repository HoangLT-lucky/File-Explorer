import { describe, expect, it } from 'vitest';
import { treemap, chartItems } from './storage-geometry';
describe('storage treemap geometry', () => {
  it('preserves area proportions and contains every tile within the viewport', () => {
    const tiles = treemap(
      [
        { id: 1, name: 'A', bytes: 60 },
        { id: 2, name: 'B', bytes: 30 },
        { id: 3, name: 'C', bytes: 10 },
      ],
      100,
      100,
    );
    expect(tiles.map((t) => t.width * t.height)).toEqual([6000, 3000, 1000]);
    for (const tile of tiles) {
      expect(tile.x).toBeGreaterThanOrEqual(0);
      expect(tile.y).toBeGreaterThanOrEqual(0);
      expect(tile.x + tile.width).toBeLessThanOrEqual(100);
      expect(tile.y + tile.height).toBeLessThanOrEqual(100);
    }
  });
  it('keeps direct files and omitted directory bytes visible as an explicit remainder', () => {
    const items = chartItems(
      [
        { id: 1, name: 'A', bytes: 60 },
        { id: 2, name: 'B', bytes: 30 },
      ],
      120,
      1,
    );
    expect(items).toEqual([
      { id: 1, name: 'A', bytes: 60 },
      { id: null, name: 'Files here and other directories', bytes: 60 },
    ]);
    expect(treemap(items, 100, 100).reduce((sum, t) => sum + t.width * t.height, 0)).toBe(10000);
    expect(treemap([{ id: 1, name: 'Empty', bytes: 0 }])).toEqual([]);
  });
});
