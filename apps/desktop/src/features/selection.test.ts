import { describe, it, expect } from 'vitest';
import { isSelected, nextSelection, selectedIndices } from './selection';
describe('bounded range selection', () => {
  it('stores a 100k range without allocating 100k selected records', () => {
    const single = nextSelection({ anchor: 0, focus: 0, start: 0, end: 0, toggles: new Set() }, 0);
    const range = nextSelection(single, 99999, true);
    expect(range.toggles.size).toBe(0);
    expect(isSelected(range, 50000)).toBe(true);
    const excluded = nextSelection(range, 50000, false, true);
    expect(isSelected(excluded, 50000)).toBe(false);
    expect(isSelected(excluded, 49999)).toBe(true);
  });
});

it('enumerates sparse late selections, inverted gaps and overflow without scanning the directory', () => {
  const single = nextSelection(
    { anchor: 0, focus: 0, start: 0, end: -1, toggles: new Set() },
    99_999_999,
  );
  expect(selectedIndices(single, 100_000_000, 257)).toEqual([99_999_999]);
  const inverted = {
    ...single,
    start: 1,
    end: 99_999_998,
    inverted: true,
    toggles: new Set([10, 99_999_999]),
  };
  expect(selectedIndices(inverted, 100_000_000, 257)).toEqual([0, 10]);
  expect(selectedIndices({ ...single, start: 0, end: 99_999_999 }, 100_000_000, 257)).toHaveLength(
    257,
  );
});
