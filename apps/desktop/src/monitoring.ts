// Window-local fanout. Native events carry snapshot IDs only, never paths or entries.
type Listener = (ids: readonly string[] | null) => void;
const subscribers = new Set<Listener>();
export function subscribeChanges(listener: Listener) {
  subscribers.add(listener);
  return () => {
    subscribers.delete(listener);
  };
}
export function directoryChanged(payload: unknown) {
  if (
    !Array.isArray(payload) ||
    payload.length > 4 ||
    !payload.every((id) => typeof id === 'string' && /^\d{1,20}$/.test(id))
  )
    return;
  for (const listener of subscribers) listener(payload);
}
export function volumesChanged() {
  for (const listener of subscribers) listener(null);
}
