import { photoSize } from '../settings/advisor-preferences';
import { useStoredState } from '../hooks/useStoredState';

export function usePhotoPreferences() {
  const [paired, pair] = useStoredState(
    'explorer.photos.pair',
    true,
    (v): v is boolean => typeof v === 'boolean',
  );
  const [size, resize] = useStoredState(photoSize.key, photoSize.fallback, photoSize.valid);
  return { paired, pair, size, resize };
}
