import { useStoredState } from '../hooks/useStoredState';

export function usePhotoPreferences() {
  const [paired, pair] = useStoredState(
    'explorer.photos.pair',
    true,
    (v): v is boolean => typeof v === 'boolean',
  );
  const [size, resize] = useStoredState(
    'explorer.photos.size',
    190,
    (v): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 130 && v <= 320,
  );
  return { paired, pair, size, resize };
}
