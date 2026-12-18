import { expect, test } from '@playwright/test';

test('profile directory navigation and continuous scrolling', async ({ page, browserName }) => {
  await page.addInitScript(() => {
    let formats = 0;
    Intl.NumberFormat = new Proxy(Intl.NumberFormat, {
      construct(target, args) {
        formats++;
        return Reflect.construct(target, args);
      },
    });
    Object.defineProperty(window, 'formatCount', { get: () => formats });
  });
  await page.goto('/?core-explorer-check');
  const grid = page.getByRole('grid', { name: 'Files' });
  await expect(grid).toHaveAttribute('aria-rowcount', '100001');
  const times = await page.evaluate(async () => {
    const address = document.querySelector<HTMLInputElement>(
      '.native-directory input[aria-label="Address"]',
    )!;
    const samples = [];
    for (let i = 0; i < 35; i++) {
      const now = performance.now();
      const previous = document.querySelector('[role=grid]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
        address,
        '/fixture-' + i,
      );
      address.dispatchEvent(new Event('input', { bubbles: true }));
      address.form!.requestSubmit();
      while (previous?.isConnected || !document.querySelector('[data-file-index="0"]')) {
        if (performance.now() - now > 2000) throw Error('Directory did not change');
        await new Promise(requestAnimationFrame);
      }
      if (i >= 5) samples.push(performance.now() - now);
    }
    return samples;
  });
  const session = browserName === 'chromium' ? await page.context().newCDPSession(page) : null;
  await session?.send('Performance.enable');
  const snapshot = async () => {
    const metrics = await session?.send('Performance.getMetrics');
    return Object.fromEntries(metrics?.metrics.map(({ name, value }) => [name, value]) ?? []);
  };
  const before = await snapshot();
  const result = await grid.evaluate(async (element) => {
    const frames: number[] = [];
    const start = Reflect.get(window, 'formatCount') as number;
    let maxRows = 0;
    let previous = await new Promise<number>((resolve) => requestAnimationFrame(resolve));
    for (let i = 0; i < 180; i++) {
      element.scrollTop += 120;
      const current = await new Promise<number>((resolve) => requestAnimationFrame(resolve));
      frames.push(current - previous);
      previous = current;
      maxRows = Math.max(maxRows, element.querySelectorAll('[data-file-index]').length);
    }
    return { frames, maxRows, formats: (Reflect.get(window, 'formatCount') as number) - start };
  });
  const after = await snapshot();
  await session?.detach();
  const stats = (ms: number[]) => {
    const sorted = ms.slice().sort((a, b) => a - b);
    return {
      p50: sorted[Math.ceil(ms.length / 2) - 1],
      p95: sorted[Math.ceil(ms.length * 0.95) - 1],
      max: sorted.at(-1),
      mean: ms.reduce((a, b) => a + b, 0) / ms.length,
    };
  };
  console.log(
    JSON.stringify({
      browserName,
      navigation: stats(times),
      scroll: stats(result.frames),
      maxRows: result.maxRows,
      formats: result.formats,
      ...(session
        ? {
            scriptMs: 1000 * (after.ScriptDuration! - before.ScriptDuration!),
            layoutMs: 1000 * (after.LayoutDuration! - before.LayoutDuration!),
          }
        : {}),
    }),
  );
  expect(result.maxRows).toBeGreaterThan(0);
  expect(result.maxRows).toBeLessThan(150);
  await expect(grid.locator('[data-file-index]').first()).not.toContainText('Loading…');
});
