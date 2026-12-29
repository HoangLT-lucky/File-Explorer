// Also used by the owning workspaces, so advice follows their validation rules.
export const photoSize = {
  key: 'explorer.photos.size',
  fallback: 190,
  valid: (v: unknown): v is number =>
    typeof v === 'number' && Number.isFinite(v) && v >= 130 && v <= 320,
};
export const searchExclusions = {
  key: 'explorer.search.exclusions',
  fallback: '',
  valid: (v: unknown): v is string => typeof v === 'string' && v.length <= 4096,
};
