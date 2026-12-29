import { photoSize, searchExclusions } from '../settings/advisor-preferences';
import { thumbnailPixels } from '../features/media-formats';

function preference<T>(key: string, fallback: T, valid: (v: unknown) => v is T) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return { value: fallback, source: 'Default' };
    const value: unknown = JSON.parse(raw);
    if (valid(value)) return { value, source: 'Saved' };
  } catch {
    /* An unreadable preference is unknown. */
  }
}

export function readSettings() {
  const scan = preference(
    'storage:conservative',
    false,
    (v): v is boolean => typeof v === 'boolean',
  );
  const size = preference(photoSize.key, photoSize.fallback, photoSize.valid);
  const search = preference(
    searchExclusions.key,
    searchExclusions.fallback,
    searchExclusions.valid,
  );
  // Keep counts only. Exclusions can contain private names.
  return {
    scan,
    size,
    search: search && {
      source: search.source,
      value: search.value.split(',').filter((v) => v.trim()).length,
    },
  };
}

export const profiles = ['Performance-first', 'Balanced', 'Storage-saving'] as const;
export type Profile = (typeof profiles)[number];

export function recommendations(settings: ReturnType<typeof readSettings>, profile: Profile) {
  const { scan, size, search } = settings;
  const fast = profile === 'Performance-first';
  const compact = profile === 'Storage-saving';
  const target = compact ? 130 : fast ? 160 : photoSize.fallback;
  const pixels = thumbnailPixels(target - 16);
  return [
    {
      title: 'Disk analysis',
      icon: 'analyze',
      location: 'Settings → Storage & cleanup',
      source: scan?.source,
      current: scan && (scan.value ? 'Conservative scan on' : 'Conservative scan off'),
      advice: compact
        ? (scan?.value
            ? 'For a fuller inventory, review which folders conservative scans skip.'
            : 'Use full scans to locate large generated folders.') +
          ' Check ownership before considering cleanup.'
        : fast
          ? (scan?.value
              ? 'Keep conservative scanning on.'
              : 'Consider conservative scanning for frequent checks.') +
            ' Skipping generated folders reduces work but can hide usage.'
          : 'Use conservative scans for quick checks and full scans when you need a more complete total.',
    },
    {
      title: 'Search exclusions',
      icon: 'search',
      location: 'Search → Advanced search & index settings',
      source: search?.source,
      current: search && search.value + ' excluded ' + (search.value === 1 ? 'name' : 'names'),
      advice: compact
        ? 'Use direct search to avoid building another local index. It can take longer for large folders.'
        : fast
          ? 'Index frequently searched folders. ' +
            (search?.value
              ? 'Check that exclusions still cover generated files.'
              : 'Consider excluding generated folders to reduce indexing work.')
          : 'Index folders you search often and use direct search elsewhere. Excluded names can hide matches.',
    },
    {
      title: 'Photo thumbnails',
      icon: 'image',
      location: 'Settings → Photography',
      source: size?.source,
      current: size && size.value + ' px tiles',
      advice:
        (size?.value === target ? 'Keep' : 'Try') +
        ' ' +
        target +
        ' px tiles. ' +
        (size && thumbnailPixels(size.value - 16) === pixels
          ? 'This stays in the same ' + pixels + ' px thumbnail tier on this display.'
          : 'This requests ' + pixels + ' px thumbnails on this display.') +
        (compact
          ? ' Existing cached images remain.'
          : fast
            ? ' Smaller tiles can show more photos at once.'
            : ' Check that details are easy to see.'),
    },
  ] as const;
}

export type HistorySettings = { enabled?: boolean; maxFileEntries?: number; maxFileSize?: number };

// Accept only selected scalar settings, never a full configuration or arbitrary JSON.
export function parseHistory(text: string): HistorySettings | undefined {
  if (text.length > 1024) return;
  const lines = text.trim().replace(/,$/, '').split(',');
  if (lines.length > 3) return;
  const result: HistorySettings = {};
  for (const line of lines) {
    const match =
      /^\s*"workbench\.localHistory\.(enabled|maxFileEntries|maxFileSize)"\s*:\s*(true|false|[1-9]\d{0,8})\s*$/.exec(
        line,
      );
    if (!match) return;
    const [, key, value] = match;
    if (!key || Object.hasOwn(result, key)) return;
    if (key === 'enabled') {
      if (value !== 'true' && value !== 'false') return;
      result.enabled = value === 'true';
    } else if (key === 'maxFileEntries' || key === 'maxFileSize') {
      if (!Number.isInteger(Number(value))) return;
      result[key] = Number(value);
    }
  }
  return result;
}

export function historyAdvice(settings: HistorySettings, profile: Profile) {
  if (settings.enabled === false)
    return 'Local History is off in this selection. Check your backup and version control coverage before relying on them for recovery.';
  if (profile === 'Storage-saving')
    return 'Review the per-file entry limit before reducing it. A lower limit leaves fewer older versions available for recovery.';
  if (profile === 'Performance-first')
    return 'Review the file size limit if saving large files is slow. Files over the limit lose Local History coverage.';
  return 'Keep enough versions for recent edits and use independent backups for long-term recovery.';
}
