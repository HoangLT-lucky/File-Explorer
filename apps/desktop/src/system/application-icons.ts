import { applicationIcon } from '../gateway';

type Listener = (src: string) => void;

// Share completed artwork and concurrent reads within one window. Bundle keys
// change on replacement. Only mounted consumers can keep a queued read alive.
export class ApplicationIcons {
  private readonly cache = new Map<string, string>();
  private readonly pending = new Map<string, Set<Listener>>();
  private readonly active = new Set<string>();
  private size = 0;

  subscribe(key: string, listener: Listener) {
    const hit = this.cache.get(key);
    if (hit) {
      this.cache.delete(key);
      this.cache.set(key, hit);
      listener(hit);
      return;
    }
    const listeners = this.pending.get(key) ?? new Set<Listener>();
    listeners.add(listener);
    this.pending.set(key, listeners);
    this.pump();
    return () => {
      listeners.delete(listener);
      if (!listeners.size && !this.active.has(key)) this.pending.delete(key);
    };
  }

  private pump() {
    for (const [key, listeners] of this.pending) {
      if (this.active.size >= 2) break;
      if (this.active.has(key)) continue;
      this.active.add(key);
      void this.load(key, listeners);
    }
  }

  private async load(key: string, listeners: Set<Listener>) {
    try {
      const src = await applicationIcon(key);
      if (!listeners.size) return;
      this.cache.set(key, src);
      this.size += src.length;
      while (this.size > 4 * 1024 * 1024 || this.cache.size > 64) {
        const oldest = this.cache.keys().next().value!;
        this.size -= this.cache.get(oldest)!.length;
        this.cache.delete(oldest);
      }
      for (const notify of listeners) notify(src);
    } catch {
      // Optional artwork. Keep the glyph and allow a later mount to retry.
    } finally {
      this.pending.delete(key);
      this.active.delete(key);
      this.pump();
    }
  }
}

export const applicationIcons = new ApplicationIcons();
