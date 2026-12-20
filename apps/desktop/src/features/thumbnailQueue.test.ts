import { expect, it, vi } from 'vitest';
import { scheduleThumbnail } from './thumbnailQueue';

it('prioritizes visible requests, cancels queued work and releases failed slots', async () => {
  const calls: string[] = [];
  let release!: () => void;
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  const tasks = Array.from({ length: 4 }, (_, i) =>
    scheduleThumbnail(false, async () => {
      calls.push(`active-${i}`);
      await hold;
    }),
  );
  const background = scheduleThumbnail(true, async () => {
    calls.push('background');
  });
  const cancelled = scheduleThumbnail(false, async () => {
    calls.push('cancelled');
  });
  cancelled.cancel();
  const promoted = scheduleThumbnail(true, async (prefetch) => {
    calls.push(`promoted-${prefetch}`);
    throw Error('decoder unavailable');
  });
  promoted.prioritize(false);
  const visible = scheduleThumbnail(false, async () => {
    calls.push('visible');
  });
  try {
    await vi.waitFor(() => expect(calls).toHaveLength(4));
    release();
    await vi.waitFor(() => expect(calls).toContain('visible'));
    expect(calls).toContain('promoted-false');
    expect(calls).not.toContain('cancelled');
    await vi.waitFor(() => expect(calls).toContain('background'));
    expect(calls.indexOf('visible')).toBeLessThan(calls.indexOf('background'));
  } finally {
    release();
    [...tasks, background, promoted, visible].forEach((task) => task.cancel());
  }
});
