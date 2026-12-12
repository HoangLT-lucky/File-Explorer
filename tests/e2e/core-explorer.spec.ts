import { writeFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
test('100,000 entries: bounded scrolling, sorting, filtering, selection and memory', async ({
  page,
  browserName,
}, testInfo) => {
  await page.goto('/?core-explorer-check');
  const grid = page.getByRole('grid', { name: 'Files' });
  await expect(grid).toHaveAttribute('aria-rowcount', '100001');
  const start = Date.now();
  const cdp = browserName === 'chromium' ? await page.context().newCDPSession(page) : null;
  const heap = async () => (cdp ? (await cdp.send('Runtime.getHeapUsage')).usedSize : null);
  const before = await heap();
  let maxRenderedRows = 0;
  let maxCachedEntries = 0;
  for (const position of [...Array.from({ length: 24 }, (_, i) => (i * 127_891) % 2_970_000), 0]) {
    await grid.evaluate((el, top) => {
      el.scrollTop = top;
    }, position);
    await expect
      .poll(() => page.locator('[data-file-index]').filter({ hasText: 'Loading…' }).count())
      .toBe(0);
    const rendered = await page.locator('[data-file-index]').count();
    maxRenderedRows = Math.max(maxRenderedRows, rendered);
    maxCachedEntries = Math.max(
      maxCachedEntries,
      Number(
        await page
          .getByRole('region', { name: 'Directory browser' })
          .getAttribute('data-cache-entries'),
      ),
    );
    expect(rendered).toBeLessThan(150);
    expect(
      Number(
        await page
          .getByRole('region', { name: 'Directory browser' })
          .getAttribute('data-cache-entries'),
      ),
    ).toBeLessThanOrEqual(3072);
  }
  await grid.focus();
  await page.keyboard.press('End');
  await expect(page.locator('[data-file-index="99999"]')).toContainText('file-099999.txt');
  await page.keyboard.press('Shift+Home');
  await expect(page.locator('[data-file-index="0"]')).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Select all', exact: true }).click();
  await page.getByRole('button', { name: 'Invert selection', exact: true }).click();
  await expect(page.locator('[data-file-index="0"]')).toHaveAttribute('aria-selected', 'false');
  await page.getByRole('button', { name: 'Ascending', exact: true }).click();
  await expect(page.locator('[data-file-index="0"]')).toContainText('file-099999.txt');
  await page.getByRole('textbox', { name: 'Fixture filter' }).fill('09999');
  await expect(grid).toHaveAttribute('aria-rowcount', '12');
  await page.screenshot({ path: `artifacts/phase08-${browserName}.png` });
  const after = await heap();
  await cdp?.detach();
  if (before && after) expect(after - before).toBeLessThan(64 * 1024 * 1024);
  const metrics = JSON.stringify(
    {
      browserName,
      directoryEntries: 100000,
      elapsedMs: Date.now() - start,
      beforeHeapBytes: before,
      afterHeapBytes: after,
      heapDeltaBytes: before && after ? after - before : null,
      maxCachedEntries,
      maxRenderedRows,
      cacheEntryLimit: 3072,
      renderedRowLimit: 150,
      fixture:
        'injected transport; native engine measured separately; CDP Runtime.getHeapUsage; GC not forced',
    },
    null,
    2,
  );
  await writeFile(`artifacts/phase08-renderer-${browserName}.json`, metrics);
  await testInfo.attach('phase08-renderer-metrics.json', {
    body: metrics,
    contentType: 'application/json',
  });
});
test('navigation rejects stale completion and restores favorites and view preferences', async ({
  page,
}) => {
  await page.goto('/?core-explorer-check');
  await expect(page.getByRole('grid')).toBeVisible();
  const address = page.getByRole('textbox', { name: 'Address', exact: true });
  await address.fill('/slow');
  await address.press('Enter');
  await expect(page.getByRole('button', { name: 'Cancel navigation' })).toBeVisible();
  await address.fill('/fast');
  await address.press('Enter');
  await expect(address).toHaveValue('/fast');
  await page.waitForTimeout(600);
  await expect(address).toHaveValue('/fast');
  await page.getByRole('combobox', { name: 'View mode' }).selectOption('compact');
  await page.getByRole('button', { name: 'Add favorite', exact: true }).click();
  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await expect(address).toHaveValue('/fixture');
  await page.getByRole('combobox', { name: 'Favorites', exact: true }).selectOption('0');
  await expect(address).toHaveValue('/fast');
  await expect(page.getByRole('combobox', { name: 'View mode' })).toHaveValue('compact');
  for (const view of ['list', 'details', 'grid', 'columns', 'gallery']) {
    await page.getByRole('combobox', { name: 'View mode' }).selectOption(view);
    await expect(page.getByRole('grid').last()).toBeVisible();
  }
});
test('column drill-down, history, cancellation and configurable metadata columns', async ({
  page,
}) => {
  await page.goto('/?core-explorer-check');
  const address = page.getByRole('textbox', { name: 'Address', exact: true });
  await expect(page.getByRole('grid')).toBeVisible();
  await page.getByRole('combobox', { name: 'View mode' }).selectOption('columns');
  await page.locator('[data-file-index="0"]').dblclick();
  await expect(address).toHaveValue('/fixture/file-000000.txt');
  await expect(page.getByRole('grid')).toHaveCount(2);
  const parent = page.getByLabel('Parent column').getByRole('grid');
  await parent.focus();
  await page.keyboard.press('End');
  await expect(parent.locator('[data-file-index="99999"]')).toContainText('file-099999.txt');
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(address).toHaveValue('/fixture');
  await page.getByRole('button', { name: 'Forward', exact: true }).click();
  await expect(address).toHaveValue('/fixture/file-000000.txt');
  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await expect(address).toHaveValue('/fixture');
  await page.getByRole('combobox', { name: 'View mode' }).selectOption('details');
  await page.getByText('Columns and visibility', { exact: true }).click();
  for (const name of ['Date created', 'Extension', 'Permissions', 'Tags', 'Rating'])
    await page.getByRole('checkbox', { name, exact: true }).check();
  await page.getByRole('checkbox', { name: 'Show file extensions', exact: true }).uncheck();
  await expect(page.locator('[data-file-index="1"] .cell-name')).toHaveText('file-000001');
  for (const name of [
    'Name',
    'Type',
    'Size',
    'Date created',
    'Date modified',
    'Extension',
    'Permissions',
    'Tags',
    'Rating',
  ])
    await expect(page.getByRole('columnheader', { name, exact: true })).toBeAttached();
  await page.getByText('Columns and visibility', { exact: true }).click();
  await address.fill('/slow');
  await address.press('Enter');
  await page.getByRole('button', { name: 'Cancel navigation' }).click();
  await expect(page.getByRole('alert')).toContainText('cancelled');
  await page.waitForTimeout(600);
  await expect(page.getByRole('alert')).toContainText('cancelled');
  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await expect(page.getByRole('grid')).toBeVisible();
});

test('a live directory batch reruns the active filename filter', async ({ page }) => {
  await page.goto('/?core-explorer-check');
  await expect(page.getByRole('grid', { name: 'Files' })).toHaveAttribute(
    'aria-rowcount',
    '100001',
  );
  await page.getByRole('textbox', { name: 'Fixture filter' }).fill('100000');
  await expect(page.getByText('No matching files')).toBeVisible();
  await page.getByRole('button', { name: 'Simulate external creation' }).click();
  await expect(page.locator('[data-file-index="0"]')).toContainText('file-100000.txt');
  await expect(page.getByRole('grid', { name: 'Files' })).toHaveAttribute('aria-rowcount', '2');
});
