import { describe, expect, it } from 'vitest';
import {
  breadcrumbs,
  CACHE_PAGES,
  defaults,
  folderDefaultsKey,
  PageCache,
  PAGE_SIZE,
  readPreferences,
} from './explorer-model';
import { isSelected, nextSelection, type Selection } from './selection';
describe('core explorer models', () => {
  it('preserves saved folder overrides and falls back to valid new-pane defaults', () => {
    const folderKey = 'explorer:folder:settings-test';
    try {
      localStorage.setItem(folderDefaultsKey, JSON.stringify({ ...defaults, hidden: true }));
      expect(readPreferences('settings-test').hidden).toBe(true);
      localStorage.setItem(folderKey, JSON.stringify({ ...defaults, sort: 'size' }));
      expect(readPreferences('settings-test')).toEqual({ ...defaults, sort: 'size' });
      localStorage.setItem(folderDefaultsKey, '{"hidden":true}');
      localStorage.removeItem(folderKey);
      expect(readPreferences('settings-test')).toEqual(defaults);
    } finally {
      localStorage.removeItem(folderDefaultsKey);
      localStorage.removeItem(folderKey);
    }
  });
  it('bounds retained pages during traversal of 100,000 entries', () => {
    const cache = new PageCache();
    for (let offset = 0; offset < 100_000; offset += PAGE_SIZE) {
      cache.put(
        offset,
        Array.from({ length: Math.min(PAGE_SIZE, 100_000 - offset) }, (_, i) => ({
          id: String(offset + i),
          name: `entry-${offset + i}`,
          path: { Unix: [47] },
          kind: 'File',
        })),
      );
      expect(cache.pages.size).toBeLessThanOrEqual(CACHE_PAGES);
    }
    expect(cache.get(0)).toBeUndefined();
    expect(cache.get(99999)?.id).toBe('99999');
  });
  it('keeps byte-limited short pages and responses spanning bucket boundaries addressable', () => {
    const cache = new PageCache();
    const entry = (id: number) => ({
      id: String(id),
      name: String(id),
      path: { Unix: [47] },
      kind: 'File',
    });
    cache.put(0, [entry(0)]);
    cache.put(1, [entry(1)]);
    cache.put(255, [entry(255), entry(256)]);
    expect(cache.get(0)?.id).toBe('0');
    expect(cache.get(1)?.id).toBe('1');
    expect(cache.get(2)).toBeUndefined();
    expect(cache.get(255)?.id).toBe('255');
    expect(cache.get(256)?.id).toBe('256');
  });
  it('selects and inverts 100,000 entries without allocating an index set', () => {
    const all: Selection = { anchor: 0, focus: 0, start: 0, end: 99999, toggles: new Set() };
    expect(isSelected(all, 99999)).toBe(true);
    const none = { ...all, inverted: true };
    expect(isSelected(none, 42)).toBe(false);
    const toggled = nextSelection(none, 42, false, true);
    expect(isSelected(toggled, 42)).toBe(true);
    expect(toggled.toggles.size).toBe(1);
    const range = nextSelection(toggled, 50, true);
    expect(isSelected(range, 45)).toBe(true);
    expect(isSelected(range, 41)).toBe(false);
  });
  it('preserves invalid UTF-8 units in ancestor identity', () => {
    const parts = breadcrumbs({ label: '/a/�/b', path: { Unix: [47, 97, 47, 255, 47, 98] } });
    expect(parts.map((p) => p.path)).toEqual([
      { Unix: [47] },
      { Unix: [47, 97] },
      { Unix: [47, 97, 47, 255] },
      { Unix: [47, 97, 47, 255, 47, 98] },
    ]);
  });
  it('preserves Windows drive and UNC share roots', () => {
    const native = (label: string) => ({
      label,
      path: { Windows: Array.from(label, (c) => c.charCodeAt(0)) },
    });
    expect(breadcrumbs(native('C:\\Users\\name')).map((p) => p.label)).toEqual([
      'C:\\',
      'C:\\Users',
      'C:\\Users\\name',
    ]);
    expect(breadcrumbs(native('\\\\server\\share\\folder')).map((p) => p.label)).toEqual([
      '\\\\server\\share\\',
      '\\\\server\\share\\folder',
    ]);
  });
  it('rejects malformed folder preferences', () => {
    localStorage.setItem('explorer:folder:test', '{');
    expect(readPreferences('test')).toEqual(defaults);
    localStorage.setItem(
      'explorer:folder:test',
      JSON.stringify({ ...defaults, columns: ['injected'] }),
    );
    expect(readPreferences('test')).toEqual(defaults);
    localStorage.setItem('explorer:folder:test', JSON.stringify({ ...defaults, view: 'compact' }));
    expect(readPreferences('test').view).toBe('compact');
  });
});

it('preserves verbatim UNC and drive prefixes, including long native addresses', () => {
  const root = '\\\\?\\UNC\\host\\share\\';
  const drive = '\\\\?\\C:\\';
  for (const prefix of [root, drive]) {
    const label = prefix + 'folder\\' + 'x'.repeat(270);
    const parts = breadcrumbs({
      label,
      path: { Windows: label.split('').map((c) => c.charCodeAt(0)) },
    });
    expect(parts.map((p) => p.label)).toEqual([prefix, prefix + 'folder', label]);
  }
});
