import { describe, expect, it } from 'vitest';
import { parseScanExclusions } from './scan-preferences';

describe('disk analysis exclusion settings', () => {
  it('preserves valid exact names, including Unicode, and ignores empty lines', () => {
    expect(parseScanExclusions(' node_modules \n\nTài liệu\n.cache')).toEqual({
      exclusions: ['node_modules', 'Tài liệu', '.cache'],
      invalid: false,
    });
  });
  it('rejects traversal, paths, null bytes, excessive names and oversized UTF-8 names', () => {
    for (const value of [
      '..',
      '.',
      'a/b',
      'a\\b',
      'name\0',
      '界'.repeat(86),
      Array.from({ length: 65 }, (_, i) => 'item' + i).join('\n'),
    ])
      expect(parseScanExclusions(value).invalid).toBe(true);
  });
});
