import { useEffect, useSyncExternalStore } from 'react';
import { Select } from './controls';
import {
  snapshot,
  subscribe,
  writeAppearance,
  type Appearance,
  type Density,
} from './appearance-store';
export type { Appearance, Density } from './appearance-store';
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
  return (
    <>
      <Select
        label="Appearance"
        value={appearance}
        onChange={(e) =>
          writeAppearance({ ...preferences, appearance: e.target.value as Appearance })
        }
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </Select>
      <Select
        label="Density"
        value={density}
        onChange={(e) => writeAppearance({ ...preferences, density: e.target.value as Density })}
      >
        <option value="compact">Compact</option>
        <option value="comfortable">Comfortable</option>
      </Select>
    </>
  );
}
