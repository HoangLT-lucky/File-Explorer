export type Appearance = 'system' | 'light' | 'dark';
export type Density = 'compact' | 'comfortable';
const preferenceKey = 'explorer.appearance.v1';
let sessionValue = '';
export function snapshot() {
  try {
    return localStorage.getItem(preferenceKey) ?? sessionValue;
  } catch {
    return sessionValue;
  }
}
export function subscribe(notify: () => void) {
  window.addEventListener('explorer-appearance', notify);
  window.addEventListener('storage', notify);
  return () => {
    window.removeEventListener('explorer-appearance', notify);
    window.removeEventListener('storage', notify);
  };
}
export type AppearancePreference = { appearance: Appearance; density: Density };
export function writeAppearance(value: AppearancePreference) {
  sessionValue = JSON.stringify(value);
  try {
    localStorage.setItem(preferenceKey, sessionValue);
  } catch {
    /* Session state still updates. */
  }
  window.dispatchEvent(new Event('explorer-appearance'));
}
export function resetAppearance() {
  writeAppearance({ appearance: 'system', density: 'compact' });
}
