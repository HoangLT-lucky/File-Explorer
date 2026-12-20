import { test, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    const host = window as unknown as {
      isTauri: boolean;
      __TAURI_INTERNALS__: unknown;
      __TAURI_EVENT_PLUGIN_INTERNALS__: unknown;
    };
    host.isTauri = true;
    host.__TAURI_INTERNALS__ = {
      transformCallback: () => 1,
      unregisterCallback: () => {},
      invoke: async (command: string, args: { request?: Record<string, unknown> } = {}) => {
        const r = args.request ?? {};
        if (command === 'shell_restore')
          return (
            JSON.parse(sessionStorage.getItem('checkpoint') ?? 'null') ?? {
              version: 1,
              tabs: ['Home'],
              activeTab: 0,
              sidebarWidth: 200,
              previewWidth: 260,
              sidebarOpen: true,
              previewOpen: true,
              width: 1280,
              height: 800,
              x: null,
              y: null,
              maximized: false,
            }
          );
        if (command === 'shell_save') {
          sessionStorage.setItem('checkpoint', JSON.stringify(r.state));
          return;
        }
        if (command === 'foundation_status')
          return {
            version: 1,
            requestId: r.requestId,
            appVersion: 'test',
            profile: 'test',
            queueCapacity: 128,
            workerCount: 4,
          };
        if (command === 'shell_volumes')
          return { labels: [], volumes: [], complete: true, unavailableCount: 0 };
        if (command === 'task_manager_status')
          return { version: 1, latestSequence: '0', resyncRequired: false, jobs: [], events: [] };
        if (command === 'file_search') {
          if (r.snapshot !== '1' || r.query !== 'name:holiday') throw Error('Unexpected search');
          return {
            hits: [
              {
                relative: 'Trips/Holiday.raf',
                parent: { Unix: [47, 84] },
                kind: 'image',
                rating: 4,
                bytes: '4000',
              },
            ],
            source: 'Direct',
            visited: 1,
            changed: 0,
            skipped: 0,
            more: false,
            watching: false,
          };
        }
        if (command === 'browse_directory') {
          const label = String(r.location);
          const path = r.path ?? { Unix: Array.from(label).map((c) => c.charCodeAt(0)) };
          const offset = Number(r.offset ?? 0);
          return {
            snapshot: '1',
            location: label,
            path,
            parent: null,
            offset,
            total: 1000,
            partial: false,
            errors: '0',
            entries: Array.from({ length: Math.min(256, 1000 - offset) }, (_, i) => ({
              id: String(offset + i),
              name: `File ${offset + i}`,
              path: { Unix: [47, 97] },
              kind: 'File',
              bytes: '1',
              modified: null,
              created: null,
              readOnly: false,
              error: null,
            })),
          };
        }
        if (command === 'plugin:event|listen') return 1;
        return null;
      },
    };
    host.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: () => {} };
  });
});
test('independent tabs, restart, pane navigation, sync and saved layouts', async ({ page }) => {
  await page.goto('/');
  const browser = () => page.getByRole('region', { name: 'Directory browser' });
  await expect(page.getByRole('grid')).toBeVisible();
  await browser().getByRole('textbox', { name: 'Address', exact: true }).fill('/first');
  await browser().getByRole('button', { name: 'Go', exact: true }).click();
  await expect(page.getByRole('tab', { name: '/first' })).toBeVisible();
  await browser().getByRole('combobox', { name: 'View mode' }).selectOption('compact');
  await page.getByRole('grid').evaluate((el) => {
    el.scrollTop = 600;
  });
  await page.getByRole('button', { name: 'New tab', exact: true }).click();
  await expect(page.getByRole('tab')).toHaveCount(2);
  await browser().getByRole('textbox', { name: 'Address', exact: true }).fill('/second');
  await browser().getByRole('button', { name: 'Go', exact: true }).click();
  await expect(page.getByRole('tab', { name: '/second' })).toBeVisible();
  await page.getByRole('tab', { name: '/first' }).click();
  await expect(browser().getByRole('combobox', { name: 'View mode' })).toHaveValue('compact');
  await expect.poll(() => page.getByRole('grid').evaluate((el) => el.scrollTop)).toBe(600);
  await page.getByRole('button', { name: 'Dual pane', exact: true }).click();
  await expect(browser()).toHaveCount(2);
  await browser()
    .nth(1)
    .getByRole('textbox', { name: 'Address', exact: true })
    .fill('/independent');
  await browser().nth(1).getByRole('button', { name: 'Go', exact: true }).click();
  await expect(browser().nth(0).getByRole('textbox', { name: 'Address', exact: true })).toHaveValue(
    '/first',
  );
  await page.getByRole('combobox', { name: 'Split orientation' }).selectOption('horizontal');
  await page.getByRole('button', { name: 'Synchronize browsing' }).click();
  await browser().nth(0).getByRole('textbox', { name: 'Address', exact: true }).fill('/together');
  await browser().nth(0).getByRole('button', { name: 'Go', exact: true }).click();
  await expect(browser().nth(1).getByRole('textbox', { name: 'Address', exact: true })).toHaveValue(
    '/together',
  );
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(sessionStorage.getItem('checkpoint') ?? '{}').sessionData ?? '',
      ),
    )
    .toContain('/together');
  await page.reload();
  await expect(browser()).toHaveCount(2);
  await expect(page.getByRole('combobox', { name: 'Split orientation' })).toHaveValue('horizontal');
  await expect(browser().nth(1).getByRole('textbox', { name: 'Address', exact: true })).toHaveValue(
    '/together',
  );
  await page.getByText('Layouts', { exact: true }).click();
  await page.getByRole('textbox', { name: 'Layout name' }).fill('Research');
  await page.getByRole('button', { name: 'Save current layout' }).click();
  await page.getByText('Layouts', { exact: true }).click();
  await page.getByRole('button', { name: 'New tab', exact: true }).click();
  await page.getByText('Layouts', { exact: true }).click();
  await page.getByRole('button', { name: 'Research', exact: true }).click();
  await expect(page.getByRole('tab')).toHaveCount(2);
  await expect(browser()).toHaveCount(2);
});
test('256 tabs keep only the active directory mounted', async ({ page, browserName }) => {
  await page.goto('/');
  await expect(page.getByRole('grid')).toBeVisible();
  const start = Date.now();
  const cdp = browserName === 'chromium' ? await page.context().newCDPSession(page) : null;
  const before = cdp ? (await cdp.send('Runtime.getHeapUsage')).usedSize : null;
  await page.getByRole('button', { name: 'New tab', exact: true }).evaluate((el) => {
    for (let i = 0; i < 255; i++) (el as HTMLButtonElement).click();
  });
  await expect(page.getByRole('tab')).toHaveCount(256);
  await expect(page.getByRole('tab', { selected: true })).toBeInViewport();
  await expect(page.getByRole('region', { name: 'Directory browser' })).toHaveCount(1);
  await expect(page.getByRole('grid')).toBeVisible();
  expect(await page.locator('[data-file-index]').count()).toBeLessThan(150);
  const after = cdp ? (await cdp.send('Runtime.getHeapUsage')).usedSize : null;
  if (before && after) expect(after - before).toBeLessThan(64 * 1024 * 1024);
  const metrics = {
    browserName,
    tabs: 256,
    mountedBrowsers: 1,
    elapsedMs: Date.now() - start,
    beforeHeapBytes: before,
    afterHeapBytes: after,
    fixture: 'Browser IPC fixture; no native filesystem measurement',
  };
  await writeFile(`artifacts/phase09-${browserName}.json`, JSON.stringify(metrics, null, 2));
  await cdp?.detach();
});

