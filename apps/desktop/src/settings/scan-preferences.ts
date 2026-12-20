import { useEffect, useState } from 'react';

export function parseScanExclusions(text: string) {
  const exclusions = text
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  const invalid =
    exclusions.length > 64 ||
    exclusions.some(
      (v) =>
        new TextEncoder().encode(v).length > 255 ||
        v.includes('/') ||
        v.includes('\\') ||
        v === '.' ||
        v === '..' ||
        v.includes('\0'),
    );
  return { exclusions, invalid };
}

// Cleanup shares the preference, but uses the stricter native search/cleanup policy.
export function cleanupExclusionsInvalid(exclusions: string[]) {
  return exclusions.some((name) => new TextEncoder().encode(name).length > 128);
}

// Preserve the two existing raw localStorage keys, including invalid drafts.
export function useScanPreferences() {
  const [conservative, setConservative] = useState(() => {
    try {
      return localStorage.getItem('storage:conservative') === 'true';
    } catch {
      return false;
    }
  });
  const [excluded, setExcluded] = useState(() => {
    try {
      return localStorage.getItem('storage:excluded') ?? '';
    } catch {
      return '';
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('storage:conservative', String(conservative));
      localStorage.setItem('storage:excluded', excluded);
    } catch {
      /* Session-only fallback. */
    }
  }, [conservative, excluded]);
  return { conservative, setConservative, excluded, setExcluded, ...parseScanExclusions(excluded) };
}
