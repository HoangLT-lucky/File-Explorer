// Only loaded for the isolated native performance profile.
import type { ShellController } from '../shell/controller';
import { invoke } from '@tauri-apps/api/core';
import * as gateway from '../gateway';

const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
async function report(metric: string, values: number[]) {
  await invoke('frontend_ready', {
    request: { version: 1, requestId: crypto.randomUUID() },
    performance: { metric, micros: values.map((value) => Math.round(value * 1000)) },
  });
}
async function sample(metric: string, run: (i: number) => Promise<unknown>) {
  const times = [];
  for (let i = 0; i < 35; i++) {
    const start = performance.now();
    await run(i);
    if (i >= 5) times.push(performance.now() - start);
  }
  await report(metric, times);
}
async function gridWith(prefix: string) {
  for (let i = 0; i < 300; i++) {
    await frame();
    const grid = document.querySelector<HTMLElement>('.native-directory .file-canvas');
    if (grid?.querySelector('[data-file-index="0"]')?.textContent?.includes(prefix)) return grid;
  }
  throw Error('Missing fixture');
}
// Exercise the normal Overview on a disposable native profile. Require two
// distinct process readings before the external sampler starts its warm-up.
export async function measureActivity(controller: ShellController) {
  await gridWith('entry-');
  controller.commands.execute('system-activity');
  let first: string | undefined;
  for (let i = 0; i < 140; i++) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    const monitor = document.querySelector(
      '#content[aria-labelledby="activity-tab-overview"] .monitor-workspace',
    );
    const stamp = monitor?.querySelector('.system-process-heading small')?.textContent;
    if (
      !document.hidden &&
      stamp &&
      monitor?.querySelector('.process-monitor tbody tr[data-index]') &&
      monitor.querySelector('.monitor-status[data-state="live"]')
    ) {
      first ??= stamp;
      if (stamp !== first) {
        await gateway.announceReady();
        return;
      }
    }
  }
  throw Error('Missing live activity samples');
}

export async function measureDesktop(root: string, audit: boolean, controller: ShellController) {
  await gridWith('entry-');
  const address = document.querySelector<HTMLInputElement>(
    '.native-directory input[aria-label="Address"]',
  )!;
  address.focus();
  await frame();
  if (document.activeElement !== address) throw Error('Address unavailable');
  await gateway.announceReady();
  if (!audit) return;
  let stage = 0;
  try {
    await sample('Status', gateway.getStatus);
    stage++;
    const browse = (location: string, snapshot: string | null = null, signal?: AbortSignal) =>
      gateway.browseDirectory(
        { location, path: null, snapshot, offset: 0, query: '', sort: 'name', descending: false },
        signal,
      );
    const small = await browse(root);
    await sample('Page', async () => {
      const result = await browse(root, small.snapshot);
      if (result.entries.length !== 256) throw Error('Incomplete page');
    });
    await gateway.releaseDirectory(small.snapshot);
    stage++;
    const navigation: number[] = [];
    for (let i = 0; i < 35; i++) {
      const start = performance.now();
      const next = await browse(root);
      if (next.total !== 10000 || next.partial) throw Error('Incomplete directory');
      if (i >= 5) navigation.push(performance.now() - start);
      await gateway.releaseDirectory(next.snapshot);
    }
    await report('Browse', navigation);
    stage++;
    const cancelled = [];
    for (let i = 0; i < 35; i++) {
      const controller = new AbortController();
      const pending = browse(root + '-large', null, controller.signal);
      await new Promise((resolve) => setTimeout(resolve, 25));
      const start = performance.now();
      controller.abort();
      const code = await pending.then(
        () => 'completed',
        (error: { code: string }) => error.code,
      );
      if (code !== 'Cancelled') throw Error('Unexpected cancellation');
      if (i >= 5) cancelled.push(performance.now() - start);
    }
    await report('Cancel', cancelled);
    stage++;
    const media = await browse(root + '-images');
    for (const metric of ['Thumbnail', 'Switch']) {
      const image = new Image();
      await sample(metric, async (i) => {
        const c = new AbortController();
        try {
          const url =
            metric === 'Thumbnail'
              ? await gateway.loadThumbnail(media.snapshot, i, 128, false, c.signal)
              : (await gateway.loadPreview(media.snapshot, i, 1, c.signal, { prefetch: false }))
                  .url;
          if (!url) throw Error('Image unavailable');
          image.src = url;
          await image.decode();
          if (!image.naturalWidth) throw Error('Empty image');
        } finally {
          c.abort();
        }
      });
      stage++;
    }
    await gateway.releaseDirectory(media.snapshot);
    await sample('Navigation', async (i) => {
      controller.navigate(i % 2 ? root : root + '-other');
      controller.restoreLayout(controller.state.session, controller.state.workspace.activeTab);
      await gridWith(i % 2 ? 'entry-' : 'other-');
    });
    stage++;
    const grid = await gridWith('other-');
    // Alternate distant viewports in the initially resident 256-row page.
    // Wait for the destination row rather than just a scroll event.
    const height = grid.querySelector<HTMLElement>('.file-virtual-row')!.offsetHeight;
    await sample('Cached', async (i) => {
      const index = i % 2 ? 128 : 0;
      grid.scrollTop = height * index;
      for (let frameCount = 0; frameCount < 60; frameCount++) {
        await frame();
        const row = grid.querySelector<HTMLElement>(`[data-file-index="${index}"]`);
        if (row?.textContent?.includes('other-')) return;
      }
      throw Error('Cached row missing');
    });
    stage++;
    let previous = await frame();
    for (let j = 0; j < 6; j++) {
      const times = [];
      for (let i = 0; i < 30; i++) {
        grid.scrollTop += 120;
        const now = await frame();
        times.push(now - previous);
        previous = now;
      }
      await report('Scroll', times);
      previous = await frame();
    }
  } catch {
    await report('Failed', Array(30).fill(stage));
  } finally {
    await gateway.quitShell();
  }
}
