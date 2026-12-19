import { describe, expect, it } from 'vitest';
import { isWindowMaterial, materialPlatform, resolveMaterial } from './material';

describe('window materials', () => {
  it('preserves legacy preferences and rejects corrupt storage values', () => {
    for (const value of ['glass', 'solid', 'frosted', 'system'])
      expect(isWindowMaterial(value)).toBe(true);
    for (const value of ['liquid', '', null, {}, 3]) expect(isWindowMaterial(value)).toBe(false);
  });
  it('selects platform-appropriate system material without changing the preference', () => {
    expect(resolveMaterial('system', 'mac', true, false)).toBe('glass');
    expect(resolveMaterial('system', 'windows', true, false)).toBe('frosted');
    expect(resolveMaterial('system', 'other', true, false)).toBe('solid');
    expect(materialPlatform('MacIntel')).toBe('mac');
    expect(materialPlatform('Win32')).toBe('windows');
  });
  it('falls back to opaque surfaces for accessibility or unavailable effects', () => {
    for (const value of ['glass', 'solid', 'frosted', 'system'] as const) {
      expect(resolveMaterial(value, 'mac', true, true)).toBe('solid');
      expect(resolveMaterial(value, 'windows', false, false)).toBe('solid');
      expect(resolveMaterial(value, 'mac', true, false)).toBe(value === 'system' ? 'glass' : value);
    }
  });
});