test('moves complete tab state between two live windows only after persistence', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await expect(page.getByRole('grid')).toBeVisible();
  await page.getByRole('textbox', { name: 'Address', exact: true }).fill('/transfer');
  await page.getByRole('button', { name: 'Go', exact: true }).click();
  await expect(page.getByRole('tab', { name: '/transfer' })).toBeVisible();
  await page.getByRole('combobox', { name: 'View mode' }).selectOption('compact');
  const other = await context.newPage();
  await other.goto('/');
  await expect(other.getByRole('grid')).toBeVisible();
  await page.getByRole('tab', { name: '/transfer' }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: /Move to window 1:/ }).click();
  await expect(other.getByRole('tab', { name: '/transfer' })).toBeVisible();
  await expect(other.getByRole('combobox', { name: 'View mode' })).toHaveValue('compact');
  await expect(page.getByRole('tab', { name: '/transfer' })).toHaveCount(0);
  await other.reload();
  await expect(other.getByRole('tab', { name: '/transfer' })).toBeVisible();
  await expect(other.getByRole('combobox', { name: 'View mode' })).toHaveValue('compact');
  await other.close();
});

test('selection, sorting and filtering survive switching tabs and reopening', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('grid')).toBeVisible();
  const filter = page.getByRole('searchbox', { name: 'Global search' });
  await filter.fill('File');
  await page.getByRole('combobox', { name: 'Sort by' }).selectOption('size');
  await page.waitForTimeout(250);
  const row = page.locator('[data-file-index="2"]');
  await row.click();
  await expect(row).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'New tab', exact: true }).click();
  await expect(filter).toHaveValue('');
  await expect(row).toHaveAttribute('aria-selected', 'false');
  await page.getByRole('tab').first().click();
  await expect(filter).toHaveValue('File');
  await expect(row).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('combobox', { name: 'Sort by' })).toHaveValue('size');
  await page.getByRole('tab').first().click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Close tab', exact: false }).first().click();
  await expect(page.getByRole('tab')).toHaveCount(1);
  await page.getByRole('tab').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Reopen closed tab' }).click();
  await expect(row).toHaveAttribute('aria-selected', 'true');
  await expect(filter).toHaveValue('File');
});

