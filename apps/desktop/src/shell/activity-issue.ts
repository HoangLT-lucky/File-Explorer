import type { ApiError } from '@explorer/contracts';

// Only the code is public UI input. Never interpolate exception text, paths or capability keys.
const issues = {
  Forbidden: 'Access denied.',
  AuthenticationRequired: 'Authentication required.',
  Busy: 'Another check is in progress.',
  TimedOut: 'The request timed out.',
  Unsupported: 'Unavailable on this platform.',
  StorageUnavailable: 'Local storage is unavailable.',
  Cancelled: 'The request was cancelled.',
} satisfies Partial<Record<ApiError['code'], string>>;

export function activityIssue(error: unknown) {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
  if (typeof code === 'string' && Object.hasOwn(issues, code))
    return issues[code as keyof typeof issues];
  return '';
}

export function activityFailure(error: unknown, fallback: string) {
  return activityIssue(error) || fallback;
}
