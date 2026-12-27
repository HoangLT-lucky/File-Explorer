import { useSyncExternalStore } from 'react';
import { useStoredState } from '../hooks/useStoredState';

export const palettes = ['System', 'Graphite', 'Ocean', 'Sage', 'Violet', 'Rose'] as const;
type Palette = (typeof palettes)[number];

export type WindowMaterial = 'solid' | 'frosted' | 'glass' | 'system';
export type AppliedMaterial = Exclude<WindowMaterial, 'system'>;
export type MaterialPlatform = 'mac' | 'windows' | 'other';

// Keep the previous glass/solid value and storage key: both are valid choices.
export const materialOptions = [
  { value: 'system', label: 'System default' },
  { value: 'solid', label: 'Solid' },
  { value: 'frosted', label: 'Frosted Glass' },
  { value: 'glass', label: 'Liquid Glass-inspired' },
] as const;

export function isWindowMaterial(value: unknown): value is WindowMaterial {
  return materialOptions.some((option) => option.value === value);
}

export function resolveMaterial(
  preference: WindowMaterial,
  platform: MaterialPlatform,
  supportsEffects: boolean,
  reduceTransparency: boolean,
): AppliedMaterial {
  if (reduceTransparency || !supportsEffects || preference === 'solid') return 'solid';
  if (preference === 'system') {
    if (platform === 'mac') return 'glass';
    if (platform === 'windows') return 'frosted';
    return 'solid';
  }
  return preference;
}

export function materialPlatform(platform: string): MaterialPlatform {
  if (platform.startsWith('Win')) return 'windows';
  if (platform.startsWith('Mac')) return 'mac';
  return 'other';
}

// Query each separately to avoid an unsupported preference making other queries
// unusable on an older webview.
const accessibilityQueries = [
  '(prefers-reduced-transparency: reduce)',
  '(prefers-contrast: more)',
  '(forced-colors: active)',
];
const media = accessibilityQueries.flatMap((query) => {
  const result = globalThis.window?.matchMedia?.(query);
  return result ? [result] : [];
});
function subscribe(update: () => void) {
  media.forEach((item) => item.addEventListener('change', update));
  return () => media.forEach((item) => item.removeEventListener('change', update));
}
function systemNeedsSolid() {
  return media.some((item) => item.matches);
}
function supportsMaterials() {
  return (
    !!globalThis.CSS?.supports?.('color', 'light-dark(black, white)') &&
    (CSS.supports('backdrop-filter', 'blur(1px)') ||
      CSS.supports('-webkit-backdrop-filter', 'blur(1px)'))
  );
}

export function useWindowMaterial(platform: MaterialPlatform) {
  const [preference, setPreference] = useStoredState<WindowMaterial>(
    'explorer.material.v1',
    'glass',
    isWindowMaterial,
  );
  const [reduce, setReduce] = useStoredState(
    'explorer.reduce-transparency.v1',
    false,
    (value): value is boolean => typeof value === 'boolean',
  );
  const [palette, setPalette] = useStoredState<Palette>(
    'explorer.mac-palette.v1',
    'System',
    (value): value is Palette => palettes.some((name) => name === value),
  );
  const [tint, setTint] = useStoredState(
    'explorer.mac-tint.v1',
    true,
    (value): value is boolean => typeof value === 'boolean',
  );
  const [reduceMotion, setReduceMotion] = useStoredState(
    'explorer.reduce-motion.v1',
    false,
    (value): value is boolean => typeof value === 'boolean',
  );
  const systemReduce = useSyncExternalStore(subscribe, systemNeedsSolid, () => false);
  const supported = supportsMaterials();
  const applied = resolveMaterial(preference, platform, supported, reduce || systemReduce);
  return {
    mac: platform === 'mac',
    palette,
    setPalette,
    tint,
    setTint,
    reduceMotion,
    setReduceMotion,
    preference,
    setPreference,
    reduce,
    setReduce,
    systemReduce,
    supported,
    applied,
  };
}