test('concurrent windows share new layouts and retain migrated snapshots', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await page.evaluate(() =>
    localStorage.setItem(
      'explorer.named-layouts.v1',
      JSON.stringify({
        Legacy: { sidebarOpen: false, previewOpen: false, sidebarWidth: 200, previewWidth: 260 },
      }),
    ),
  );
  const other = await context.newPage();
  await other.goto('/');
  const windows = [page, other];
  await Promise.all(
    windows.map(async (win, i) => {
      await expect(win.getByRole('grid')).toBeVisible();
      await win.locator('.layout-controls > button').click();
      await expect(win.getByRole('button', { name: 'Legacy', exact: true })).toBeVisible();
      await win.getByLabel('Layout name', { exact: true }).fill('Snapshot ' + i);
    }),
  );
  await Promise.all(
    windows.map((win) => win.getByRole('button', { name: 'Save current layout' }).click()),
  );
  for (const win of windows) {
    for (const name of ['Snapshot 0', 'Snapshot 1']) {
      await expect(win.getByRole('button', { name, exact: true })).toBeVisible();
    }
  }
  await other.getByRole('button', { name: 'Remove layout Snapshot 0' }).click();
  await expect(page.getByRole('button', { name: 'Snapshot 0', exact: true })).toHaveCount(0);
  await page.reload();
  await page.locator('.layout-controls > button').click();
  await expect(page.getByRole('button', { name: 'Snapshot 1', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Legacy', exact: true })).toBeVisible();
  await other.close();
});

test('navigation keeps resolved native paths in both directions after restart', async ({
  page,
}) => {
  await page.goto('/');
  const address = page.getByRole('textbox', { name: 'Address', exact: true });
  for (const path of ['/one', '/two']) {
    await expect(page.getByRole('grid')).toBeVisible();
    await address.fill(path);
    await address.press('Enter');
    await expect(page.getByRole('tab', { name: path })).toBeVisible();
  }
  await expect
    .poll(() =>
      page.evaluate(() => {
        const data = JSON.parse(sessionStorage.getItem('checkpoint') ?? '{}').sessionData;
        return (
          data &&
          JSON.parse(data)
            .tabs[0].panes[0].history.slice(-2)
            .map((item: { path: unknown }) => item.path)
        );
      }),
    )
    .toEqual([{ Unix: [47, 111, 110, 101] }, { Unix: [47, 116, 119, 111] }]);
  await page.reload();
  const toolbar = page.getByRole('navigation', { name: 'Navigation toolbar' });
  await expect(page.getByRole('grid')).toBeVisible();
  await toolbar.getByRole('button', { name: 'Back' }).click();
  await expect(address).toHaveValue('/one');
  await toolbar.getByRole('button', { name: 'Forward' }).click();
  await expect(address).toHaveValue('/two');
});

test('search workspace supports keyboard submission, highlighted results and saved queries', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('grid')).toBeVisible();
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  const input = page.getByRole('searchbox', { name: 'Global search' });
  await input.fill('name:holiday');
  await expect(page.getByRole('button', { name: 'Find files' })).toBeEnabled();
  await input.press('Enter');
  await expect(page.locator('mark')).toHaveText('Holiday');
  await page.getByRole('button', { name: 'Save search', exact: true }).click();
  await input.fill('new');
  await page.getByLabel('Saved searches and history').selectOption('name:holiday');
  await expect(input).toHaveValue('name:holiday');
  await page.getByRole('button', { name: 'Open folder', exact: true }).click();
  await expect(page.getByRole('grid')).toBeVisible();
});

