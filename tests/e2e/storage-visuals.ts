import { expect, test, type Locator, type Page } from '@playwright/test';

export async function readableButton(button: Locator) {
  const contrast = await button.evaluate((node) => {
    const style = getComputedStyle(node);
    const luminance = (color: string) => {
      const rgb = color.match(/[\d.]+/g)?.map(Number);
      if (!rgb || rgb.length !== 3 || !color.startsWith('rgb('))
        throw Error('Expected opaque RGB: ' + color);
      const [r, g, b] = rgb
        .map((n) => n / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const a = luminance(style.color),
      b = luminance(style.backgroundColor);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
  expect(contrast).toBeGreaterThanOrEqual(4.5);
}

// Compare native-host rasterizations only on the host that produced them.
// Geometry and accessibility assertions still run on every CI host.
async function baseline(element: Locator, name: string) {
  if (process.platform === 'darwin') {
    await expect(element).toHaveScreenshot(name + '.png', {
      animations: 'disabled',
      scale: 'css',
      maxDiffPixelRatio: 0.002,
    });
  } else {
    await element.screenshot({
      path: test.info().outputPath(name + '.png'),
      animations: 'disabled',
    });
  }
}

export function storageVisualTests(openSection: (page: Page, name: string) => Promise<void>) {
  for (const [platform, colorScheme, width, height, deviceScaleFactor] of [
    ['macOS', 'light', 900, 600, 1],
    ['Windows', 'light', 900, 600, 1],
    ['Windows', 'dark', 1152, 720, 1.25],
    ['Windows', 'light', 1280, 720, 1.5],
    ['Windows', 'dark', 1920, 1080, 2],
    ['macOS', 'dark', 1920, 1080, 2],
  ] as const) {
    test.describe(platform + ' at ' + deviceScaleFactor, () => {
      test.use({
        viewport: { width, height },
        deviceScaleFactor,
        colorScheme,
        reducedMotion: 'reduce',
        locale: 'en-US',
        timezoneId: 'UTC',
      });
      test(platform + ' storage visuals ' + colorScheme, async ({ page, browserName }, info) => {
        // On macOS, WebKit uses Option+Tab to include all controls.
        const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
        expect(await page.evaluate(() => devicePixelRatio)).toBeCloseTo(deviceScaleFactor);
        await page.mouse.move(1, 1);
        const grid = page.getByRole('grid', { name: 'Files' });
        await grid.locator('[data-file-index="1"]').click();
        await grid.press('Shift+F10');
        const menu = page.getByRole('menu', { name: 'File actions' });
        await expect(menu).toBeInViewport({ ratio: 1 });
        await page.keyboard.press('End');
        await expect(menu.getByRole('menuitem').last()).toBeFocused();
        if (platform === 'macOS' && deviceScaleFactor === 1)
          await baseline(menu, 'file-menu-light');
        await page.keyboard.press('Escape');
        await expect(grid).toBeFocused();

        await page.getByRole('button', { name: 'Analyze folder', exact: true }).click();
        await page.getByRole('button', { name: 'Analyze current folder' }).click();
        const panel = page.getByRole('region', { name: 'Disk analysis' });
        const chart = panel.locator('.usage-chart');
        const travel = panel.getByRole('button', { name: /Open Travel:/ });
        await travel.focus();
        await expect(travel).toBeFocused();
        await expect(panel.locator('.chart-caption')).toHaveText('Travel');
        await expect(chart.locator('text').first()).toHaveText('300 KB');
        await expect(panel.locator('.usage-directory-row[data-highlighted]')).toContainText(
          'Photographs',
        );
        if (platform === 'macOS' && deviceScaleFactor === 2)
          await baseline(chart, 'disk-chart-dark');

        await openSection(page, 'Cleanup Review');
        const area = page.getByRole('region', { name: 'Storage recommendations' });
        const scan = area.getByRole('button', { name: 'Scan for cleanup' });
        await readableButton(scan);
        await scan.press('Enter');
        const lock = area.locator('[data-protected] .cleanup-glyph');
        await expect(lock).toBeVisible();
        await expect(lock).toHaveAttribute('aria-hidden', 'true');
        await expect(area.getByLabel('Select original.txt')).toBeDisabled();
        if (platform === 'Windows' && deviceScaleFactor === 1)
          await baseline(area.locator('.cleanup-row[data-protected]'), 'protected-row-light');
        await area.getByLabel('Select work.tmp').press('Space');
        const plan = area.getByRole('button', { name: 'Preview cleanup plan' });
        await plan.press('Enter');
        const dialog = page.getByRole('dialog', { name: 'Review cleanup plan' });
        const cancel = dialog.getByRole('button', { name: 'Cancel' });
        const move = dialog.getByRole('button', { name: 'Move to Trash' });
        const ack = dialog.getByRole('checkbox', { name: /reviewed the caution/ });
        await expect(cancel).toBeFocused();
        await expect(move).toBeDisabled();
        await expect(dialog.locator('h2 svg')).toBeVisible();
        await expect(dialog).toBeInViewport({ ratio: 1 });
        expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(
          1,
        );
        await page.keyboard.press('Shift+' + tab);
        await expect(ack).toBeFocused();
        await expect(ack).toBeInViewport({ ratio: 1 });
        await page.keyboard.press('Space');
        await expect(move).toBeEnabled();
        await readableButton(move);
        await page.keyboard.press(tab);
        await expect(cancel).toBeFocused();
        await expect(cancel).toHaveCSS('outline-style', 'solid');
        await expect(move).toBeInViewport({ ratio: 1 });
        if (platform === 'macOS') await baseline(dialog, 'cleanup-plan-' + colorScheme);
        else if (!Number.isInteger(deviceScaleFactor))
          await baseline(dialog, 'windows-plan-' + colorScheme);
        const png = await page.screenshot({
          path: info.outputPath('review.png'),
          scale: 'device',
          animations: 'disabled',
        });
        // IHDR stores physical pixel dimensions, independent of CSS layout.
        expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([
          width * deviceScaleFactor,
          height * deviceScaleFactor,
        ]);
        await page.keyboard.press('Escape');
        await expect(plan).toBeFocused();
        await expect(page.locator('body')).not.toHaveAttribute('data-cleaned');
      });
    });
  }
}
