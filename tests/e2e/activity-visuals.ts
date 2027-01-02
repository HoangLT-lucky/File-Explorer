import { writeFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

// Resolve light-dark(), color-mix() and translucent layers with the engine's
// own sRGB conversion. Test against the least favorable desktop backdrop.
async function contrast(page: Page, view: string, mode: 'no-preference' | 'more') {
  const result = await page.evaluate((solid) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    const luminance = () => {
      const channels = Array.from(ctx.getImageData(0, 0, 1, 1).data, (v) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
    };
    const paint = (color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
    };
    const failures: string[] = [];
    const alpha = (node: Element) => {
      ctx.clearRect(0, 0, 1, 1);
      paint(getComputedStyle(node).backgroundColor);
      return ctx.getImageData(0, 0, 1, 1).data[3]!;
    };
    const chrome = alpha(document.querySelector('.app-shell')!);
    if (solid ? chrome !== 255 : chrome === 0 || chrome === 255)
      failures.push('Unexpected shell alpha ' + chrome);
    for (const panel of document.querySelectorAll(
      '.monitor-card, .system-list, .system-inspector, .process-table:not(.compact), .process-inspector, .activity-list, .ui-chart-plot',
    )) {
      if (panel.getClientRects().length && alpha(panel) !== 255)
        failures.push('Translucent data surface ' + panel.className);
    }
    const minima = { text: Infinity, graphic: Infinity };
    const nodes = document.querySelectorAll(
      '.activity-tabs button, .activity-resume, [role="group"][aria-label="System Activity"] .workspace-link-label, main#content *',
    );
    for (const node of nodes) {
      if (!node.getClientRects().length || node.closest(':disabled, option')) continue;
      const mark = node.matches(
        '.ui-chart-line, .ui-chart-dot, .ui-bar-track span, .ui-chart-legend i',
      );
      const icon = node.matches(
        '.system-app-icon, .application-disclosure .ui-icon, .monitor-icon, .monitor-rate-pair .ui-icon',
      );
      const placeholder = node.matches('input:placeholder-shown');
      if (
        !mark &&
        !icon &&
        !placeholder &&
        !Array.from(node.childNodes).some(
          (child) => child.nodeType === Node.TEXT_NODE && child.textContent?.trim(),
        )
      )
        continue;
      const style = getComputedStyle(node, placeholder ? '::placeholder' : null);
      const ancestors = [];
      for (let el = mark ? node.parentElement : node; el; el = el.parentElement)
        ancestors.push(getComputedStyle(el).backgroundColor);
      ctx.clearRect(0, 0, 1, 1);
      for (const color of ancestors.reverse()) paint(color);
      const bg = luminance();
      ctx.globalAlpha = Number(style.opacity);
      paint(mark ? style.backgroundColor : style.color);
      ctx.globalAlpha = 1;
      const fg = luminance();
      const ratio = (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05);
      const kind = mark || icon ? 'graphic' : 'text';
      minima[kind] = Math.min(minima[kind], ratio);
      if (ratio < (kind === 'graphic' ? 3 : 4.5))
        failures.push(
          [
            node.tagName,
            node.getAttribute('class'),
            node.textContent?.trim().slice(0, 28),
            ratio.toFixed(2),
          ].join(' '),
        );
    }
    return { minima, failures };
  }, mode === 'more');
  expect(result.minima.text).toBeLessThan(Infinity);
  if (view === 'Overview') expect(result.minima.graphic).toBeLessThan(Infinity);
  expect.soft(result.failures, view + ' ' + mode).toEqual([]);
  return result.minima;
}

export function activityVisualTests() {
  for (const platform of ['macOS', 'Windows']) {
    for (const preference of ['glass', 'system'] as const) {
      for (const colorScheme of ['light', 'dark'] as const) {
        test(`${platform} activity surfaces in ${colorScheme} with ${preference}`, async ({
          page,
          browserName,
        }, info) => {
          await page.setViewportSize({ width: 1280, height: 860 });
          await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
          if (preference === 'system') {
            await page.evaluate(() => {
              localStorage.setItem('explorer.material.v1', '"system"');
              localStorage.setItem('explorer.mac-palette.v1', '"Ocean"');
            });
            await page.reload();
          }
          await page.addStyleTag({
            content: `body { background-color: ${colorScheme === 'light' ? 'black' : 'white'} }`,
          });
          const shell = page.locator('.app-shell');
          const material = platform === 'macOS' || preference === 'glass' ? 'glass' : 'frosted';
          await expect(shell).toHaveAttribute('data-material', material);
          await page.getByRole('button', { name: 'System Activity', exact: true }).click();
          const tabs = page.getByRole('tablist', { name: 'System Activity' });
          const first = tabs.getByRole('tab', { name: 'Overview' });
          // Overview also subscribes to the fixture icon. Wait for its first decode
          // before navigating away, since an abandoned read is intentionally discarded.
          if (platform === 'macOS')
            await expect(page.locator('.overview-row .system-app-icon img')).toBeVisible();
          await first.press('End');
          await page.keyboard.press('Home');
          await expect(first).toBeFocused();
          await expect(first).toHaveCSS('outline-style', 'solid');
          await expect(first).toHaveCSS('outline-width', '2px');
          const glyphs = (area: string) =>
            page
              .locator(area + ' svg.ui-icon path')
              .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('d')));
          const tabIcons = await glyphs('.activity-tabs');
          expect(new Set(tabIcons).size).toBe(7);
          expect(tabIcons).toEqual(
            await glyphs('[role="group"][aria-label="System Activity"] .sidebar-item'),
          );
          const readings = [];
          for (const [name, surface] of [
            ['Overview', '.monitor-card'],
            ['Applications', '.system-inspector'],
            ['Processes', '.process-inspector'],
            ['History', '.audit-events'],
            ['Startup Items', '.startup-definitions'],
            ['Diagnostics', '.diagnostic-report'],
            ['Task Activity', '.activity-list'],
          ] as const) {
            const tab = tabs.getByRole('tab', { name, exact: true });
            if (name !== 'Overview') await tab.click();
            await expect(tab).toHaveAttribute('aria-selected', 'true');
            if (name === 'Overview') {
              await expect(page.getByRole('table', { name: 'System processes' })).toBeVisible();
              await page.getByRole('button', { name: 'Pause', exact: true }).click();
              await page.locator('.monitor-advanced > summary').click();
              await expect(page.locator('[data-pressure="warning"]')).toBeVisible();
              const monitor = page.getByRole('region', { name: 'System monitor' });
              await monitor.evaluate((node) => {
                node.scrollTop = 0;
              });
              await expect(monitor.getByRole('button', { name: /Review memory/ })).toBeInViewport();
              await expect(
                monitor.getByRole('button', { name: /Fixture Editor/ }),
              ).toBeInViewport();
            } else if (name === 'Applications') {
              await page.getByRole('button', { name: /Fixture Editor/ }).click();
              await page.getByRole('button', { name: 'Check activity' }).click();
              await page
                .getByRole('button', { name: 'Matched processes for Fixture Editor' })
                .click();
            } else if (name === 'Processes') {
              await page.getByRole('button', { name: /Inspect Fixture helper/ }).click();
            }
            if (name === 'Applications' || name === 'Processes') {
              const icons = page.locator('.system-app-icon');
              await expect(icons).toHaveCount(name === 'Applications' ? 2 : 1);
              await expect(page.locator('body')).toHaveAttribute(
                'data-icon-requests',
                platform === 'macOS' ? '1' : /^[1-9]/,
              );
              if (platform === 'macOS') {
                await expect(icons.locator('img')).toHaveCount(name === 'Applications' ? 2 : 1);
                await expect
                  .poll(() =>
                    icons
                      .locator('img')
                      .evaluateAll((images) =>
                        images.every(
                          (image) =>
                            image instanceof HTMLImageElement &&
                            image.naturalWidth === 128 &&
                            image.width === image.parentElement!.clientWidth,
                        ),
                      ),
                  )
                  .toBe(true);
              } else {
                await expect(icons.locator('svg')).toHaveCount(name === 'Applications' ? 2 : 1);
              }
            }
            if (name === 'Diagnostics') {
              await page.getByRole('button', { name: 'Capture snapshot' }).click();
            }
            if (name === 'Task Activity') {
              expect(new Set(await glyphs('.activity-row .task-icon')).size).toBe(4);
              await expect(page.locator('.activity-list .ui-status-badge')).toHaveText([
                'Running',
                'Failed',
                'Succeeded',
                'Cancelled',
              ]);
            }
            const panel = page.locator(surface).first();
            await expect(panel).toBeVisible();
            await page.mouse.move(0, 0);
            for (const mode of preference === 'glass'
              ? (['no-preference'] as const)
              : (['no-preference', 'more'] as const)) {
              await page.emulateMedia({ contrast: mode });
              await expect(shell).toHaveAttribute(
                'data-material',
                mode === 'more' ? 'solid' : material,
              );
              readings.push({ name, mode, ...(await contrast(page, name, mode)) });
              await page.screenshot({
                path: info.outputPath(name + '-' + mode + '.png'),
                scale: 'css',
                animations: 'disabled',
              });
            }
            await page.emulateMedia({ contrast: 'no-preference' });
          }
          const path = info.outputPath('activity-contrast.json');
          await writeFile(path, JSON.stringify(readings, null, 2));
          await info.attach('activity-contrast', { path, contentType: 'application/json' });
          if (browserName === 'chromium' && platform === 'Windows' && preference === 'system') {
            await page.emulateMedia({ forcedColors: 'active' });
            await expect(shell).toHaveAttribute('data-material', 'solid');
            await tabs.getByRole('tab', { name: 'Task Activity' }).press('ArrowLeft');
            const diagnostics = tabs.getByRole('tab', { name: 'Diagnostics', selected: true });
            await expect(diagnostics).toBeFocused();
            await diagnostics.press('ArrowLeft');
            await expect(
              tabs.getByRole('tab', { name: 'Startup Items', selected: true }),
            ).toBeFocused();
            await tabs.getByRole('tab', { name: 'Startup Items' }).press('ArrowLeft');
            const history = tabs.getByRole('tab', { name: 'History', selected: true });
            await expect(history).toBeFocused();
            await history.press('ArrowLeft');
            const selected = tabs.getByRole('tab', { name: 'Processes', selected: true });
            await expect(selected).toBeFocused();
            await expect(selected).toHaveCSS('outline-style', 'solid');
            await page.getByRole('button', { name: /Inspect Fixture helper/ }).click();
            await expect(
              page.locator('.process-table tr[data-selected="true"] td').first(),
            ).toHaveCSS('border-inline-start-width', '3px');
          }
        });
      }
    }
  }
}
