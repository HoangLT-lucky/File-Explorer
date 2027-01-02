import { useState, useSyncExternalStore } from 'react';

export const activityKey = 'explorer.activity-preferences.v1';
export const intervals = [3000, 5000, 10000] as const;
const defaults = { intervalMs: 3000, background: false, notifications: false };
type Preferences = typeof defaults;
const changed = 'explorer:activity-preferences';

function valid(value: unknown): value is Preferences {
  if (!value || typeof value !== 'object') return false;
  const p = value as Partial<Preferences>;
  return (
    Object.keys(p).length === 3 &&
    intervals.some((n) => n === p.intervalMs) &&
    typeof p.background === 'boolean' &&
    typeof p.notifications === 'boolean'
  );
}
export function parseActivityPreferences(raw: string | null): Preferences {
  try {
    const value: unknown = JSON.parse(raw ?? 'null');
    if (valid(value)) return value;
  } catch {
    /* Ignore invalid stored data. */
  }
  return defaults;
}
function read() {
  try {
    return localStorage.getItem(activityKey);
  } catch {
    return null;
  }
}
export function taskNotificationsEnabled() {
  return parseActivityPreferences(read()).notifications;
}
function subscribe(update: () => void) {
  const storage = (event: StorageEvent) => {
    if (event.key === null || event.key === activityKey) update();
  };
  window.addEventListener('storage', storage);
  window.addEventListener(changed, update);
  return () => {
    window.removeEventListener('storage', storage);
    window.removeEventListener(changed, update);
  };
}
export function useActivityPreferences() {
  const preferences = parseActivityPreferences(useSyncExternalStore(subscribe, read));
  const [failed, setFailed] = useState(false);
  function update(patch: Partial<Preferences>) {
    const next = { ...parseActivityPreferences(read()), ...patch };
    if (!valid(next)) return;
    try {
      localStorage.setItem(activityKey, JSON.stringify(next));
      setFailed(false);
      window.dispatchEvent(new Event(changed));
    } catch {
      setFailed(true);
    }
  }
  return { preferences, update, failed };
}
