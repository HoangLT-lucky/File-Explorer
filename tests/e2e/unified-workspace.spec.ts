import { test, expect } from '@playwright/test';
// Transport fixtures are test-only. The production gateway never substitutes file data.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const host = window as unknown as {
      isTauri: boolean;
      __TAURI_INTERNALS__: unknown;
      __TAURI_EVENT_PLUGIN_INTERNALS__: unknown;
    };
    host.isTauri = true;
    const path = { Unix: [47, 102, 105, 120, 116, 117, 114, 101] };
    const entries = Array.from({ length: 300 }, (_, index) => ({
      id: `1:${index}`,
      name: `Document ${String(index).padStart(3, '0')}.txt`,
      path: { Unix: [...path.Unix, 47, ...Array.from(String(index)).map((c) => c.charCodeAt(0))] },
      kind: 'File',
      bytes: String(1024 * (index + 1)),
      modified: 1700000000,
      created: null,
      readOnly: false,
      error: null,
    }));
    let scanned = false;
    host.__TAURI_INTERNALS__ = {
      transformCallback: () => 1,
      unregisterCallback: () => {},
      invoke: async (command: string, args: { request?: Record<string, unknown> } = {}) => {
        const request = args.request ?? {};
        if (command === 'shell_restore')
          return {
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
          };
        if (command === 'foundation_status')
          return {
            version: 1,
            requestId: request.requestId,
            appVersion: '0.1.0',
            profile: 'test',
            queueCapacity: 128,
            workerCount: 4,
          };
        if (command === 'task_manager_status')
          return { version: 1, latestSequence: '0', resyncRequired: false, jobs: [], events: [] };
        if (command === 'shell_volumes')
          return { labels: ['Test volume'], complete: true, unavailableCount: 0 };
        if (command === 'browse_directory') {
          const filtered = entries.filter((e) =>
            e.name.toLowerCase().includes(String(request.query ?? '').toLowerCase()),
          );
          const offset = Number(request.offset ?? 0);
          return {
            snapshot: '1',
            location: '/fixture',
            path,
            parent: { Unix: [47] },
            entries: filtered.slice(offset, offset + 256),
            offset,
            total: filtered.length,
            partial: false,
            errors: '0',
          };
        }
        if (command === 'storage_usage') {
          if (request.root) scanned = true;
          return {
            jobId: scanned ? '2' : null,
            nodes: scanned
              ? [
                  { name: '/fixture', path, parent: null, bytes: '1000000' },
                  { name: 'Photographs', path: { Unix: [47, 112] }, parent: 0, bytes: '600000' },
                  { name: 'Documents', path: { Unix: [47, 100] }, parent: 0, bytes: '400000' },
                  {
                    name: 'Travel',
                    path: { Unix: [47, 112, 47, 116] },
                    parent: 1,
                    bytes: '300000',
                  },
                ]
              : [],
            files: '300',
            errors: '0',
            excluded: '0',
            partial: false,
            finished: scanned,
          };
        }
        return 0;
      },
    };
    host.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: () => {} };
  });
  await page.goto('/');
  await expect(page.getByRole('grid', { name: 'Files' })).toBeVisible();
});
test('native transport pages, selection, independent panes and safe review queue', async ({
  page,
}) => {
  await expect(page.getByText('1–256 of 300')).toBeVisible();
  expect(await page.locator('[data-file-index]').count()).toBeLessThan(200);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByText('257–300 of 300')).toBeVisible();
  await page.getByRole('button', { name: 'Add to review', exact: true }).click();
  await page.getByRole('button', { name: 'Dual pane', exact: true }).click();
  await expect(page.getByRole('grid', { name: 'Files' })).toHaveCount(2);
  const duplicateIds = await page.locator('[id]').evaluateAll((elements) => {
    const ids = elements.map((e) => e.id);
    return ids.filter((id, i) => ids.indexOf(id) !== i);
  });
  expect(duplicateIds).toEqual([]);
  await page.getByRole('button', { name: 'Review Queue', exact: true }).click();
  await expect(page.getByText('Document 256.txt', { exact: true })).toBeVisible();
  await expect(page.getByText('References only.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Remove from queue' }).click();
  await expect(page.getByText('Your review queue is empty')).toBeVisible();
});
test('storage modes share scan and support keyboard drill-down', async ({ page }) => {
  await page.getByRole('button', { name: 'Analyze folder', exact: true }).click();
  await page.getByRole('button', { name: 'Analyze current folder' }).click();
  await expect(page.getByRole('button', { name: /Open Photographs:/ })).toBeVisible();
  await page.getByRole('button', { name: /Open Photographs:/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: /Open Travel:/ })).toBeVisible();
  await page.getByRole('button', { name: 'Parent', exact: true }).click();
  await page.getByRole('button', { name: 'Treemap', exact: true }).click();
  await expect(page.locator('.usage-treemap')).toBeVisible();
  await page.getByRole('button', { name: 'Unused Files', exact: true }).click();
  await expect(
    page.getByText('Reliable usage history is not collected yet.', { exact: false }),
  ).toBeVisible();
});
for (const theme of ['light', 'dark'])
  test(`shared shell visual fixture ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByLabel('Appearance', { exact: true }).selectOption(theme);
    await page.screenshot({ path: `docs/design/phase073/browser-fixture-explorer-${theme}.png` });
    await page.getByRole('button', { name: 'grid view', exact: true }).click();
    await page.screenshot({ path: `docs/design/phase073/browser-fixture-grid-${theme}.png` });
    await page.getByRole('button', { name: 'Analyze folder', exact: true }).click();
    await page.getByRole('button', { name: 'Analyze current folder' }).click();
    await expect(page.getByRole('button', { name: /Open Photographs:/ })).toBeVisible();
    await page.screenshot({ path: `docs/design/phase073/browser-fixture-storage-${theme}.png` });
  });