test('address editing, selection and search follow the active pane', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Dual pane' }).click();
  const panes = page.getByRole('region', { name: 'Directory browser' });
  const left = panes.first(),
    right = panes.nth(1);
  await right.getByRole('textbox', { name: 'Address' }).fill('/right');
  await right.getByRole('button', { name: 'Go', exact: true }).click();
  await left.locator('[data-file-index="0"]').click();
  await right.locator('[data-file-index="2"]').click();
  await expect(page.locator('.preview h3')).toHaveText('File 2');
  const mod = await page.evaluate(() =>
    navigator.platform.startsWith('Mac') ? 'Meta' : 'Control',
  );
  await page.keyboard.press(mod + '+l');
  const address = right.getByRole('textbox', { name: 'Address' });
  await expect(address).toBeFocused();
  await address.fill('/uncommitted');
  await address.press('Escape');
  await expect(address).toHaveValue('/right');
  await page.keyboard.press(mod + '+f');
  const search = right.getByRole('searchbox');
  await expect(search).toBeFocused();
  await search.fill('holiday');
  await expect(left.getByRole('searchbox')).toHaveValue('');
  await search.press('Enter');
  await expect(page.getByRole('searchbox')).toHaveValue('holiday');
  await expect(page.getByRole('region', { name: 'File search' })).toContainText('/right');
});

test('search uses one input and readable basic filters in narrow light and dark layouts', async ({
  page,
}) => {
  await page.setViewportSize({ width: 850, height: 550 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  const search = page.getByRole('region', { name: 'File search' });
  for (const theme of ['light', 'dark']) {
    await page.getByLabel('Appearance', { exact: true }).selectOption(theme);
    await expect(page.getByRole('searchbox')).toHaveCount(1);
    await expect(search.getByRole('searchbox')).toBeVisible();
    await expect(search.getByLabel('File type')).toBeVisible();
    await expect(search.getByLabel('File size')).toBeVisible();
    await expect(search.getByLabel('Modified')).toBeVisible();
    await expect(search.getByLabel('Search source')).toBeHidden();
    expect(await search.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  }
});

test('search can select multiple favorite locations and narrow to immediate files', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByRole('button', { name: 'Choose locations' }).click();
  await page.getByRole('button', { name: 'Clear selection' }).click();
  const favorites = page.getByRole('group', { name: 'Favorites', exact: true });
  await favorites.getByRole('checkbox', { name: 'Desktop', exact: true }).check();
  await favorites.getByRole('checkbox', { name: 'Documents', exact: true }).check();
  await page.getByRole('checkbox', { name: 'Include subfolders' }).uncheck();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Global search' }).fill('name:holiday');
  await page.getByRole('button', { name: 'Find files' }).click();
  const groups = page.getByLabel('Results by location');
  await expect(groups.locator('option')).toHaveCount(2);
  await groups.selectOption('1');
  await expect(page.locator('mark')).toHaveText('Holiday');
});
