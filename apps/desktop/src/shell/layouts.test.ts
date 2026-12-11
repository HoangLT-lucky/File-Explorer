import { describe, expect, it } from 'vitest';
import { validLayouts, layoutPresets } from './layouts';
describe('persisted workspace layout validation', () => {
  it('accepts legacy panel arrangements and current presets', () => {
    expect(validLayouts(layoutPresets)).toBe(true);
    expect(
      validLayouts({
        Explorer: { sidebarWidth: 200, previewWidth: 260, sidebarOpen: true, previewOpen: false },
      }),
    ).toBe(true);
  });
  it('rejects malformed, excessive and unsafe stored layouts', () => {
    for (const value of [
      [],
      null,
      { broken: { ...layoutPresets.Photography, sidebarWidth: '200' } },
      { bad: { ...layoutPresets.Photography, previewWidth: 401 } },
      { bad: { ...layoutPresets.Photography, dual: 'yes' } },
      JSON.parse('{"__proto__":{}}'),
      Object.fromEntries(
        Array.from({ length: 21 }, (_, i) => [String(i), layoutPresets.Photography]),
      ),
    ])
      expect(validLayouts(value)).toBe(false);
  });
});
