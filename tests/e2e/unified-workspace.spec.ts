import { test, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
// Transport fixtures are test-only. The production gateway never substitutes file data.
test.beforeEach(async ({ page }, testInfo) => {
  await page.addInitScript((thumbnailFixture) => {
    const host = window as unknown as {
      isTauri: boolean;
      __TAURI_INTERNALS__: unknown;
      __TAURI_EVENT_PLUGIN_INTERNALS__: unknown;
      thumbnailCalls: { request: string; index: number; prefetch: boolean }[];
      thumbnailCancellations: string[];
    };
    host.isTauri = true;
    host.thumbnailCalls = [];
    host.thumbnailCancellations = [];
    const path = { Unix: [47, 102, 105, 120, 116, 117, 114, 101] };
    const entries = Array.from({ length: thumbnailFixture ? 2048 : 300 }, (_, index) => ({
      id: `1:${index}`,
      name: thumbnailFixture
        ? `Photo-${index}.${index % 2 ? 'arw' : 'jpeg'}`
        : `Document ${String(index).padStart(3, '0')}.txt`,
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
      convertFileSrc: (token: string) => `/thumbnail-fixture/${token}`,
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
          return {
            labels: ['Test volume'],
            volumes: [
              {
                label: 'Test volume',
                mount: path,
                kind: 'Internal',
                filesystem: 'APFS',
                total: '1000000000',
                used: '400000000',
                available: '600000000',
                capacityError: false,
              },
            ],
            complete: true,
            unavailableCount: 0,
          };
        if (command === 'file_operation') {
          if (request.action === 'history') return { history: [] };
          if (
            request.action === 'delete' &&
            request.snapshot === '1' &&
            JSON.stringify(request.indices) === '[0]'
          )
            return {
              plan: 'test',
              operation: 'Delete',
              items: [{ from: '/fixture/Document 000.txt', to: null, conflict: false }],
            };
          if (
            request.action === 'execute' &&
            request.plan === 'test' &&
            request.confirmation === 'DELETE'
          )
            return { done: true };
          throw new Error('Unexpected operation');
        }
        if (command === 'preview_request') {
          const i = Number(request.index);
          const common = {
            kind: 'code',
            extension: 'html',
            pages: 1,
            searchable: true,
            zoom: true,
            playback: false,
          };
          if (i === 1)
            return { ...common, kind: 'pdf', pages: 2, extension: 'pdf', searchable: false };
          if (i === 2)
            return {
              ...common,
              kind: 'properties',
              error: 'No safe preview is available for this format.',
            };
          return {
            ...common,
            text: '<script>document.title="changed"</script> needle ' + i + ' needle',
          };
        }
        if (command === 'thumbnail_request' && thumbnailFixture) {
          host.thumbnailCalls.push({
            request: String(request.requestId),
            index: Number(request.index),
            prefetch: Boolean(request.prefetch),
          });
          await new Promise((resolve) => setTimeout(resolve, 70));
          return true;
        }
        if (command === 'cancel_thumbnail' && thumbnailFixture) {
          host.thumbnailCancellations.push(String(request.requestId));
          return null;
        }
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
        if (command === 'storage_history')
          return {
            scans: scanned
              ? [
                  {
                    id: 'history-1',
                    root: path,
                    label: '/fixture',
                    startedAt: 1700000000,
                    finishedAt: 1700000001,
                    bytes: '1000000',
                    files: '300',
                    excluded: '0',
                    partial: false,
                    state: 'Completed',
                  },
                ]
              : [],
          };
        if (command === 'storage_files') {
          const offset = Number(request.offset ?? 0);
          const matching =
            request.mode === 'large'
              ? entries
              : entries.slice(0, Number(request.days) > 365 ? 0 : 2);
          return {
            jobId: '2',
            offset,
            total: matching.length,
            partial: false,
            items: matching.slice(offset, offset + 128).map((entry) => ({
              entry,
              parentPath: path,
              accessed: null,
              usage: request.mode === 'large' ? 'Unknown' : 'InferredInactivity',
              category: 'Documents',
            })),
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
            state: scanned ? 'Succeeded' : 'Idle',
            catalogCount: scanned ? 300 : 0,
            catalogPartial: false,
            categories: scanned ? [{ name: 'Documents', bytes: '1000000', files: '300' }] : [],
            exclusionReasons: {},
            observedExcludedBytes: '0',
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
  }, testInfo.title.includes('thumbnail scroll'));
  await page.goto('/');
  await expect(page.getByRole('grid', { name: 'Files' })).toBeVisible();
});
test('native transport pages, selection, independent panes and safe review queue', async ({
  page,
}) => {
  await expect(page.getByText('300 items', { exact: true })).toBeVisible();
  expect(await page.locator('[data-file-index]').count()).toBeLessThan(200);
  const viewport = page.getByRole('grid', { name: 'Files' });
  await viewport.focus();
  await page.keyboard.press('End');
  await expect(page.locator('[data-file-index="299"]')).toContainText('Document 299.txt');
  await page.getByRole('button', { name: 'Add to review', exact: true }).click();
  await page.getByRole('button', { name: 'Dual pane', exact: true }).click();
  await expect(page.getByRole('grid', { name: 'Files' })).toHaveCount(2);
  const duplicateIds = await page.locator('[id]').evaluateAll((elements) => {
    const ids = elements.map((e) => e.id);
    return ids.filter((id, i) => ids.indexOf(id) !== i);
  });
  expect(duplicateIds).toEqual([]);
  await page.getByRole('button', { name: 'Review Queue', exact: true }).click();
  await expect(page.getByText('Document 299.txt', { exact: true })).toBeVisible();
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
    page.getByText('Inferred inactivity from available filesystem timestamps.', { exact: false }),
  ).toBeVisible();
});
for (const theme of ['light', 'dark'])
  test(`shared shell visual fixture ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByLabel('Appearance', { exact: true }).selectOption(theme);
    await page.screenshot({ path: `docs/design/phase073/browser-fixture-explorer-${theme}.png` });
    await page.getByRole('combobox', { name: 'View mode', exact: true }).selectOption('grid');
    await page.screenshot({ path: `docs/design/phase073/browser-fixture-grid-${theme}.png` });
    await page.getByRole('button', { name: 'Analyze folder', exact: true }).click();
    await page.getByRole('button', { name: 'Analyze current folder' }).click();
    await expect(page.getByRole('button', { name: /Open Photographs:/ })).toBeVisible();
    await page.screenshot({ path: `docs/design/phase073/browser-fixture-storage-${theme}.png` });
  });

test('storage file pages, inactivity thresholds, evidence, categories and saved history', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Analyze folder', exact: true }).click();
  await page.getByRole('button', { name: 'Analyze current folder' }).click();
  await expect(page.getByRole('region', { name: 'File category distribution' })).toBeVisible();
  await page.getByRole('button', { name: 'Large Files', exact: true }).click();
  await expect(
    page.getByRole('list', { name: 'Observed files' }).getByRole('listitem'),
  ).toHaveCount(128);
  await page.getByRole('button', { name: 'Next files' }).click();
  await expect(page.getByText('129–256 of 300')).toBeVisible();
  await page.getByRole('button', { name: 'Unused Files', exact: true }).click();
  await expect(
    page.getByRole('list', { name: 'Observed files' }).getByRole('listitem'),
  ).toHaveCount(2);
  await page
    .getByRole('button', { name: 'Document 000.txt Documents · Inferred inactivity' })
    .click();
  await expect(page.getByRole('region', { name: 'Usage evidence' })).toContainText(
    'Filesystem access time',
  );
  await page.getByRole('combobox', { name: 'Inactivity threshold' }).selectOption('730');
  await expect(page.getByText('No matching observations')).toBeVisible();
  await page.getByRole('button', { name: 'Forgotten Downloads', exact: true }).click();
  await expect(
    page.getByText('Only files under a directory named Downloads', { exact: false }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Storage History', exact: true }).click();
  await expect(
    page.getByRole('img', { name: 'Observed logical storage across 1 scans' }),
  ).toBeVisible();
});
test('volume capacity and filesystem are displayed without inventing scan coverage', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Volumes', exact: true }).click();
  await expect(page.getByText('Internal · APFS · Mounted at last refresh')).toBeVisible();
  await expect(
    page.getByRole('progressbar', { name: 'Test volume storage utilization' }),
  ).toHaveAttribute('value', '40');
  await expect(page.getByText('No saved whole-volume scan')).toBeVisible();
});

test('named layouts preserve panels, restore content and keep workspace dual panes independent', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Maximize content', exact: true }).click();
  await expect(page.getByRole('separator', { name: 'Resize sidebar' })).toHaveCount(0);
  await expect(page.locator('.native-inspector')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('separator', { name: 'Resize sidebar' })).toBeVisible();
  await page.getByRole('button', { name: 'Maximize content', exact: true }).click();
  const mac = await page.evaluate(() => /Mac|iPhone|iPad/.test(navigator.platform));
  await page.keyboard.press(mac ? 'Meta+b' : 'Control+b');
  await expect(page.getByRole('button', { name: 'Maximize content', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Toggle sidebar', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await page.getByRole('button', { name: 'Toggle sidebar', exact: true }).click();
  await page.locator('.layout-controls summary').click();
  await page.getByLabel('Layout preset', { exact: true }).selectOption('Dual-pane productivity');
  await expect(page.getByRole('grid', { name: 'Files' })).toHaveCount(2);
  await page.getByLabel('Layout name', { exact: true }).fill('My comparison');
  await page.getByRole('button', { name: 'Save current layout' }).click();
  await page.getByLabel('Layout name', { exact: true }).fill('My comparison');
  await page.getByRole('button', { name: 'Save current layout' }).click();
  await expect(page.getByText('That name is already saved.', { exact: false })).toBeVisible();
  await page.getByLabel('Layout preset', { exact: true }).selectOption('General browsing');
  await expect(page.getByRole('grid', { name: 'Files' })).toHaveCount(1);
  await page.getByRole('button', { name: 'My comparison', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.layout-controls')).not.toHaveAttribute('open', '');
  await page.getByRole('button', { name: 'Gallery', exact: true }).click();
  await page.getByRole('button', { name: 'Explorer', exact: true }).click();
  await expect(page.getByRole('grid', { name: 'Files' })).toHaveCount(2);
  await page.reload();
  await page.locator('.layout-controls summary').click();
  await page.getByRole('button', { name: 'My comparison', exact: true }).click();
  await expect(page.getByRole('grid', { name: 'Files' })).toHaveCount(2);
  await page.getByRole('button', { name: 'Remove layout My comparison' }).click();
  await expect(page.getByText('Removed My comparison.')).toBeVisible();
  await page.reload();
  await page.locator('.layout-controls summary').click();
  await expect(page.getByRole('button', { name: 'My comparison', exact: true })).toHaveCount(0);
});

test('layout storage failures are visible and malformed saved layouts are ignored', async ({
  page,
}) => {
  await page.evaluate(() =>
    localStorage.setItem(
      'explorer.named-layouts.v1',
      JSON.stringify({ Invalid: { sidebarWidth: -1 } }),
    ),
  );
  await page.reload();
  await page.locator('.layout-controls summary').click();
  await expect(page.getByRole('button', { name: 'Invalid', exact: true })).toHaveCount(0);
  await page.evaluate(() => {
    IDBObjectStore.prototype.add = function () {
      throw new DOMException('full', 'QuotaExceededError');
    };
  });
  await page.getByLabel('Layout name', { exact: true }).fill('Unsaved');
  await page.getByRole('button', { name: 'Save current layout' }).click();
  await expect(page.getByText('Layout could not be saved.', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Unsaved', exact: true })).toHaveCount(0);
});

for (const theme of ['light', 'dark'])
  test(`workspace layout controls fit 1024 viewport ${theme}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.getByLabel('Appearance', { exact: true }).selectOption(theme);
    await page.locator('.layout-controls summary').click();
    const menu = page.locator('.layout-menu');
    await expect(menu).toBeVisible();
    const bounds = await menu.boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(1024);
    await expect(page.getByRole('button', { name: 'Save current layout' })).toBeInViewport();
    if (testInfo.project.name === 'chromium')
      await page.screenshot({ path: `docs/design/phase073/browser-fixture-layouts-${theme}.png` });
  });
test('permanent deletion requires plan review and explicit confirmation in fixture transport', async ({
  page,
}) => {
  await page.locator('[data-file-index="0"]').first().click();
  await page.getByRole('button', { name: 'File operations' }).click();
  const dialog = page.getByRole('dialog', { name: 'File operations' });
  await dialog.getByRole('button', { name: 'Delete permanently' }).click();
  await expect(dialog.getByText('/fixture/Document 000.txt')).toBeVisible();
  const execute = dialog.getByRole('button', { name: 'Permanently delete' });
  await expect(execute).toBeDisabled();
  await dialog.getByRole('textbox').fill('DELETE');
  await execute.click();
  await expect(dialog.getByText(/Operation finished/)).toBeVisible();
});

test('thumbnail scroll keeps visible work ahead of prefetch and cancels offscreen work', async ({
  page,
  browserName,
}) => {
  await page.route('**/thumbnail-fixture/*', (route) =>
    route.fulfill({
      contentType: 'image/png',
      body: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aPucAAAAASUVORK5CYII=',
        'base64',
      ),
    }),
  );
  await page.getByRole('combobox', { name: 'View mode', exact: true }).selectOption('grid');
  const grid = page.getByRole('grid', { name: 'Files' });
  await expect(grid.locator('img[src*="thumbnail-fixture"]').first()).toBeVisible();
  const initial = await page.evaluate(() => {
    const host = window as unknown as { thumbnailCalls: { prefetch: boolean }[] };
    return host.thumbnailCalls.slice(0, 4);
  });
  expect(initial).toHaveLength(4);
  expect(initial.every((item) => !item.prefetch)).toBe(true);
  const frames = await grid.evaluate(async (element) => {
    const durations: number[] = [];
    let before = performance.now();
    for (let frame = 0; frame < 90; frame++) {
      await new Promise<void>((resolve) =>
        requestAnimationFrame((now) => {
          durations.push(now - before);
          before = now;
          element.scrollTop =
            (frame * 815) % Math.max(1, element.scrollHeight - element.clientHeight);
          resolve();
        }),
      );
    }
    return durations.sort((a, b) => a - b);
  });
  await expect
    .poll(() =>
      page.evaluate(() => {
        const host = window as unknown as { thumbnailCancellations: string[] };
        return host.thumbnailCancellations.length;
      }),
    )
    .toBeGreaterThan(0);
  expect(await grid.locator('[data-file-index]').count()).toBeLessThan(200);
  await expect(grid.locator('img[src*="thumbnail-fixture"]').first()).toBeVisible();
  const metrics = {
    browserName,
    frames: frames.length,
    p95Ms: frames[Math.ceil(frames.length * 0.95) - 1],
    over50Ms: frames.filter((frame) => frame > 50).length,
    workload: '2048 entries, 70 ms injected thumbnail response latency',
  };
  await writeFile(`artifacts/phase12-scroll-${browserName}.json`, JSON.stringify(metrics, null, 2));
});

test('universal preview uses selection, safe search, paging, full screen and focus restoration', async ({
  page,
}) => {
  await page.route('**/thumbnail-fixture/*', (route) =>
    route.fulfill({
      contentType: 'image/png',
      body: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
        'base64',
      ),
    }),
  );
  const grid = page.getByRole('grid', { name: 'Files' });
  await grid.focus();
  await page.keyboard.press('Home');
  const panel = page.getByRole('complementary', { name: 'Preview and properties' });
  await expect(panel.locator('pre')).toContainText('<script>');
  await expect(panel.locator('script')).toHaveCount(0);
  await page.keyboard.press('Space');
  const modal = page.getByRole('dialog', { name: 'Quick preview' });
  await expect(modal).toBeVisible();
  await expect(modal.locator('.syntax-keyword').first()).toBeVisible();
  await modal.getByLabel('Zoom in').click();
  await expect(modal.getByLabel('Reset zoom')).toHaveText('125%');
  const find = modal.getByRole('searchbox');
  await find.fill('needle');
  await find.press('Enter');
  await expect(modal.getByText('2 / 2')).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('preview.png') });
  await find.press('Space');
  await expect(modal).toBeVisible();
  await modal.getByRole('button', { name: 'Full screen', exact: true }).click();
  await expect(modal).toHaveClass(/preview-full/);
  await page.keyboard.press('Escape');
  await expect(modal).not.toHaveClass(/preview-full/);
  await modal.getByLabel('Next file').click();
  await expect(modal.getByText('Page 1 / 2')).toBeVisible();
  await modal.getByLabel('Next page').click();
  await expect(modal.getByText('Page 2 / 2')).toBeVisible();
  await modal.getByLabel('Next file').click();
  await expect(modal.getByText(/No safe preview/)).toBeVisible();
  await modal.locator('summary').click();
  await expect(modal.getByText('Logical size')).toBeVisible();
  await modal.getByLabel('Previous file').click();
  await expect(modal.getByText('Page 1 / 2')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(grid).toBeFocused();
  await page.keyboard.press('Space');
  await expect(modal).toBeVisible();
  await page.keyboard.press('Space');
  await expect(modal).toHaveCount(0);
  await grid.press('End');
  await expect(panel.locator('pre')).toContainText('needle 299');
  await grid.press('Space');
  await page.keyboard.press('ArrowLeft');
  await expect(modal.locator('pre')).toContainText('needle 298');
  await page.keyboard.press('ArrowRight');
  await expect(modal.locator('pre')).toContainText('needle 299');
  await expect(modal.getByLabel('Next file')).toBeDisabled();
});
