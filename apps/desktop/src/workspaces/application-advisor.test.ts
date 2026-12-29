import { afterEach, it, expect, vi } from 'vitest';
import {
  readSettings,
  parseHistory,
  profiles,
  historyAdvice,
  recommendations,
} from './application-advisor';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});
it('distinguishes defaults, saved values and unavailable storage without writing', () => {
  localStorage.setItem('explorer.search.exclusions', JSON.stringify('private, ,builds'));
  localStorage.setItem('explorer.photos.size', '999');
  const write = vi.spyOn(Storage.prototype, 'setItem');
  const settings = readSettings();
  expect(settings).toEqual({
    scan: { source: 'Default', value: false },
    size: undefined,
    search: { source: 'Saved', value: 2 },
  });
  for (const p of profiles)
    expect(JSON.stringify(recommendations(settings, p))).not.toContain('private');
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw Error();
  });
  expect(Object.values(readSettings()).every((v) => v === undefined)).toBe(true);
  expect(write).not.toHaveBeenCalled();
});
it('reads explicit Local History scalars and respects disabled history', () => {
  const settings = parseHistory(
    '"workbench.localHistory.enabled": false,\n"workbench.localHistory.maxFileEntries": 25, "workbench.localHistory.maxFileSize": 100,',
  );
  expect(settings).toEqual({ enabled: false, maxFileEntries: 25, maxFileSize: 100 });
  for (const profile of profiles) expect(historyAdvice(settings!, profile)).toContain('off');
  expect(parseHistory('"workbench.localHistory.maxFileSize": 25')).toEqual({ maxFileSize: 25 });
});
it('rejects duplicate keys, malformed values, unrelated data and large pastes', () => {
  const entries = '"workbench.localHistory.maxFileEntries": 10';
  for (const input of [
    '',
    entries + ',' + entries,
    entries + ',"token":1',
    entries + ' '.repeat(1024),
    entries + '.2',
    '"workbench.localHistory.enabled": 1',
    '"workbench.localHistory.maxFileEntries": false',
    '"workbench.localHistory.maxFileSize": 0',
  ]) {
    expect(parseHistory(input)).toBeUndefined();
  }
});
