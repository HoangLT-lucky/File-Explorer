import { expect, it } from 'vitest';
import { menuPosition } from './menu-position';

it('fits a short menu below its trigger rather than reserving a fixed height', () => {
  expect(menuPosition(20, 280, 240, 70, 320, 400)).toEqual({
    left: 20,
    top: 280,
    maxHeight: 112,
  });
});
it('flips and bounds a tall menu near the lower right corner', () => {
  expect(menuPosition(300, 370, 260, 600, 320, 400, 340)).toEqual({
    left: 52,
    top: 20,
    maxHeight: 320,
  });
});
it('keeps a context menu inside a resized viewport even with stale coordinates', () => {
  const position = menuPosition(800, 800, 240, 220, 300, 320);
  expect(position.left).toBe(52);
  expect(position.top).toBe(92);
  expect(position.top + Math.min(220, position.maxHeight)).toBeLessThanOrEqual(312);
});
