import type { Session } from './session';
/** One in-flight checkpoint per controller; serialization stays off the renderer thread. */
export class SessionSerializer {
  private worker?: Worker;
  serialize(session: Session): Promise<string> {
    if (typeof Worker === 'undefined') return Promise.resolve(JSON.stringify(session));
    this.worker ??= new Worker(new URL('./session-worker.ts', import.meta.url), { type: 'module' });
    const worker = this.worker;
    return new Promise((resolve, reject) => {
      worker.onmessage = (event: MessageEvent<string>) => resolve(event.data);
      worker.onerror = () => reject(Error('Session serialization failed'));
      worker.postMessage(session);
    });
  }
  dispose() {
    this.worker?.terminate();
  }
}
