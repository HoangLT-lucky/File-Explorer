import { test, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
// Transport fixtures are test-only. The production gateway never substitutes file data.
test.beforeEach(async ({ page }, testInfo) => {
  const photography = testInfo.title.includes('photography workspace');
  const withImages = photography || /thumbnail scroll|image workspace/.test(testInfo.title);
  const fixture = {
    thumbnailFixture: withImages,
    photography,
    archive: testInfo.title.includes('archive browser'),
    cloud: testInfo.title.includes('cloud consent'),
    share: testInfo.title.includes('writable share'),
    windows: testInfo.title.includes('Windows actions'),
  };
  await page.addInitScript((input) => {
    const { thumbnailFixture, photography } = input;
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
      name:
        input.archive && index === 0
          ? 'Sample.zip'
          : photography && index === 0
            ? 'Photo-1.jpg'
            : thumbnailFixture
              ? `Photo-${index}.${index % 2 ? 'arw' : 'jpeg'}`
              : `Document ${String(index).padStart(3, '0')}.txt`,
      path: {
        Unix: [...path.Unix, 47, ...Array.from(String(index)).map((c) => c.charCodeAt(0))],
      },
      kind: 'File',
      bytes: String(1024 * (index + 1)),
      modified: 1700000000,
      created: null,
      readOnly: false,
      error: null,
    }));
    let hydrated = false;
    let disconnected = input.cloud;
    const calls: string[] = [];
    Object.assign(window, { storageCalls: calls });
    let scanned = false;
    let scans = 0;
    host.__TAURI_INTERNALS__ = {
      convertFileSrc: (token: string) => `/thumbnail-fixture/${token}`,
      transformCallback: () => 1,
      unregisterCallback: () => {},
      invoke: async (command: string, args: { request?: Record<string, unknown> } = {}) => {
        const request = args.request ?? {};
        if (
          input.cloud &&
          request.index === 0 &&
          ['thumbnail_request', 'preview_request', 'download_item'].includes(command)
        )
          calls.push(command);
        if (command === 'download_item' && input.cloud) {
          if (request.confirmed !== true || request.entryId !== '1:0' || request.snapshot !== '1')
            throw Error('invalid consent');
          hydrated = true;
          return null;
        }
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
            managed: input.cloud ? [{ label: 'OneDrive', path: { Unix: [47, 65] } }] : [],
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
        if (command === 'archive_management' && request.snapshot === '1') {
          const action = request.action as Record<string, unknown>;
          const result = {
            scan: 'archive',
            count: 1,
            total: '12',
            parent: '',
            offset: 0,
            entries: [],
          };
          if (action.type === 'open' && action.index === 0)
            return { ...result, entries: [{ path: 'folder', directory: true, bytes: '0' }] };
          if (action.scan !== 'archive') throw new Error('Unknown session');
          if (action.type === 'list' && action.parent === 'folder')
            return {
              ...result,
              parent: 'folder',
              entries: [{ path: 'folder/note.txt', directory: false, bytes: '12' }],
            };
          if (action.type === 'preview' && action.path === 'folder/note.txt')
            return { ...result, excerpt: '<script>inert</script>' };
          if (
            action.type === 'extract' &&
            action.name === 'Sample' &&
            action.all === false &&
            JSON.stringify(action.paths) === '["folder/note.txt"]'
          )
            return { ...result, output: 'Sample' };
          throw new Error('Unexpected archive request');
        }
        if (command === 'native_item') {
          if (
            request.snapshot !== '1' ||
            request.index !== 0 ||
            request.entryId !== '1:0' ||
            'path' in request
          )
            throw Error('Invalid native selection');
          if (request.action === 'describe')
            return {
              viewer: input.windows ? 'Explorer' : 'Finder',
              owner: input.windows ? 'S-1-5' : 'UID 501',
              permissions: input.windows ? 'DACL present' : 'POSIX mode 0644',
              association: 'Text editor',
              readOnly: false,
              canOpen: true,
              preview: !input.windows,
            };
          if (request.action === 'icon') throw Error('No icon');
          calls.push(String(request.action));
          return null;
        }
        if (command === 'file_operation') {
          if (request.action === 'trash' && JSON.stringify(request.indices) === '[0]') {
            calls.push('trash');
            return {
              plan: 'trash-plan',
              operation: 'Trash',
              items: [{ from: 'Document 000.txt', to: null, conflict: false }],
            };
          }
          if (request.action === 'cleanupHistory')
            return { history: document.body.dataset.cleaned ? ['Moved to Trash · work.tmp'] : [] };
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
        if (command === 'export_photo_xmp') {
          if (
            request.snapshot === '1' &&
            request.index === 0 &&
            request.rating === 4 &&
            request.color === 'Red' &&
            request.flag === 'Pick'
          )
            return null;
          throw new Error('Unexpected sidecar export');
        }
        if (command === 'preview_request') {
          const i = Number(request.index);
          if (thumbnailFixture) {
            if (
              photography &&
              (request.image as { metadataOnly?: boolean })?.metadataOnly &&
              i > 12
            )
              await new Promise((resolve) => setTimeout(resolve, 10));
            const common = {
              kind: 'image',
              extension: i % 2 ? 'arw' : 'jpg',
              pages: 1,
              searchable: false,
              zoom: true,
              playback: false,
            };
            if (i === 6) return { ...common, kind: 'properties', error: 'Corrupt image' };
            if ((request.image as { tile?: unknown })?.tile) return common;
            return {
              ...common,
              image: {
                width: 6000,
                height: 4000,
                orientation: 1,
                profile: 'Display P3',
                raw: !!(i % 2),
                fields: [
                  ['EXIF', 'Model', 'Test camera'],
                  ['EXIF', 'LensModel', '35mm Prime'],
                  ['EXIF', 'ExposureTime', '0.005'],
                  ['EXIF', 'DateTimeOriginal', '2026:03:07 15:27:03'],
                  ['IPTC', 'Caption', '<script>'],
                  ['XMP', 'Rating', '4'],
                ],
                histogram: Array.from({ length: 4 }, (_, k) =>
                  Array.from({ length: 256 }, (_, j) =>
                    Math.floor(300 * Math.exp(-Math.pow((j - 80 - 24 * k) / 45, 2))),
                  ),
                ),
              },
            };
          }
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
          if (request.location === 'OneDrive' && disconnected) {
            disconnected = false;
            throw {
              code: 'StorageUnavailable',
              message: 'Reconnect the share and retry.',
              retryable: false,
            };
          }
          const filtered = entries.filter((e) =>
            e.name.toLowerCase().includes(String(request.query ?? '').toLowerCase()),
          );
          const offset = Number(request.offset ?? 0);
          return {
            snapshot: '1',
            location: '/fixture',
            path: input.windows ? { Windows: [67, 58, 92] } : path,
            parent: { Unix: [47] },
            provider:
              input.cloud || input.share
                ? {
                    label: input.share ? 'Network share' : 'OneDrive',
                    available: '8000000',
                    read: true,
                    write: input.share,
                    rename: input.share,
                    delete: input.share,
                    trash: false,
                    list: true,
                    watch: true,
                    search: true,
                    preview: true,
                    availableSpace: true,
                    offlineAccess: true,
                  }
                : null,
            entries: filtered.slice(offset, offset + 256).map((e) =>
              input.cloud
                ? {
                    ...e,
                    availability:
                      e.id === '1:0' && !hydrated
                        ? 'CloudOnly'
                        : e.id === '1:1'
                          ? 'Syncing'
                          : 'Local',
                  }
                : e,
            ),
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
                    allocated: '800000',
                    directories: '3',
                    policy: 'full',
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
                  ...(scans > 1
                    ? [
                        {
                          id: 'history-2',
                          root: path,
                          label: '/fixture',
                          startedAt: 1700000002,
                          finishedAt: 1700000003,
                          bytes: '1250000',
                          allocated: '700000',
                          files: '302',
                          directories: '4',
                          state: 'Completed',
                          excluded: '0',
                          partial: false,
                          policy: 'full',
                        },
                      ]
                    : []),
                ]
              : [],
          };
        if (command === 'storage_cleanup') {
          const action = request.action as {
            type: string;
            scan?: string;
            indices?: number[];
            proposal?: string;
            caution?: boolean;
            confirmation?: string;
            category?: string;
            days?: number;
          };
          if (request.snapshot !== '1' || (action.type !== 'scan' && action.scan !== 'review'))
            throw new Error('Wrong scope');
          if (action.type === 'list')
            document.body.dataset.filter = action.category + ' ' + action.days;
          if (action.type === 'plan' && JSON.stringify(action.indices) !== '[0]')
            throw new Error('Wrong plan');
          if (action.type === 'trash') {
            if (
              !action.caution ||
              action.confirmation !== 'TRASH' ||
              action.proposal !== 'reviewed'
            )
              throw new Error('Unconfirmed');
            document.body.dataset.cleaned = '1';
          }
          const categories = [
            { name: 'User-selected folders', count: 3, advice: 'Check your backups.' },
            { name: 'Duplicate files', count: 2, advice: 'Compare each copy with its keeper.' },
            { name: 'Temporary files', count: 1, advice: 'Check for work in progress.' },
          ];
          const items = ['work.tmp', 'Archive/copy.txt', 'original.txt'].map((path, index) => ({
            path,
            index,
            bytes: '5000',
            modified: 1600000000,
            categories: [categories[index ? 1 : 2]!.name],
            caution: index === 0,
            reason: ['May contain active work', 'Verified copy', 'Keeper'][index],
            selectable: index !== 2,
            keeper: index === 1 ? 'original.txt' : null,
            excerpt: 'draft contents',
          }));
          return {
            scan: 'review',
            files: 3,
            skipped: 1,
            logical: '15000',
            groups: 1,
            categories,
            count: 3,
            estimate: '4096',
            items: action.type === 'scan' ? items : items.slice(0, 1),
            proposal: action.type === 'plan' ? 'reviewed' : null,
            moved: action.type === 'trash' ? 1 : 0,
            stopped: false,
          };
        }
        if (command === 'duplicates') {
          const action = request.action as {
            type: string;
            proposal?: string;
            confirmation?: string;
            preview?: boolean;
          };
          if (action.type === 'trash') {
            if (action.confirmation !== 'TRASH' || action.proposal !== 'proposal')
              throw new Error('Missing confirmation');
            document.body.dataset.trashed = 'confirmed';
          }
          return {
            scan: 'test',
            visited: 2,
            sampled: 2,
            hashed: 2,
            skipped: 0,
            exact: 1,
            similar: 0,
            name: 0,
            links: 0,
            group: 0,
            members: 2,
            proposal: 'proposal',
            trashed: action.type === 'trash',
            pair: ['original.txt', 'copy.txt'].map((path, index) => ({
              index,
              path,
              modified: 1700000000,
              bytes: '5',
              excerpt: action.preview ? 'hello' : null,
            })),
          };
        }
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
        if (command === 'storage_reveal') {
          document.body.dataset.revealed = String(request.entryId);
          return null;
        }
        if (command === 'storage_usage') {
          if (request.root) {
            scanned = true;
            scans++;
            document.body.dataset.scanExclusions = JSON.stringify(request.exclusions);
          }
          return {
            jobId: scanned ? '2' : null,
            nodes: scanned
              ? [
                  {
                    id: 0,
                    name: '/fixture',
                    path,
                    parent: null,
                    bytes: '1000000',
                    allocated: '800000',
                    directories: '3',
                  },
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
            focus: Number(request.focus ?? 0),
            ages: [{ name: 'Under 30 days', bytes: '1000000', files: '300' }],
            largest: [
              {
                id: 1,
                name: 'Photographs',
                path: { Unix: [47, 112] },
                parent: 0,
                bytes: '600000',
                allocated: '500000',
                files: '15',
                directories: '1',
              },
            ],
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
  }, fixture);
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
    page.getByRole('table', { name: 'Largest files' }).getByRole('rowheader'),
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

test('image workspace navigates, compares, synchronizes and recovers', async ({
  page,
  browserName,
}) => {
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1536;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d')!;
    const gradient = ctx.createLinearGradient(0, 0, 1536, 1024);
    gradient.addColorStop(0, '#172644');
    gradient.addColorStop(1, '#78bba9');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1536, 1024);
    ctx.strokeStyle = '#ffffff22';
    for (let i = 0; i < 1536; i += 64) {
      ctx.strokeRect(i, 0, 64, 1024);
      ctx.strokeRect(0, i, 1536, 64);
    }
    return canvas.toDataURL().split(',')[1]!;
  });
  const body = Buffer.from(png, 'base64');
  await page.route('**/thumbnail-fixture/*', (route) =>
    route.fulfill({ contentType: 'image/png', body }),
  );
  const grid = page.getByRole('grid', { name: 'Files' });
  await grid.focus();
  await page.keyboard.press('Home');
  await page.keyboard.press('Space');
  const viewer = page.getByRole('region', { name: 'Image viewer' });
  const button = (name: string) => viewer.getByRole('button', { name, exact: true });
  const panes = viewer.locator('.iv-pane:not([hidden])');
  await expect(panes.locator('.iv-base')).toBeVisible();
  await expect(viewer.locator('.iv-pane[hidden] .iv-base')).toHaveCount(1);
  await button('Info').click();
  await expect(viewer.getByRole('img', { name: 'RGB histogram' })).toBeVisible();
  await button('Luminance').click();
  await expect(viewer.getByRole('img', { name: 'Luminance histogram' })).toBeVisible();
  await expect(viewer.getByText('Test camera')).toBeVisible();
  await viewer.getByText('IPTC · 1').click();
  await expect(viewer.getByText('<script>')).toBeVisible();
  await button('Compare').click();
  await expect(panes).toHaveCount(2);
  await button('100%').click();
  await expect(panes.locator('.iv-tile').first()).toBeVisible();
  await expect(panes.locator('.iv-caption').getByText('100%')).toHaveCount(2);
  await page.keyboard.press('Shift+ArrowRight');
  const transforms = () =>
    panes
      .locator('.iv-raster')
      .evaluateAll((nodes) => nodes.map((node) => (node as HTMLElement).style.transform));
  const [a, b] = await transforms();
  expect(a).toEqual(b);
  expect(a).toContain('-64px');
  await page.screenshot({ path: test.info().outputPath('comparison.png') });
  await button('Sync zoom & pan').click();
  await button('Rotate right').click();
  expect((await transforms())[1]).toContain('90deg');
  expect((await transforms())[0]).toEqual(a);
  await button('Compare').click();
  const canvas = panes.locator('.iv-canvas');
  const previous = (await transforms())[0];
  await canvas.hover();
  await page.mouse.wheel(0, -100);
  await expect.poll(async () => (await transforms())[0]).not.toEqual(previous);
  const zoomed = (await transforms())[0];
  const box = await canvas.boundingBox();
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width / 2 + 36, box!.y + box!.height / 2 + 12, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await transforms())[0]).not.toEqual(zoomed);
  await button('Fit to window').click();
  await button('Photo-6.jpeg').click();
  await expect(viewer.getByText('Corrupt image')).toBeVisible();
  await button('Previous image').click();
  await expect(panes.locator('.iv-caption')).toContainText('Photo-5.arw');
  await button('Full screen').click();
  await expect(page.locator('dialog.preview-full')).toBeVisible();
  await page.keyboard.press('Escape');
  await button('Info').click();
  await button('Photo-2.jpeg').click();
  await expect(panes.locator('.iv-base')).toBeVisible();
  await expect(viewer.locator('.iv-pane[hidden] .iv-base')).toHaveCount(2);
  const metrics = await viewer.evaluate(async (node) => {
    const sample = async (keys: string[]) => {
      const times = [];
      for (const key of keys) {
        const state = () => node.querySelector('.iv-pane:not([hidden]) .iv-caption')?.textContent;
        const previous = state();
        const before = performance.now();
        node.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
        do {
          await new Promise((resolve) => requestAnimationFrame(resolve));
          if (performance.now() - before > 2000) throw new Error('Viewer did not update');
        } while (
          previous === state() ||
          !node.querySelector<HTMLImageElement>('.iv-pane:not([hidden]) .iv-base')?.naturalWidth
        );
        await new Promise((resolve) => requestAnimationFrame(resolve));
        times.push(performance.now() - before);
      }
      return times.sort((a, b) => a - b);
    };
    return {
      switchMs: await sample(
        Array.from({ length: 20 }, (_, i) => (i % 2 ? 'ArrowLeft' : 'ArrowRight')),
      ),
      zoomMs: await sample(Array.from({ length: 20 }, (_, i) => (i % 2 ? '-' : '+'))),
    };
  });
  await writeFile(
    test.info().outputPath('viewer.json'),
    JSON.stringify({ browserName, ...metrics }),
  );
  await button('Slideshow').click();
  await expect(panes.locator('.iv-caption')).toContainText('Photo-3.arw', { timeout: 6500 });
  await button('Pause').click();
  await page.keyboard.press('Escape');
  await expect(viewer).toHaveCount(0);
  await expect(grid).toBeFocused();
});

test('photography workspace pairs, batch rates, filters, persists collections and reviews a selection', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/thumbnail-fixture/*', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="#456677"/></svg>',
    }),
  );
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Photography').click();
  const sheet = page.getByRole('listbox', { name: 'Contact sheet' });
  const tile = sheet.getByRole('option');
  await expect(page.getByText('2,047 photos').or(page.getByText('2047 photos'))).toBeVisible();
  await expect(tile.first()).toContainText('ARW + JPEG');
  await expect(page.getByText('35mm Prime')).toBeVisible();
  expect(await tile.count()).toBeLessThan(100);
  await tile.first().click();
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('4');
  await page.keyboard.press('p');
  await page.keyboard.press('6');
  await expect(sheet.locator('.ph-dot.Red')).toHaveCount(2);
  await expect(sheet.getByText('Pick')).toHaveCount(2);
  await expect(sheet.locator('[aria-label="4 stars Red"]')).toHaveCount(2);
  await page.screenshot({ path: test.info().outputPath('contact.png') });
  await button('Collections').click();
  const name = page.getByLabel('Collection name', { exact: true });
  await name.fill('Shortlist');
  await button('Save selection').click();
  await expect(button('Shortlist')).toBeVisible();
  await button('Filters').click();
  await page.getByRole('combobox', { name: 'Rating', exact: true }).selectOption('4+');
  await expect(tile).toHaveCount(2);
  await button('Collections').click();
  await name.fill('Top');
  await button('Save filters as smart collection').click();
  await button('Smart · Top').click();
  await button('Compare').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('.iv-pane:not([hidden])')).toHaveCount(2);
  await page.keyboard.press('x');
  await expect(dialog.getByRole('button', { name: 'Reject', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.keyboard.press('2');
  await expect(dialog.getByRole('button', { name: '4 stars' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await page.keyboard.press('Escape');
  await expect(tile).toHaveCount(1);
  await button('Shortlist').click();
  await expect(tile).toHaveCount(2);
  await tile.first().click();
  await page.keyboard.press('f');
  await expect(dialog).toHaveClass(/preview-full/);
  await dialog.getByRole('button', { name: 'Decode full RAW' }).click();
  await expect(dialog.locator('.iv-pane:not([hidden])')).toContainText('Full RAW');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await button('Explorer').click();
  await button('Photography').click();
  await expect(tile.first()).toContainText('Pick');
  await button('RAW + JPEG').click();
  await expect(sheet.getByText('Pick')).toHaveCount(2);
  await expect(tile.nth(2)).toContainText('Reject');
  await tile.first().click();
  await button('Export XMP').click();
  await expect(page.getByText('XMP created beside the photo.')).toBeVisible();
  await page.getByLabel('Choose XMP sidecar').setInputFiles({
    name: 'Photo-1.xmp',
    mimeType: 'application/xml',
    buffer: Buffer.from(
      '<rdf:Description xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmp:Rating="5"/>',
    ),
  });
  await expect(button('5 stars')).toHaveAttribute('aria-pressed', 'true');
  await button('Collections').click();
  await button('Smart · Top').click();
  await expect(tile).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('disk analysis covers exclusions, allocation, age, folder navigation, reveal and comparison', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Analyze folder', exact: true }).click();
  await page.getByRole('button', { name: 'Exclusions and Protected Files' }).click();
  await page.getByRole('textbox', { name: /Additional file/ }).fill('cache\nlogs');
  await page.getByRole('button', { name: 'Analyze current folder' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-scan-exclusions', '["cache","logs"]');
  await expect(page.getByRole('region', { name: 'Scan totals' })).toContainText('800 KB');
  await expect(page.getByLabel('Directory storage sunburst')).toBeInViewport({ ratio: 0.98 });
  await page.screenshot({ path: test.info().outputPath('analyzer.png') });
  await page.getByRole('button', { name: 'File Types and Age' }).click();
  await expect(page.getByRole('region', { name: 'File age distribution' })).toContainText(
    'Under 30 days',
  );
  await page.getByRole('button', { name: 'Largest Folders' }).click();
  await page
    .getByRole('table', { name: 'Largest folders' })
    .getByRole('button', { name: 'Photographs' })
    .click();
  await expect(page.getByRole('button', { name: /Open Travel:/ })).toBeVisible();
  await page.getByRole('button', { name: 'Large Files', exact: true }).click();
  await page.getByRole('button', { name: 'Reveal in Explorer' }).first().click();
  await expect(page.locator('body')).toHaveAttribute('data-revealed', '1:0');
  await page.getByRole('button', { name: 'Analyze current folder' }).click();
  await page.getByRole('button', { name: 'Storage History', exact: true }).click();
  const comparison = page.getByRole('region', { name: 'Scan comparison' });
  await expect(comparison).toContainText('+250 KB');
  await expect(comparison).toContainText('−100 KB');
});

test('duplicate review previews both files and requires a separate confirmation', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Duplicates', exact: true }).click();
  await page.getByRole('button', { name: 'Scan folder' }).click();
  await page.getByRole('button', { name: 'Show previews' }).click();
  await expect(page.getByText('hello', { exact: true })).toHaveCount(2);
  const review = page.getByRole('button', { name: 'Review for Trash' });
  await review.click();
  const dialog = page.getByRole('dialog', { name: 'Move this copy to Trash?' });
  await expect(dialog).toContainText('copy.txt');
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(page.locator('body')).not.toHaveAttribute('data-trashed', 'confirmed');
  await review.click();
  await dialog.getByRole('button', { name: 'Move to Trash' }).click();
  await expect(page.getByText(/Copy moved to Trash/)).toBeVisible();
  await expect(page.locator('body')).toHaveAttribute('data-trashed', 'confirmed');
  await expect(review).not.toBeVisible();
});

test('storage cleanup dashboard filters, previews and requires acknowledged confirmation', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await page.getByRole('button', { name: 'Scan for cleanup' }).click();
  const area = page.getByRole('region', { name: 'Storage recommendations' });
  await expect(area.getByText(/Verified copy/)).toBeVisible();
  await expect(area.getByRole('checkbox', { name: 'Select original.txt' })).toBeDisabled();
  await expect(area.getByRole('button', { name: 'Preview cleanup plan' })).toBeDisabled();
  await page.screenshot({ path: test.info().outputPath('dashboard.png') });
  await area.getByRole('combobox', { name: 'Category' }).selectOption('Temporary files');
  await area.getByRole('combobox', { name: 'Last modified' }).selectOption('180');
  await expect(page.locator('body')).toHaveAttribute('data-filter', 'Temporary files 180');
  await area.getByRole('button', { name: 'Preview work.tmp' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('draft contents');
  await page.keyboard.press('Escape');
  await area.getByRole('checkbox', { name: 'Select work.tmp' }).check();
  const plan = area.getByRole('button', { name: 'Preview cleanup plan' });
  await plan.click();
  await expect(dialog).toContainText('work.tmp');
  const trash = dialog.getByRole('button', { name: 'Move to Trash' });
  await expect(trash).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.locator('body')).not.toHaveAttribute('data-cleaned', '1');
  await plan.click();
  await dialog.getByRole('checkbox').check();
  await trash.click();
  await expect(area).toContainText('Moved 1 to Trash');
  await area.getByRole('button', { name: 'View cleanup history' }).click();
  await expect(page.getByRole('region', { name: 'Cleanup journal' })).toContainText(
    'Moved to Trash · work.tmp',
  );
});

test('archive browser previews inert text and extracts checked members', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.locator('[data-file-index="0"]').first().click();
  await page.getByRole('button', { name: 'Archives', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Archives' });
  await dialog.getByRole('button', { name: 'Open archive' }).click();
  await dialog.getByRole('button', { name: 'folder/' }).click();
  await dialog.getByRole('button', { name: 'note.txt' }).click();
  await expect(dialog.getByText('<script>inert</script>')).toBeVisible();
  const extract = dialog.getByRole('button', { name: 'Extract selected' });
  await expect(extract).toBeDisabled();
  await dialog.getByLabel('Select folder/note.txt').check();
  await expect(extract).toBeInViewport();
  await extract.click();
  await expect(dialog.getByRole('status')).toContainText('Saved Sample');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('cloud consent, read-only controls and recovery from a disconnected provider', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  const calls = () =>
    page.evaluate(() => (window as unknown as { storageCalls: string[] }).storageCalls);
  await page.getByLabel('Mounted drives').selectOption({ label: 'OneDrive' });
  await expect(page.getByText('Reconnect the share and retry.')).toBeVisible();
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  const status = page.getByRole('button', { name: 'Storage capabilities' });
  await expect(status).toContainText('Read only');
  await status.click();
  await expect(page.getByRole('dialog').getByText('Offline access to local files')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'File operations', exact: true }).click();
  await expect(page.getByRole('button', { name: 'New folder' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await page.getByLabel('View mode').selectOption('grid');
  const tile = page.locator('[data-file-index="0"]').first();
  await expect(tile).toContainText('Online only');
  await tile.dblclick();
  const dialog = page.getByRole('dialog', { name: 'Download online-only file' });
  await expect(dialog).toContainText('Document 000.txt');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  expect(await calls()).toEqual([]);
  await page.getByRole('button', { name: 'Download…' }).click();
  await dialog.getByRole('button', { name: 'Download file' }).click();
  await expect(tile).not.toContainText('Online only');
  await expect(page.locator('[data-file-index="1"]').first()).toContainText('Syncing');
  expect((await calls())[0]).toBe('download_item');
  expect((await calls()).filter((c) => c === 'download_item')).toHaveLength(1);
});

test('Windows actions on a writable share never substitute permanent delete', async ({ page }) => {
  await page.locator('[data-file-index="0"]').first().click();
  await page.getByRole('grid', { name: 'Files' }).press('Delete');
  const dialog = page.getByRole('dialog', { name: 'File operations' });
  await expect(dialog.getByText(/Recycle Bin is unavailable/)).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Move to Recycle Bin' })).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'Delete permanently' })).toBeEnabled();
  await expect(dialog.getByText('Run operation')).toHaveCount(0);
  expect(
    await page.evaluate(() => (window as unknown as { storageCalls: string[] }).storageCalls),
  ).toEqual([]);
});

for (const windows of [true, false]) {
  test(
    windows
      ? 'Windows actions use capability detection and review Delete'
      : 'macOS actions offer Quick Look and review Command Backspace',
    async ({ page }) => {
      await page.locator('[data-file-index="0"]').first().click();
      const grid = page.getByRole('grid', { name: 'Files' });
      await grid.press(windows ? 'Alt+Enter' : 'Meta+i');
      const dialog = page.getByRole('dialog', { name: 'System actions' });
      await expect(dialog.getByText(windows ? 'DACL present' : 'POSIX mode 0644')).toBeVisible();
      await expect(dialog.getByText('Text editor')).toBeVisible();
      if (windows) {
        await expect(dialog.getByRole('button', { name: /preview|Quick Look/ })).toHaveCount(0);
        await dialog.getByRole('button', { name: 'Reveal in Explorer' }).click();
      } else {
        await dialog.getByRole('button', { name: 'Quick Look' }).click();
      }
      await expect(dialog).toBeHidden();
      await grid.press(windows ? 'Delete' : 'Meta+Backspace');
      await expect(page.getByText('Review Trash')).toBeVisible();
      await expect(page.getByText('Run operation')).toBeEnabled();
      expect(
        await page.evaluate(() => (window as unknown as { storageCalls: string[] }).storageCalls),
      ).toEqual([windows ? 'reveal' : 'preview', 'trash']);
    },
  );
}

test('external drops cannot navigate or reorder, local column dragging still works', async ({
  page,
}) => {
  const headers = page.getByRole('columnheader');
  const first = headers.nth(0);
  const second = headers.nth(1);
  await expect(second).toBeVisible();
  const initial = await first.getAttribute('aria-label');
  const next = await second.getAttribute('aria-label');
  const blocked = await second.evaluate((element) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.setData('application/x-explorer-column', 'name');
    dataTransfer.setData('text/uri-list', 'file:///untrusted.txt');
    dataTransfer.items.add(new File(['external'], 'untrusted.txt'));
    const event = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer });
    element.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(blocked).toBe(true);
  await expect(first).toHaveAttribute('aria-label', initial!);
  await first.dragTo(second);
  await expect(first).toHaveAttribute('aria-label', next!);
  expect(
    await page.evaluate(() => (window as unknown as { storageCalls: string[] }).storageCalls),
  ).toEqual([]);
});
