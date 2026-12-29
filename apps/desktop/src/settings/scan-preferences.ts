import { useState } from 'react';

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
  const [conservative, updateMode] = useState(() => {
    try {
      return localStorage.getItem('storage:conservative') === 'true';
    } catch {
      return false;
    }
  });
  const [excluded, updateNames] = useState(() => {
    try {
      return localStorage.getItem('storage:excluded') ?? '';
    } catch {
      return '';
    }
  });
  // Opening Storage must not write defaults or replace unreadable preferences.
  function persist(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* Session-only fallback. */
    }
  }
  function setConservative(value: boolean) {
    updateMode(value);
    persist('storage:conservative', String(value));
  }
  function setExcluded(value: string) {
    updateNames(value);
    persist('storage:excluded', value);
  }
  return { conservative, setConservative, excluded, setExcluded, ...parseScanExclusions(excluded) };
}
