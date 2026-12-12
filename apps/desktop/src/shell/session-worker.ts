import type { Session } from './session';
const scope = self as unknown as {
  onmessage: (event: MessageEvent<Session>) => void;
  postMessage: (data: string) => void;
};
scope.onmessage = (event) => scope.postMessage(JSON.stringify(event.data));
