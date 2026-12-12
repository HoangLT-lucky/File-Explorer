import type { TabState } from './session';
type Peer = { id: string; name: string };
type Message =
  | { kind: 'discover' }
  | { kind: 'peer'; peer: Peer }
  | { kind: 'leave'; id: string }
  | { kind: 'transfer'; target: string; source: string; request: string; tab: TabState }
  | { kind: 'accepted'; target: string; request: string; ok: boolean };
/** Same-origin window discovery. Receiver acknowledges only after its durable checkpoint. */
export class WindowBus {
  private channel: BroadcastChannel;
  private peers = new Map<string, Peer>();
  private pending = new Map<string, (ok: boolean) => void>();
  private id = crypto.randomUUID();
  constructor(
    private name: () => string,
    private changed: (peers: Peer[]) => void,
    private receive: (tab: TabState) => Promise<boolean>,
  ) {
    this.channel = new BroadcastChannel('explorer.windows.v1');
    this.channel.onmessage = (event: MessageEvent<Message>) => {
      void this.message(event.data);
    };
    this.discover();
  }
  discover() {
    this.peers.clear();
    this.changed([]);
    this.channel.postMessage({ kind: 'discover' });
    this.announce();
  }
  private announce() {
    this.channel.postMessage({ kind: 'peer', peer: { id: this.id, name: this.name() } });
  }
  private async message(message: Message) {
    if (!message || typeof message !== 'object') return;
    if (message.kind === 'discover') this.announce();
    if (
      message.kind === 'peer' &&
      message.peer?.id !== this.id &&
      typeof message.peer?.name === 'string'
    ) {
      if (this.peers.size < 16) this.peers.set(message.peer.id, message.peer);
      this.changed([...this.peers.values()]);
    }
    if (message.kind === 'leave') {
      this.peers.delete(message.id);
      this.changed([...this.peers.values()]);
    }
    if (message.kind === 'transfer' && message.target === this.id) {
      const ok = await this.receive(message.tab).catch(() => false);
      this.channel.postMessage({
        kind: 'accepted',
        target: message.source,
        request: message.request,
        ok,
      });
    }
    if (message.kind === 'accepted' && message.target === this.id)
      this.pending.get(message.request)?.(message.ok);
  }
  transfer(target: string, tab: TabState): Promise<boolean> {
    const request = crypto.randomUUID();
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.pending.delete(request);
        resolve(false);
      }, 10000);
      this.pending.set(request, (ok) => {
        clearTimeout(timer);
        this.pending.delete(request);
        resolve(ok);
      });
      this.channel.postMessage({ kind: 'transfer', source: this.id, target, request, tab });
    });
  }
  dispose() {
    this.channel.postMessage({ kind: 'leave', id: this.id });
    this.channel.close();
    this.pending.forEach((resolve) => resolve(false));
  }
}
