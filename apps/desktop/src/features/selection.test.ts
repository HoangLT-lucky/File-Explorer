import { describe, it, expect } from 'vitest';
import { isSelected, nextSelection } from './selection';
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
