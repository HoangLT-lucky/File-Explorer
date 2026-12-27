import { expect, it } from 'vitest';
import { fileKey } from './file-keys';

it('maps the native file grid conventions and leaves destructive alternatives unbound', () => {
  const key = (key: string, windows = false, options: KeyboardEventInit = {}) =>
    fileKey(new KeyboardEvent('keydown', { key, ...options }), windows);
  expect(key('Enter')).toBe('rename');
  expect(key('Enter', true)).toBe('open');
  expect(key('Enter', true, { altKey: true })).toBe('describe');
  expect(key('F2', true)).toBe('rename');
  expect(key('F2')).toBeUndefined();
  expect(key('Backspace', false, { metaKey: true })).toBe('trash');
  expect(key('Delete', true)).toBe('trash');
  expect(key('Delete', true, { shiftKey: true })).toBeUndefined();
  expect(key('Delete', true, { repeat: true })).toBeUndefined();
  expect(key('o', false, { metaKey: true })).toBe('open');
  expect(key('o', false, { ctrlKey: true })).toBeUndefined();
  expect(key('x', true, { ctrlKey: true })).toBe('cut');
  expect(key('x', false, { metaKey: true })).toBe('cut');
  expect(key('x', false, { ctrlKey: true })).toBeUndefined();
  expect(key('x', true, { metaKey: true })).toBeUndefined();
  expect(key('x', false, { metaKey: true, repeat: true })).toBeUndefined();
  expect(key('x', false, { metaKey: true, isComposing: true })).toBeUndefined();
  expect(key('Enter', false, { isComposing: true })).toBeUndefined();
});
