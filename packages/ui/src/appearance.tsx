import { useEffect, useSyncExternalStore } from 'react';
import { Select } from './controls';
export type Appearance = 'system' | 'light' | 'dark';
export type Density = 'compact' | 'comfortable';
const preferenceKey = 'explorer.appearance.v1';
let sessionValue = '';
function snapshot() {
  try {
    return localStorage.getItem(preferenceKey) ?? sessionValue;
  } catch {
    return sessionValue;
  }
}
function subscribe(notify: () => void) {
  window.addEventListener('explorer-appearance', notify);
  window.addEventListener('storage', notify);
  return () => {
    window.removeEventListener('explorer-appearance', notify);
    window.removeEventListener('storage', notify);
  };
}
export function AppearanceControls() {
  const raw = useSyncExternalStore(subscribe, snapshot);
  let preferences: { appearance: Appearance; density: Density } = {
    appearance: 'system',
    density: 'compact',
  };
  try {
    const value = JSON.parse(raw);
    preferences = {
      appearance: ['light', 'dark'].includes(value?.appearance) ? value.appearance : 'system',
      density: value?.density === 'comfortable' ? 'comfortable' : 'compact',
    };
  } catch {
    /* Invalid preferences use safe defaults. */
  }
  const { appearance, density } = preferences;
  useEffect(() => {
    document.documentElement.dataset.appearance = appearance;
    document.documentElement.dataset.density = density;
  }, [appearance, density]);
  const update = (value: typeof preferences) => {
    sessionValue = JSON.stringify(value);
    try {
      localStorage.setItem(preferenceKey, sessionValue);
    } catch {
      /* Session state still updates. */
    }
    window.dispatchEvent(new Event('explorer-appearance'));
  };
  return (
    <>
      <Select
        label="Appearance"
        value={appearance}
        onChange={(e) => update({ ...preferences, appearance: e.target.value as Appearance })}
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </Select>
      <Select
        label="Density"
        value={density}
        onChange={(e) => update({ ...preferences, density: e.target.value as Density })}
      >
        <option value="compact">Compact</option>
        <option value="comfortable">Comfortable</option>
      </Select>
    </>
  );
}
