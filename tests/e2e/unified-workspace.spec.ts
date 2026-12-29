import { readableButton, storageVisualTests } from './storage-visuals';
import { test, expect, type Page } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

async function openStorageSection(page: Page, name: string) {
  const nav = page.getByRole('navigation', { name: 'Workspaces' });
  const section = nav.getByRole('button', { name, exact: true });
  if (!(await section.isVisible()))
    await nav.getByRole('button', { name: 'Open storage sections' }).click();
  await section.click();
}

// Transport fixtures are test-only. The production gateway never substitutes file data.
test.beforeEach(async ({ page }, testInfo) => {
  const photography = testInfo.title.includes('photography workspace');
  const withImages = photography || /thumbnail scroll|image workspace/.test(testInfo.title);
  const fixture = {
    visual: testInfo.title.includes('storage visuals'),
    optimize: testInfo.title.includes('cloud optimization'),
    staleCloud: testInfo.title.includes('stale cloud optimization'),
    migration: testInfo.title.includes('verified migration'),
    stopCopy: testInfo.title.includes('cancel copy'),
    noSpace: testInfo.title.includes('insufficient capacity'),
    growth: testInfo.title.includes('storage growth'),
    sparse: testInfo.title.includes('sparse history'),
    staleApp: testInfo.title.includes('stale uninstaller'),
    uninstall: testInfo.title.includes('uninstaller'),
    settings: testInfo.title.includes('Windows uninstaller'),
    thumbnailFixture: withImages,
    photography,
    archive: testInfo.title.includes('archive browser'),
    cloud: testInfo.title.includes('cloud consent'),
    share: testInfo.title.includes('writable share'),
    windows:
      testInfo.title.includes('Windows storage visuals') ||
      testInfo.title.includes('Windows cloud optimization') ||
      testInfo.title.includes('Windows actions') ||
      testInfo.title.includes('Windows native maintenance'),
    maintenance: testInfo.title.includes('native maintenance'),
    artwork: testInfo.title.includes('folder artwork'),
    deep: testInfo.title.includes('long breadcrumb'),
    movies: testInfo.title.includes('gallery movie'),
    activity: testInfo.title.includes('cleanup activity'),
    planner: testInfo.title.includes('recovery planner'),
    emptyPlanner: testInfo.title.includes('empty recovery planner'),
    gamingCleanup: testInfo.title.includes('gaming and communication cleanup'),
    mediaCleanup: testInfo.title.includes('photography and video cleanup'),
    developerCleanup: testInfo.title.includes('developer cleanup'),
    browserCleanup: testInfo.title.includes('browser cleanup keeps'),
    dependencyPair: testInfo.title.includes('duplicate dependency'),
    lostTrashResponse: testInfo.title.includes('cleanup with lost Trash response'),
    unavailableTrash: testInfo.title.includes('cleanup with unavailable Trash'),
    partialCleanup: testInfo.title.includes('partial cleanup outcome'),
    oldFiles: testInfo.title.includes('shared cleanup warning'),
    scheduled: testInfo.title.includes('scheduled maintenance'),
    volumeOverview: testInfo.title.includes('volume capacity and filesystem'),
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
    const album = input.deep
      ? '/Pictures/A long folder name/Even longer album/Travel/Trip/Japan'
      : input.windows
        ? 'C:\\Pictures\\Japan'
        : '/Pictures/Japan';
    const nativePath = (value: string) =>
      input.windows
        ? { Windows: Array.from(value, (c) => c.charCodeAt(0)) }
        : { Unix: Array.from(new TextEncoder().encode(value)) };
    if (input.artwork || input.maintenance || input.optimize || input.visual) {
      Object.defineProperty(navigator, 'platform', { value: input.windows ? 'Win32' : 'MacIntel' });
    }
    if (input.artwork) {
      const names = [
        'Edits',
        'Originals',
        'Prints',
        'Selects',
        'Contact sheet.pdf',
        'Field notes.txt',
        'Fuji at dusk.jpg',
        'Fuji at dusk.xmp',
        'Station audio.wav',
        'Locations.csv',
        'Panorama.arw',
        'Trip reel.mov',
        'Proofs.zip',
        'Shot list.md',
        'Itinerary.key',
        'Map.svg',
      ];
      entries.splice(names.length);
      entries.forEach((item, index) => {
        item.name = names[index]!;
        if (index < 4) item.kind = 'Directory';
      });
    }
    if (input.movies) {
      entries.splice(5);
      entries.forEach((file, index) => {
        file.name = 'Screen Recording 2026-12-0' + (index + 1) + ' at 7.13.26 AM.mov';
      });
    }
    let hydrated = false;
    let disconnected = input.cloud;
    let cutPending = false;
    const calls: string[] = [];
    let cancelTransfer: (() => void) | undefined;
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
          input.optimize &&
          ['download_item', 'file_operation', 'thumbnail_request', 'preview_request'].includes(
            command,
          ) &&
          document.querySelector('.cloud-optimization')
        )
          calls.push(command);
        if (input.optimize && command === 'native_item' && request.action === 'reviewCloud') {
          calls.push('reviewCloud-' + String(request.index));
          if (
            request.snapshot !== '1' ||
            request.entryId !== '1:' + String(request.index) ||
            ![4, 256].includes(Number(request.index)) ||
            'path' in request ||
            input.staleCloud
          )
            throw Error('Changed');
          return null;
        }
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
        if (command === 'system_inventory') {
          if (
            input.maintenance &&
            ['openStorageSettings', 'openSnapshotTools', 'openBackupSettings'].includes(
              String(request.action),
            )
          ) {
            if (request.appKey !== null) throw Error('Unexpected target');
            const first = !document.body.dataset.maintenance;
            document.body.dataset.maintenance = String(request.action);
            return { kind: request.action, data: !(input.windows && first) };
          }
          if (input.uninstall) {
            if (request.action === 'nativeUninstall') {
              document.body.dataset.handoff = JSON.stringify(request.appKey);
              return {
                kind: 'nativeUninstall',
                data: !input.staleApp && request.appKey === (input.settings ? null : 'abcd'),
              };
            }
            if (input.settings && request.action === 'applications')
              return {
                kind: 'applications',
                data: { supported: false, complete: false, applications: [] },
              };
            if (request.action === 'uninstallReview' && request.appKey === 'abcd')
              return {
                kind: 'uninstallReview',
                data: { supportFolders: ['~/Library/Caches/Fixture Editor'], complete: false },
              };
          }
          if (request.action === 'applications')
            return {
              kind: 'applications',
              data: {
                supported: true,
                complete: true,
                applications: [
                  ...(input.uninstall
                    ? [
                        {
                          key: 'cafe',
                          name: 'System Tool',
                          location: '/System/Applications/System Tool.app',
                          scope: 'System',
                        },
                      ]
                    : []),
                  {
                    key: 'abcd',
                    name: 'Fixture Editor',
                    location: '/Applications/Fixture Editor.app',
                    scope: 'Local',
                  },
                ],
              },
            };
          if (request.action === 'resources')
            return {
              kind: 'resources',
              data: {
                cpuPercent: 18.5,
                gpuPercent: 24,
                corePercent: [20, 80, null],
                swapUsed: '500000000',
                swapTotal: '1000000000',
                memoryPressure: 'warning',
                diskDevices: [
                  { id: 'a', name: 'disk0', readBytesPerSecond: '24000', writeBytesPerSecond: '0' },
                ],
                networkReceiveBytesPerSecond: '42000',
                networkSendBytesPerSecond: '12000',
                networkInterfaceCount: 2,
                batteryPresent: true,
                batteryPercent: 80,
                batteryCharging: false,
                onAcPower: true,
                thermalState: 'nominal',
                memoryTotal: '16000000000',
                memoryWired: '1000000000',
              },
            };
          if (request.action === 'processes')
            return {
              kind: 'processes',
              data: {
                supported: true,
                complete: false,
                unavailable: 2,
                processes: [
                  {
                    pid: 123,
                    name: 'Fixture helper',
                    instanceId: '123:1:0',
                    appKey: 'abcd',
                    appName: 'Fixture Editor',
                    cpuPercent: 10.5,
                    residentBytes: '5000000',
                    readBytesPerSecond: '2000',
                    writeBytesPerSecond: '1000',
                  },
                  { pid: 456, name: 'Other process', cpuPercent: null, residentBytes: '1000000' },
                ],
              },
            };
          if (request.action === 'applicationSize' && request.appKey === 'abcd')
            return {
              kind: 'applicationSize',
              data: { logicalBytes: '12000000', files: 7, complete: true },
            };
          throw Error('Unexpected system inventory request');
        }
        if (command === 'shell_volumes')
          return {
            labels: input.volumeOverview ? ['Test volume', 'Media drive', 'VM'] : ['Test volume'],
            managed:
              input.cloud || input.optimize
                ? [{ label: 'OneDrive', path: { Unix: [47, 65] } }]
                : [],
            volumes: [
              {
                label: 'Test volume',
                mount: path,
                mountIdentity: '1:20',
                kind: 'Internal',
                filesystem: 'APFS',
                total: '1000000000',
                used: input.scheduled ? '970000000' : '400000000',
                available: input.scheduled ? '30000000' : '600000000',
                capacityError: false,
              },
              ...(input.volumeOverview
                ? [
                    {
                      label: 'Media drive',
                      mount: nativePath('/Volumes/Media'),
                      mountIdentity: '2:20',
                      kind: 'External',
                      filesystem: 'APFS',
                      total: '2000000000',
                      used: '500000000',
                      available: '1500000000',
                      capacityError: false,
                    },
                    {
                      label: 'VM',
                      mount: nativePath('/System/Volumes/VM'),
                      mountIdentity: '3:20',
                      kind: 'Internal',
                      filesystem: 'APFS',
                      total: '1000000000',
                      used: '400000000',
                      available: '600000000',
                      capacityError: false,
                    },
                  ]
                : []),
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
          if (
            action.type === 'open' &&
            document.documentElement.hasAttribute('data-delay-archive')
          ) {
            await new Promise<void>((resolve) =>
              window.addEventListener('resume-archive', () => resolve(), { once: true }),
            );
          }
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
          if (request.action === 'describe' && document.body.dataset.awaitDetails) {
            await new Promise<void>((resolve) =>
              window.addEventListener('show-details', () => resolve(), { once: true }),
            );
          }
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
        if (command === 'file_operation' && input.migration) {
          calls.push('operation-' + String(request.action));
          if (request.action === 'migration' && request.snapshot) {
            if (input.noSpace) throw { message: 'Free space on the destination.' };
            return {
              plan: 'copy-token',
              operation: 'Copy',
              items: [{ from: '/Projects/Film', to: '/fixture/Film', conflict: false }],
              transferBytes: '3200000000',
              available: '90000000000',
            };
          }
          if (request.action === 'execute' && request.plan === 'copy-token') {
            if (input.stopCopy) {
              await new Promise<void>((resolve) => {
                cancelTransfer = resolve;
              });
              throw { message: 'Operation cancelled.' };
            }
            return { verifiedFiles: 24, removal: 'remove-token' };
          }
          if (request.action === 'status') return { bytes: 1000, total: 3200000000 };
          if (request.action === 'cancel') {
            cancelTransfer?.();
            return {};
          }
          if (
            request.action === 'migrationTrash' &&
            request.plan === 'remove-token' &&
            request.confirmation === 'TRASH'
          )
            return { trashed: true };
          if (request.action === 'migrationKeep' && request.plan === 'remove-token')
            return { kept: true };
          throw Error('Unexpected operation');
        }
        if (command === 'file_operation') {
          if (
            request.action === 'cut' &&
            request.snapshot === '1' &&
            JSON.stringify(request.indices) === '[0]'
          ) {
            cutPending = true;
            calls.push('cut');
            return { clipboard: true };
          }
          if (request.action === 'paste' && cutPending && request.snapshot === '2') {
            calls.push('paste');
            return {
              plan: 'move-plan',
              operation: 'Move',
              items: [
                {
                  from: '/fixture/Document 000.txt',
                  to: '/target/Document 000.txt',
                  conflict: false,
                },
              ],
            };
          }
          if (request.action === 'trash' && JSON.stringify(request.indices) === '[0]') {
            calls.push('trash');
            return {
              plan: 'trash-plan',
              operation: 'Trash',
              items: [{ from: 'Document 000.txt', to: null, conflict: false }],
            };
          }
          if (request.action === 'paste')
            return {
              plan: 'copy-conflict',
              operation: 'Copy',
              items: [
                {
                  from: '/source/Document 000.txt',
                  to: '/fixture/Document 000.txt',
                  conflict: true,
                },
              ],
            };
          if (request.action === 'cleanupHistory')
            return {
              history: document.body.dataset.restored
                ? ['Restored from Trash · work.tmp']
                : document.body.dataset.cleaned
                  ? ['Moved to Trash · work.tmp']
                  : [],
              undo:
                document.body.dataset.cleaned && !document.body.dataset.restored
                  ? 'Restore from Trash'
                  : null,
            };
          if (request.action === 'cleanupRestore' && document.body.dataset.cleaned)
            return {
              plan: 'restore-work',
              operation: 'Restore',
              items: [{ from: '/Trash/work.tmp', to: '/fixture/work.tmp', conflict: false }],
            };
          if (request.action === 'execute' && request.plan === 'restore-work') {
            document.body.dataset.restored = '1';
            return { done: true };
          }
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
          if (document.documentElement.hasAttribute('data-hold-directory')) {
            await new Promise<void>((resolve) =>
              document.addEventListener('resume-directory', () => resolve(), { once: true }),
            );
          }
          if (request.location === 'OneDrive' && disconnected) {
            disconnected = false;
            throw {
              code: 'StorageUnavailable',
              message: 'Reconnect the share and retry.',
              retryable: false,
            };
          }
          const destination = cutPending && request.location === '/target';
          const filtered = entries.filter((e) =>
            e.name.toLowerCase().includes(String(request.query ?? '').toLowerCase()),
          );
          const offset = Number(request.offset ?? 0);
          return {
            snapshot: destination ? '2' : '1',
            location: destination ? '/target' : input.artwork ? album : '/fixture',
            path: destination
              ? nativePath('/target')
              : input.artwork
                ? nativePath(album)
                : input.windows
                  ? { Windows: [67, 58, 92] }
                  : path,
            parent: input.artwork ? nativePath(album.slice(0, -6)) : { Unix: [47] },
            provider:
              input.cloud || input.share || input.optimize
                ? {
                    label: input.share
                      ? 'Network share'
                      : input.optimize && !input.windows
                        ? 'iCloud Drive'
                        : 'OneDrive',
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
              input.artwork
                ? {
                    ...e,
                    path: nativePath(album + (input.windows ? '\\' : '/') + e.name),
                    bytes: e.kind === 'Directory' ? null : e.bytes,
                  }
                : input.optimize
                  ? {
                      ...e,
                      availability:
                        ['CloudOnly', 'Pinned', 'Syncing', 'SyncError', 'Local', 'Unknown'][
                          Number(e.id.slice(2))
                        ] ?? 'Local',
                      cloudReview: ['1:4', '1:256'].includes(e.id)
                        ? input.windows
                          ? 'Explorer'
                          : 'Finder'
                        : null,
                    }
                  : input.cloud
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
        if (command === 'storage_history' && input.growth) {
          const entries = (input.sparse ? [15] : [1, 4, 8, 12, 15]).map((d) => {
            const at = Date.UTC(2026, 0, 20 + d) / 1000;
            const gb = (n: number) => String(n * 1e9);
            return {
              root: path,
              id: String(d),
              label: '/fixture',
              startedAt: at - 1,
              finishedAt: at,
              state: 'Completed',
              partial: false,
              excluded: '0',
              files: '20',
              bytes: gb(100 + d),
              volumeTotal: gb(1000),
              volumeAvailable: gb(500 - d * 10),
              categories: [
                { name: 'Video', bytes: gb(20 + d * 2), files: '10' },
                { name: 'Documents', bytes: gb(80 - d), files: '10' },
              ],
            };
          });
          return {
            scans: entries,
            growth: [
              {
                dailyIds: entries.map((e) => e.id),
                forecast: input.sparse
                  ? null
                  : { days: 35, bytesPerDay: '10000000000', samples: 5 },
              },
            ],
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
            document.body.dataset.cleanupView = JSON.stringify((action as { view?: unknown }).view);
          if (action.type === 'list')
            document.body.dataset.filter = action.category + ' ' + action.days;
          if (
            action.type === 'plan' &&
            JSON.stringify(action.indices) !== (input.partialCleanup ? '[0,1]' : '[0]')
          )
            throw new Error('Wrong plan');
          if (action.type === 'trash') {
            if (
              !action.caution ||
              action.confirmation !== 'TRASH' ||
              action.proposal !== 'reviewed'
            )
              throw new Error('Unconfirmed');
            if (input.unavailableTrash || input.lostTrashResponse) {
              document.body.dataset.trashAttempts = String(
                Number(document.body.dataset.trashAttempts ?? 0) + 1,
              );
              if (input.lostTrashResponse) throw new Error('Connection lost');
            } else if (!input.partialCleanup) document.body.dataset.cleaned = '1';
          }
          const activity =
            input.activity && action.type === 'scan'
              ? {
                  processes: 87,
                  build: true,
                  render: true,
                  editor: false,
                  diskBytesPerSecond: '85000000',
                  deferred: 'Build tools detected. Wait for the build to finish and scan again.',
                }
              : {
                  processes: 85,
                  build: false,
                  render: false,
                  editor: false,
                  diskBytesPerSecond: '42000',
                  deferred: null,
                };
          const categories = [
            {
              name: 'User-selected folders',
              count: 3,
              advice:
                'Categories can overlap within the selected folder. Nothing is selected automatically. Check your backups.',
            },
            { name: 'Duplicate files', count: 2, advice: 'Compare each copy with its keeper.' },
            {
              name: 'Temporary files',
              count: 1,
              advice:
                'The name suggests a temporary file. It may contain active work or recovery data. Check the creating app first.',
            },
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
          if (input.planner && (action.type === 'scan' || action.type === 'list')) {
            if (
              action.type === 'scan' &&
              (action as { mode?: { type: string } }).mode?.type !== 'recovery'
            )
              throw new Error('Wrong planner mode');
            const verified = (action as { view?: { risk: string } }).view?.risk === 'verified';
            const rows = input.emptyPlanner
              ? []
              : [
                  {
                    ...items[1]!,
                    bytes: '600000000',
                    allocated: '500000000',
                    reason: 'Matches the retained original',
                    recovery: {
                      rebuild: 'Copy retained',
                      impact: 'Unchanged for 30+ days',
                      verificationBytes: '1200000000',
                    },
                  },
                  {
                    ...items[0]!,
                    allocated: null,
                    recovery: {
                      rebuild: 'Backup required',
                      impact: 'Activity unknown',
                      verificationBytes: '5000',
                    },
                  },
                ].filter((i) => !verified || !i.caution);
            return {
              scan: 'review',
              activity,
              files: 3,
              count: rows.length,
              logical: '1200005000',
              estimate: input.emptyPlanner ? null : '500000000',
              skipped: 1,
              groups: 1,
              categories,
              items: rows,
              moved: 0,
              stopped: false,
            };
          }
          if (input.gamingCleanup) {
            const matches = [
              {
                name: 'Steam shader caches',
                path: 'SteamApps/shadercache/123',
                advice:
                  'A Steam shader folder and a nonempty app manifest share an app ID in this library. Close running games and review storage in Steam.',
              },
              {
                name: 'Game launcher installers',
                path: 'SteamSetup.exe',
                advice:
                  'Publisher and contents are unverified. This may be the only local installer.',
              },
              {
                name: 'Meeting recordings',
                path: 'Zoom',
                advice:
                  'Audio, video and transcripts may exist only here. Check recordings in the meeting app.',
              },
              {
                name: 'Messaging thumbnails',
                path: 'Discord/Thumbnails',
                advice:
                  'A thumbnail may be the last visible copy of an attachment. Review storage in the messaging app.',
              },
            ];
            const rows = matches
              .map(({ name, path }, index) => ({
                ...items[0]!,
                path,
                index,
                bytes: index === 1 ? '5000' : '0',
                selectable: false,
                categories: [name],
                reason: 'Review in the original app',
                excerpt: null,
              }))
              .filter((row) => action.type !== 'list' || row.categories[0] === action.category);
            return {
              scan: 'review',
              activity,
              files: 1,
              count: rows.length,
              logical: '5000',
              estimate: '0',
              skipped: 0,
              groups: 0,
              categories: [
                { ...categories[0]!, count: 4 },
                ...matches.map(({ name, advice }) => ({ name, count: 1, advice })),
              ],
              items: rows,
              moved: 0,
              stopped: false,
            };
          }
          if (input.mediaCleanup) {
            const name = 'Lightroom previews';
            return {
              scan: 'review',
              activity,
              files: 0,
              count: 1,
              logical: '0',
              estimate: '0',
              skipped: 0,
              groups: 0,
              categories: [
                { ...categories[0]!, count: 1 },
                {
                  name,
                  count: 1,
                  advice:
                    'Smart Previews may be the only available working copies while originals are offline. Reconnect originals and review previews in Lightroom Classic. Keep catalogs and edits.',
                },
                ...[
                  'Photoshop and Camera Raw',
                  'Luminar cache hints',
                  'Capture One cache',
                  'ON1 previews',
                  'Premiere media cache',
                  'Resolve render cache',
                  'Final Cut generated media',
                ].map((name) => ({ name, count: 0, advice: 'Protected folder.' })),
              ],
              items: [
                {
                  ...items[0]!,
                  path: 'Travel Smart Previews.lrdata',
                  index: 0,
                  bytes: '0',
                  selectable: false,
                  categories: [name],
                  reason: 'Possible previews or editing data. Review in the editor',
                },
              ],
              moved: 0,
              stopped: false,
            };
          }
          if (input.developerCleanup) {
            const name = 'Cargo outputs';
            return {
              scan: 'review',
              activity,
              files: 0,
              count: 1,
              logical: '0',
              skipped: 0,
              groups: 0,
              categories: [
                { ...categories[0]!, count: 1 },
                {
                  name,
                  count: 1,
                  advice:
                    'A clean build may recompile every dependency. Check the workspace and stop builds before reviewing outputs with Cargo.',
                },
                ...[
                  'Xcode builds',
                  'Node dependencies',
                  'Python environments',
                  'Docker storage',
                  'Gradle builds',
                  'Homebrew packages',
                ].map((name) => ({ name, count: 0, advice: 'Protected folder.' })),
              ],
              items: [
                {
                  ...items[0]!,
                  path: 'project/target',
                  modified: Math.floor(Date.now() / 1000) - 3600,
                  index: 0,
                  bytes: '0',
                  selectable: false,
                  categories: [name],
                  reason: 'Folder changed within 24 hours. Work may be active',
                },
              ],
              moved: 0,
              stopped: false,
            };
          }
          if (input.browserCleanup) {
            const name = 'Browser cache entries';
            const advice =
              'The cache directory, index and entry name match a supported layout. Clear cached files in the browser.';
            const entry = {
              ...items[0]!,
              path: 'Cache/Cache_Data/0123456789abcdef_0',
              selectable: false,
              categories: [name],
              reason: 'Cache index and entry layout match. Clear cached files in the browser',
            };
            return {
              scan: 'review',
              activity,
              files: 1,
              count: 1,
              logical: '5000',
              skipped: 2,
              groups: 0,
              categories: [
                { ...categories[0]!, count: 1 },
                { name, count: 1, advice },
                { name: 'Archived logs', count: 0, advice: 'Retain for 30 days.' },
              ],
              items: [entry],
              moved: 0,
              stopped: false,
            };
          }
          if ((input.partialCleanup || input.unavailableTrash) && action.type === 'trash') {
            return {
              scan: '',
              files: 0,
              skipped: 0,
              logical: '0',
              groups: 0,
              categories: [],
              count: 0,
              items: [],
              moved: input.unavailableTrash ? 0 : 1,
              stopped: true,
              execution: {
                journalIncomplete: input.partialCleanup,
                results: input.unavailableTrash
                  ? [{ path: 'work.tmp', outcome: 'uncertain' }]
                  : [
                      { path: 'work.tmp', outcome: 'moved' },
                      { path: 'Archive/copy.txt', outcome: 'uncertain' },
                    ],
              },
            };
          }
          if (input.oldFiles) {
            const older = Array.from({ length: 16 }, (_, index) => ({
              ...items[0]!,
              index,
              path: 'Holiday photos/IMG_' + (1828 - index) + '.JPG',
              categories: ['Old files'],
              reason: 'No verified keeper. Check your backup.',
            }));
            return {
              scan: 'review',
              activity,
              files: 16,
              skipped: 0,
              logical: '80000',
              groups: 0,
              estimate: '0',
              categories: [
                {
                  name: 'User-selected folders',
                  count: 16,
                  advice: 'Older files can still be in use.',
                },
              ],
              count: 16,
              items: older,
              moved: 0,
              stopped: false,
            };
          }
          return {
            scan: 'review',
            activity,
            files: 3,
            skipped: 1,
            logical: '15000',
            groups: 1,
            categories,
            count: 3,
            estimate: '4096',
            items: action.type === 'scan' ? items : items.slice(0, input.partialCleanup ? 2 : 1),
            proposal: action.type === 'plan' ? 'reviewed' : null,
            execution:
              action.type === 'trash'
                ? { journalIncomplete: false, results: [{ path: 'work.tmp', outcome: 'moved' }] }
                : null,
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
            left?: number;
            right?: number;
          };
          if (action.type === 'compare' && document.body.dataset.holdComparison) {
            await new Promise<void>((resolve) =>
              window.addEventListener('finish-comparison', () => resolve(), { once: true }),
            );
          }
          const paths = ['original.txt', input.dependencyPair ? 'vendor/copy.txt' : 'copy.txt'];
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
            proposal: input.dependencyPair ? null : 'proposal',
            blockedReason: input.dependencyPair ? 'Protected dependency or package manifest' : null,
            trashed: action.type === 'trash',
            pair: [action.left ?? 0, action.right ?? 1].map((index) => ({
              index,
              path: paths[index],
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
                  .filter(
                    (entry) =>
                      (!request.query ||
                        entry.name.toLowerCase().includes(String(request.query).toLowerCase())) &&
                      (!request.category || request.category === 'Documents') &&
                      (!request.minBytes || Number(entry.bytes ?? 0) >= Number(request.minBytes)),
                  )
                  .sort((a, b) => Number(b.bytes) - Number(a.bytes))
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
            if (input.scheduled) {
              document.body.dataset.scheduledScan = JSON.stringify([
                scans,
                request.expectedRootIdentity,
                request.conservative,
              ]);
            }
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
  await page.getByRole('button', { name: 'Scan root', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Scan root', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Treemap', exact: true }).click();
  await expect(page.locator('.usage-treemap')).toBeVisible();
  await openStorageSection(page, 'Unused Files');
  await expect(
    page.getByText('Inferred inactivity from available filesystem timestamps.', { exact: false }),
  ).toBeVisible();
});
for (const theme of ['light', 'dark'])
  test(`shared shell visual fixture ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByLabel('Appearance', { exact: true }).selectOption(theme);
    await page.screenshot({
      path: `artifacts/phase25/${test.info().project.name}/browser-fixture-explorer-${theme}.png`,
    });
    await page.getByRole('combobox', { name: 'View mode', exact: true }).selectOption('grid');
    await page.screenshot({
      path: `artifacts/phase25/${test.info().project.name}/browser-fixture-grid-${theme}.png`,
    });
    await page.getByRole('button', { name: 'Analyze folder', exact: true }).click();
    await page.getByRole('button', { name: 'Analyze current folder' }).click();
    await expect(page.getByRole('button', { name: /Open Photographs:/ })).toBeVisible();
    await page.screenshot({
      path: `artifacts/phase25/${test.info().project.name}/browser-fixture-storage-${theme}.png`,
    });
  });

test('storage file pages, inactivity thresholds, evidence, categories and saved history', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Analyze folder', exact: true }).click();
  await page.getByRole('button', { name: 'Analyze current folder' }).click();
  await expect(page.getByRole('region', { name: 'File category distribution' })).toBeVisible();
  await openStorageSection(page, 'Large Files');
  const table = page.getByRole('table', { name: 'Largest files' });
  const rows = table.getByRole('rowheader');
  await expect(table).toHaveAttribute('aria-rowcount', '129');
  await expect(rows.first()).toContainText('Document 299.txt');
  expect(await rows.count()).toBeLessThan(40);
  const viewport = page.locator('.storage-ranking-table');
  await viewport.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  const last = table.locator('tr[aria-rowindex="129"]');
  await expect(last).toContainText('Document 172.txt');
  await last.getByRole('button', { name: 'Reveal in Explorer' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-revealed', '1:172');
  expect(await rows.count()).toBeLessThan(40);
  await page.screenshot({
    path: test.info().outputPath('virtual-files.png'),
    scale: 'css',
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Next files' }).click();
  await expect(page.getByText('129–256 of 300')).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search large files' }).fill('Document 299');
  await expect(
    page.getByRole('table', { name: 'Largest files' }).getByRole('rowheader'),
  ).toHaveCount(1);
  await expect(page.getByText('1–1 of 1')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(table).toHaveAttribute('aria-rowcount', '129');
  await expect(rows.first()).toContainText('Document 299.txt');
  expect(await rows.count()).toBeLessThan(40);
  await openStorageSection(page, 'Unused Files');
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
  await openStorageSection(page, 'Forgotten Downloads');
  await expect(
    page.getByText('Only files under a directory named Downloads', { exact: false }),
  ).toBeVisible();
  await openStorageSection(page, 'Storage History');
  await expect(
    page.getByRole('img', { name: 'Observed logical storage across 1 scans' }),
  ).toBeVisible();
});
test('volume capacity and filesystem are displayed without inventing scan coverage', async ({
  page,
}) => {
  const sidebar = page.getByRole('group', { name: 'Mounted drives' });
  await expect(sidebar.getByRole('button', { name: 'Media drive', exact: true })).toBeVisible();
  await sidebar.getByText('System mounts (1)').click();
  await expect(sidebar.getByRole('button', { name: 'VM', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Volumes', exact: true }).click();
  const capacity = page.getByRole('region', { name: 'Volume capacity' });
  await expect(capacity.getByText('Internal · APFS · Mounted at last refresh')).toBeVisible();
  await expect(
    capacity.getByRole('progressbar', { name: 'Test volume storage utilization' }),
  ).toHaveAttribute('value', '40');
  await expect(capacity.getByText('No saved whole-volume scan')).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveCount(1);
  const mounts = page.getByRole('region', { name: 'Mounted volumes' });
  await expect(mounts.getByRole('button', { name: /Test volume/ })).toContainText('40% used');
  await expect(mounts.getByRole('button', { name: /VM.*System/ })).toBeHidden();
  await mounts.getByText('Technical mounts (1)').click();
  await expect(mounts.getByRole('button', { name: /VM.*System/ })).toBeVisible();
  await mounts.getByRole('button', { name: /Media drive.*Volumes/ }).click();
  await expect(
    capacity.getByRole('progressbar', { name: 'Media drive storage utilization' }),
  ).toHaveAttribute('value', '25');
  await expect(page.getByRole('progressbar')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Analyze selected volume' })).toBeEnabled();
  await expect(page.getByText('Disk analysis', { exact: true })).toBeVisible();
  await page.getByLabel('Appearance', { exact: true }).selectOption('dark');
  await page.screenshot({
    path: test.info().outputPath('storage-overview-dark.png'),
    animations: 'disabled',
  });
  await page.setViewportSize({ width: 680, height: 580 });
  await expect(capacity).toBeVisible();
  await expect
    .poll(() =>
      page.locator('.storage-content').evaluate((el) => el.scrollWidth <= el.clientWidth + 2),
    )
    .toBe(true);
  await page.screenshot({
    path: test.info().outputPath('storage-overview-narrow.png'),
    animations: 'disabled',
  });
  await page.getByRole('combobox', { name: 'Disk analysis scope' }).selectOption('');
  await expect(page.getByRole('button', { name: 'Analyze current folder' })).toBeVisible();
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
  await page.locator('.layout-controls > button').click();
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
  await expect(page.locator('.layout-menu')).toBeHidden();
  await page.getByRole('button', { name: 'Gallery', exact: true }).click();
  await page.getByRole('button', { name: 'Explorer', exact: true }).click();
  await expect(page.getByRole('grid', { name: 'Files' })).toHaveCount(2);
  await page.reload();
  await page.locator('.layout-controls > button').click();
  await page.getByRole('button', { name: 'My comparison', exact: true }).click();
  await expect(page.getByRole('grid', { name: 'Files' })).toHaveCount(2);
  await page.getByRole('button', { name: 'Remove layout My comparison' }).click();
  await expect(page.getByText('Removed My comparison.')).toBeVisible();
  await page.reload();
  await page.locator('.layout-controls > button').click();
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
  await page.locator('.layout-controls > button').click();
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
    await page.locator('.layout-controls > button').click();
    const menu = page.locator('.layout-menu');
    await expect(menu).toBeVisible();
    const bounds = await menu.boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(1024);
    await expect(page.getByRole('button', { name: 'Save current layout' })).toBeInViewport();
    if (testInfo.project.name === 'chromium')
      await page.screenshot({
        path: `artifacts/phase25/${test.info().project.name}/browser-fixture-layouts-${theme}.png`,
      });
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

async function mockPreviewRaster(page: Page) {
  await page.route('**/thumbnail-fixture/*', (route) =>
    route.fulfill({
      contentType: 'image/png',
      body: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
        'base64',
      ),
    }),
  );
}

test('universal preview uses selection, safe search, paging, full screen and focus restoration', async ({
  page,
}) => {
  await mockPreviewRaster(page);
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
  await page.getByText('Keyboard shortcuts', { exact: true }).click();
  await expect(page.locator('.photo-shortcuts kbd').filter({ hasText: 'Space' })).toBeVisible();
  await page.getByText('Keyboard shortcuts', { exact: true }).click();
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
  if (await page.locator('.app-shell[data-palette]').count()) {
    const previousSize = page.viewportSize()!;
    await expect(dialog.getByRole('button', { name: '2 stars' })).toHaveText('★');
    await expect(dialog.getByRole('button', { name: '3 stars' })).toHaveText('☆');
    await expect(dialog.getByRole('button', { name: 'Red label' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.screenshot({
      path: test.info().outputPath('review.png'),
      scale: 'css',
      animations: 'disabled',
    });
    await page.setViewportSize({ width: 640, height: 480 });
    await page.screenshot({
      path: test.info().outputPath('review-compact.png'),
      scale: 'css',
      animations: 'disabled',
    });
    await expect(dialog.getByRole('button', { name: 'Reject', exact: true })).toBeInViewport();
    await expect(dialog.locator('.iv-strip [aria-current]')).toBeInViewport();
    expect(
      await dialog
        .locator('.iv')
        .evaluate((el) =>
          Math.max(el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight),
        ),
    ).toBeLessThanOrEqual(1);
    await page.setViewportSize(previousSize);
  }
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
  await openStorageSection(page, 'Exclusions and Protected Files');
  await page.getByRole('textbox', { name: /Additional file/ }).fill('cache\nlogs');
  await page.getByRole('button', { name: 'Analyze current folder' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-scan-exclusions', '["cache","logs"]');
  await expect(page.getByRole('region', { name: 'Scan totals' })).toContainText('800 KB');
  await expect(page.getByLabel('Directory storage sunburst')).toBeInViewport({ ratio: 0.98 });
  await page.screenshot({ path: test.info().outputPath('analyzer.png') });
  await openStorageSection(page, 'File Types and Age');
  await expect(page.getByRole('region', { name: 'File age distribution' })).toContainText(
    'Under 30 days',
  );
  await openStorageSection(page, 'Largest Folders');
  await page
    .getByRole('table', { name: 'Largest folders' })
    .getByRole('button', { name: 'Photographs', exact: true })
    .click();
  await expect(page.getByRole('button', { name: /Open Travel:/ })).toBeVisible();
  await openStorageSection(page, 'Large Files');
  await page.getByRole('button', { name: 'Reveal in Explorer' }).first().click();
  await expect(page.locator('body')).toHaveAttribute('data-revealed', '1:299');
  await page.getByRole('button', { name: 'Analyze current folder' }).click();
  await openStorageSection(page, 'Storage History');
  const comparison = page.getByRole('region', { name: 'Scan comparison' });
  await expect(comparison).toContainText('+250 KB');
  await expect(comparison).toContainText('−100 KB');
});

test('duplicate dependency is review only even after swapping sides', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 750 });
  await page.getByRole('button', { name: 'Duplicates', exact: true }).click();
  await page.getByRole('button', { name: 'Scan folder' }).click();
  const reason = page.getByText(/Protected dependency or package manifest/);
  const review = page.getByRole('button', { name: 'Review for Trash' });
  await expect(reason).toBeVisible();
  await expect(review).toHaveCount(0);
  await page.getByRole('button', { name: 'Swap sides' }).click();
  await expect(page.locator('.duplicate-candidate').first()).toContainText('vendor/copy.txt');
  await expect(page.locator('.duplicate-keeper')).toHaveCount(0);
  await expect(page.getByText(/Both files will be kept/)).toBeVisible();
  await expect(reason).toBeVisible();
  await expect(review).toHaveCount(0);
  await expect(page.locator('body')).not.toHaveAttribute('data-trashed', 'confirmed');
  await reason.scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath('protected.png'), scale: 'css' });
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

test('cleanup scan modes validate the custom size and preserve the folder', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 600 });
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Cleanup Review');
  const mode = page.getByLabel('Scan mode');
  await expect(mode).toHaveValue('deep');
  await mode.selectOption('quick');
  await expect(page.getByText(/Inventory only/)).toBeVisible();
  await mode.selectOption('safe');
  await expect(page.getByText(/Only verified copies/)).toBeVisible();
  await mode.selectOption('custom');
  const minimum = page.getByLabel('Minimum size in MiB');
  await minimum.fill('0');
  const scan = page.getByRole('button', { name: 'Scan for cleanup' });
  await expect(scan).toBeDisabled();
  await minimum.fill('8');
  await expect(scan).toBeEnabled();
  await expect(page.getByLabel('Folder to review')).toHaveValue('0');
  await page.screenshot({ path: test.info().outputPath('custom.png') });
  await scan.click();
  await expect(page.getByText(/Verified copy/)).toBeVisible();
  await mode.selectOption('quick');
  await expect(page.getByText(/Verified copy/)).toHaveCount(0);
  await expect(page.locator('body')).not.toHaveAttribute('data-cleaned', '1');
});

test('scheduled maintenance stays opt-in and requests only a conservative scan', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1240, height: 810 });
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Scheduled Maintenance');
  const panel = page.getByRole('region', { name: 'Scan schedule' });
  const enable = panel.getByRole('button', { name: 'Enable schedule' });
  await expect(enable).toBeDisabled();
  await panel.getByLabel('Internal volume').selectOption({ index: 1 });
  await panel.getByLabel('Repeat').selectOption('1');
  await panel.getByLabel('Resource use').selectOption('background');
  await expect(enable).toBeEnabled();
  await page.screenshot({
    path: test.info().outputPath('schedule.png'),
    scale: 'css',
    animations: 'disabled',
  });
  await panel.getByLabel('Quiet hours').uncheck();
  const body = page.locator('body');
  await expect(body).not.toHaveAttribute('data-scheduled-scan', /.+/);
  await enable.click();
  await expect(body).toHaveAttribute('data-scheduled-scan', '[1,"1:20",true]');
  await expect(page.getByText(/Low space on Test volume/)).toBeVisible();
  await expect(panel.getByRole('status')).toContainText('Scan requested');
  await page.setViewportSize({ width: 900, height: 600 });
  await page.screenshot({
    path: test.info().outputPath('schedule-small.png'),
    scale: 'css',
    animations: 'disabled',
  });
  await openStorageSection(page, 'Recovery Planner');
  await openStorageSection(page, 'Scheduled Maintenance');
  await panel.getByRole('button', { name: 'Turn off' }).click();
  await expect(panel).toContainText('Schedule off');
  await expect(body).not.toHaveAttribute('data-cleaned', '1');
  await expect(body).toHaveAttribute('data-scheduled-scan', '[1,"1:20",true]');
});

test('cleanup activity defers a recovery planner proposal until rechecked', async ({ page }) => {
  await page.setViewportSize({ width: 1240, height: 810 });
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Recovery Planner');
  const panel = page.getByRole('region', { name: 'Recovery planner' });
  await panel.getByRole('button', { name: 'Scan and rank' }).click();
  const activity = panel.getByRole('region', { name: 'Cleanup activity' });
  await expect(activity).toContainText('Cleanup deferred');
  await expect(activity).toContainText('Rendering');
  await panel.getByLabel('Select work.tmp').check();
  const plan = panel.getByRole('button', { name: 'Preview cleanup plan' });
  await expect(plan).toBeDisabled();
  await page.screenshot({
    path: test.info().outputPath('activity.png'),
    animations: 'disabled',
    scale: 'css',
  });
  await page.setViewportSize({ width: 900, height: 600 });
  await page.screenshot({
    path: test.info().outputPath('activity-small.png'),
    animations: 'disabled',
    scale: 'css',
  });
  await activity.getByRole('button', { name: 'Recheck activity' }).click();
  await expect(activity).toContainText('Activity checked');
  await expect(plan).toBeEnabled();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('body')).not.toHaveAttribute('data-cleaned', '1');
});

test('recovery planner ranks candidates and requires explicit caution review', async ({ page }) => {
  await page.setViewportSize({ width: 1240, height: 810 });
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Recovery Planner');
  const panel = page.getByRole('region', { name: 'Recovery planner' });
  await panel.getByRole('button', { name: 'Scan and rank' }).click();
  const caution = panel.getByLabel('Select work.tmp');
  await expect(caution).not.toBeChecked();
  await expect(panel.getByLabel('Select Archive/copy.txt')).not.toBeChecked();
  await expect(panel.getByLabel('Select original.txt')).toHaveCount(0);
  await expect(panel.getByRole('article').first()).toContainText('Copy retained');
  await expect(panel.getByRole('article').last()).toContainText('Unknown');
  const plan = panel.getByRole('button', { name: 'Preview cleanup plan' });
  await expect(plan).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath('planner.png'), scale: 'css' });
  const filter = panel.getByLabel('Verified copies only');
  await filter.check();
  await expect(caution).toHaveCount(0);
  await filter.uncheck();
  await caution.check();
  await page.setViewportSize({ width: 900, height: 600 });
  await plan.scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath('planner-small.png'), scale: 'css' });
  await plan.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Move to Trash' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('body')).not.toHaveAttribute('data-cleaned', '1');
});

test('empty recovery planner preserves unknown savings', async ({ page }) => {
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Recovery Planner');
  await page.getByRole('button', { name: 'Scan and rank' }).click();
  const results = page.getByRole('region', { name: 'Ranked recovery options' });
  await expect(results).toContainText('No eligible files');
  await expect(results).toContainText('Unknown');
  await expect(results.getByRole('article')).toHaveCount(0);
});

test('cleanup dashboard inspects without selecting and keeps selections across filtered views', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Cleanup Review');
  await expect(page.getByLabel('Disk capacity')).toBeVisible();
  await page.getByRole('button', { name: 'Scan for cleanup' }).click();
  const area = page.getByRole('region', { name: 'Storage recommendations' });
  await area.getByText('Categories (3)').click();
  await area.getByRole('button', { name: 'Temporary files' }).click();
  await expect(area.getByLabel('Category')).toHaveValue('Temporary files');
  const inspect = area.getByRole('button', { name: 'Inspect work.tmp' });
  await inspect.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Allocated unknown');
  await expect(dialog).toContainText('active work or recovery data');
  await page.screenshot({ path: test.info().outputPath('inspector.png'), scale: 'css' });
  await page.keyboard.press('Escape');
  await expect(inspect).toBeFocused();
  const check = area.getByLabel('Select work.tmp');
  await expect(check).not.toBeChecked();
  await check.check();
  await area.getByLabel('Sort by').selectOption('oldest');
  await area.getByLabel('Risk').selectOption('caution');
  await area.getByRole('combobox', { name: 'Size', exact: true }).selectOption('1');
  await area.getByLabel('App or path contains').fill('work');
  await area.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.locator('body')).toHaveAttribute(
    'data-cleanup-view',
    /oldest.*caution.*1.*work/,
  );
  await expect(check).toBeChecked();
  await expect(area.getByText('1/32 selected across filters')).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('results.png'), scale: 'css' });
});

test('browser cleanup keeps cache guidance separate from privacy and forbids selection', async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 600 });
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Cleanup Review');
  const area = page.getByRole('region', { name: 'Storage recommendations' });
  await area.getByRole('button', { name: 'Scan for cleanup' }).click();
  await area.getByText('General and browser cleanup').click();
  await expect(area.getByText(/Manage history, cookies/)).toBeVisible();
  await expect(area.getByRole('button', { name: 'Archived logs (0)' })).toBeDisabled();
  await area.getByRole('button', { name: 'Browser cache entries (1)' }).click();
  await expect(area.getByLabel('Category')).toHaveValue('Browser cache entries');
  await expect(area.getByRole('checkbox')).toBeDisabled();
  await expect(area.getByRole('button', { name: 'Preview cleanup plan' })).toHaveCount(0);
  await area.getByText('Privacy settings', { exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath('browser-cleanup.png'), scale: 'css' });
  expect(await area.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

for (const failure of ['unavailable Trash', 'lost Trash response']) {
  test(`cleanup with ${failure} discards approval and requires a fresh scan`, async ({ page }) => {
    await page.getByRole('button', { name: 'Storage', exact: true }).click();
    await openStorageSection(page, 'Cleanup Review');
    const area = page.getByRole('region', { name: 'Storage recommendations' });
    const scan = area.getByRole('button', { name: 'Scan for cleanup' });
    const choose = area.getByLabel('Select work.tmp');
    const preview = area.getByRole('button', { name: 'Preview cleanup plan' });
    const dialog = page.getByRole('dialog');
    const approve = dialog.getByRole('checkbox');
    const trash = dialog.getByRole('button', { name: 'Move to Trash' });
    await scan.click();
    await choose.check();
    await preview.click();
    await approve.check();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await preview.click();
    await expect(approve).not.toBeChecked();
    await expect(trash).toBeDisabled();
    await approve.check();
    await trash.click();
    await expect(dialog).toHaveCount(0);
    await expect(area).toContainText('Check Cleanup History and Trash before retrying.');
    await expect(preview).toHaveCount(0);
    await expect(choose).toHaveCount(0);
    await expect(page.locator('body')).not.toHaveAttribute('data-cleaned');
    if (failure === 'unavailable Trash') {
      await expect(area).toContainText('0 of 1');
      await expect(area.getByRole('region', { name: 'Cleanup results' })).toContainText(
        'work.tmp · Outcome unknown',
      );
      await page.screenshot({
        path: test.info().outputPath('trash-unavailable.png'),
        scale: 'css',
      });
    } else {
      await expect(area).toContainText('desktop connection is unavailable');
    }
    await scan.click();
    await expect(choose).not.toBeChecked();
    await expect(preview).toHaveCount(0);
    await expect(page.locator('body')).toHaveAttribute('data-trash-attempts', '1');
  });
}

test('partial cleanup outcome identifies uncertain files and prevents replay', async ({ page }) => {
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Cleanup Review');
  const area = page.getByRole('region', { name: 'Storage recommendations' });
  await area.getByRole('button', { name: 'Scan for cleanup' }).click();
  await area.getByLabel('Select work.tmp').check();
  await area.getByLabel('Select Archive/copy.txt').check();
  await area.getByRole('button', { name: 'Preview cleanup plan' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button', { name: 'Move to Trash' }).click();
  await expect(area).toContainText('1 of 2');
  const results = area.getByRole('region', { name: 'Cleanup results' });
  await expect(results).toContainText('journal is incomplete');
  await expect(results).toContainText('work.tmp · Moved to Trash');
  await expect(results).toContainText('Archive/copy.txt · Outcome unknown');
  await expect(area.getByRole('button', { name: 'Preview cleanup plan' })).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath('partial.png'), scale: 'css' });
});

test('storage cleanup dashboard filters, previews and requires acknowledged confirmation', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Cleanup Review');
  await page.getByRole('button', { name: 'Scan for cleanup' }).click();
  const area = page.getByRole('region', { name: 'Storage recommendations' });
  await expect(area.getByText(/Verified copy/)).toBeVisible();
  await expect(area.getByRole('checkbox', { name: 'Select original.txt' })).toBeDisabled();
  await expect(area.getByRole('button', { name: 'Preview cleanup plan' })).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath('dashboard.png') });
  await area.getByRole('combobox', { name: 'Category' }).selectOption('Temporary files');
  await expect(area.getByText(/active work or recovery data/)).toBeVisible();
  await expect(area.getByText(/Categories can overlap/)).toHaveCount(0);
  await expect(area.getByRole('button', { name: 'Preview cleanup plan' })).toHaveCount(0);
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
  await expect(area.getByRole('region', { name: 'Cleanup results' })).toContainText(
    'work.tmp · Moved to Trash',
  );
  await openStorageSection(page, 'Cleanup History');
  await expect(page.getByRole('region', { name: 'Cleanup journal' })).toContainText(
    'Moved to Trash · work.tmp',
  );
  const review = page.getByRole('button', { name: 'Review latest restore' });
  await review.click();
  const recovery = page.getByRole('region', { name: 'Restore review' });
  await expect(recovery).toContainText('/fixture/work.tmp');
  await recovery.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('body')).not.toHaveAttribute('data-restored', '1');
  await review.click();
  await page.screenshot({ path: test.info().outputPath('recovery.png'), scale: 'css' });
  await recovery.getByRole('button', { name: 'Restore file' }).click();
  await expect(page.getByText('Restored from Trash · work.tmp')).toBeVisible();
  await expect(review).toHaveCount(0);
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
  await page.getByRole('combobox', { name: 'Mounted drives' }).selectOption({ label: 'OneDrive' });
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
  await expect(dialog.getByRole('heading', { name: /^Review/ })).toHaveCount(0);
  expect(
    await page.evaluate(() => (window as unknown as { storageCalls: string[] }).storageCalls),
  ).toEqual([]);
});

test('macOS Command+X cuts the grid selection and Command+V reviews a move in another folder', async ({
  page,
}) => {
  const grid = page.getByRole('grid', { name: 'Files' });
  const dialog = page.getByRole('dialog', { name: 'File operations' });
  const address = page.getByRole('textbox', { name: 'Address', exact: true });
  await page.locator('[data-file-index="0"]').first().click();
  await address.focus();
  await address.dispatchEvent('keydown', { key: 'x', metaKey: true });
  await expect(dialog).toBeHidden();
  await grid.press('Meta+x');
  await expect(dialog.getByRole('status')).toContainText('Ready to paste');
  await page.keyboard.press('Escape');
  await address.fill('/target');
  await address.press('Enter');
  await expect(grid).toBeVisible();
  await grid.press('Meta+v');
  await expect(dialog.getByRole('heading', { name: 'Review · Move' })).toBeVisible();
  await expect(dialog).toContainText('/target/Document 000.txt');
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  expect(
    await page.evaluate(() => (window as unknown as { storageCalls: string[] }).storageCalls),
  ).toEqual(['cut', 'paste']);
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
      const verb = windows ? 'Move to Recycle Bin' : 'Move to Trash';
      await expect(page.getByText('Review · ' + verb)).toBeVisible();
      const review = page.getByRole('dialog', { name: 'File operations' });
      await expect(review.getByRole('button', { name: verb })).toBeEnabled();
      await expect(review.getByRole('button', { name: 'Cancel' })).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(review).toBeHidden();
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

test('frosted panels can switch to persistent solid surfaces', async ({ page }) => {
  const sidebar = page.locator('.navigation-sidebar');
  const frosted = () =>
    sidebar.evaluate(
      (el) =>
        getComputedStyle(el).getPropertyValue('backdrop-filter') ||
        getComputedStyle(el).getPropertyValue('-webkit-backdrop-filter'),
    );
  const reduced = await page.evaluate(() =>
    [
      '(prefers-reduced-transparency: reduce)',
      '(prefers-contrast: more)',
      '(forced-colors: active)',
    ].some((query) => matchMedia(query).matches),
  );
  const effectsSupported = await page.evaluate(
    () =>
      CSS.supports('color', 'light-dark(black, white)') &&
      (CSS.supports('backdrop-filter', 'blur(1px)') ||
        CSS.supports('-webkit-backdrop-filter', 'blur(1px)')),
  );
  if (!reduced && effectsSupported) {
    await expect.poll(frosted).toContain('blur');
    const root = page.locator('html');
    const shell = page.locator('.app-shell');
    await expect(root).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(shell).toHaveCSS('background-image', 'none');
    // WebKit serializes color-mix as color(srgb … / alpha) and legacy colors as rgba().
    await expect(shell).toHaveCSS(
      'background-color',
      /^(?:rgba\(.+, |color\(srgb .+ \/ )0\.\d*[1-9]\d*\)$/,
    );
    await expect(page.locator('.file-canvas').first()).toHaveCSS('background-color', /^rgb\(/);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('.navigation-cluster')).toHaveCSS('transition-duration', '0s');
    await page.emulateMedia({ contrast: 'more' });
    await expect(root).toHaveCSS('background-color', /^rgb\(/);
    await expect.poll(frosted).toBe('none');
    await page.emulateMedia({ contrast: 'no-preference' });
    await expect.poll(frosted).toContain('blur');
  }
  await page.getByRole('button', { name: 'Edit local profile' }).click();
  await expect(page.getByLabel('Window style').locator('option:checked')).toHaveText(
    'Liquid Glass-inspired',
  );
  await page.getByLabel('Window style').selectOption('frosted');
  const shell = page.locator('.app-shell');
  await expect(shell).toHaveAttribute('data-material-preference', 'frosted');
  if (!reduced && effectsSupported) {
    await expect(shell).toHaveAttribute('data-material', 'frosted');
    await expect.poll(frosted).toContain('blur');
    await page.getByLabel('Reduce transparency').check();
    await expect(shell).toHaveAttribute('data-material', 'solid');
    await expect(shell).toHaveAttribute('data-material-preference', 'frosted');
    await page.getByLabel('Reduce transparency').uncheck();
    await expect(shell).toHaveAttribute('data-material', 'frosted');
  }
  await page.getByLabel('Window style').selectOption('system');
  await expect(shell).toHaveAttribute('data-material-preference', 'system');
  await page.getByLabel('Window style').selectOption('solid');
  await page.reload();
  await expect(page.locator('.app-shell')).toHaveAttribute('data-material', 'solid');
  await expect.poll(frosted).toBe('none');
});

test('local profile and narrow panels preserve saved preferences', async ({ page }) => {
  await page.getByRole('button', { name: 'Edit local profile' }).click();
  await page.getByRole('button', { name: 'Use milo avatar' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Edit local profile' }).click();
  await expect(page.getByRole('button', { name: 'Use milo avatar' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page
    .locator('.profile-settings')
    .screenshot({ path: test.info().outputPath('avatars.png'), scale: 'css' });
  await page.getByLabel('Display name').fill('Robin Lake');
  await page.getByRole('button', { name: 'Use initials avatar' }).click();
  await page.reload();
  const profile = page.getByRole('button', { name: 'Edit local profile' });
  await expect(profile).toContainText('Robin Lake');
  await expect(profile).toContainText('RL');
  await page.setViewportSize({ width: 640, height: 480 });
  const sidebar = page.getByRole('complementary', { name: 'Navigation sidebar' });
  const inspector = page.getByRole('complementary', { name: 'Preview and properties' });
  await expect(sidebar).toHaveCount(0);
  await expect(inspector).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Settings', exact: true })).toBeInViewport();
  const mod = await page.evaluate(() =>
    navigator.platform.startsWith('Mac') ? 'Meta' : 'Control',
  );
  await page.keyboard.press(mod + '+b');
  await expect(sidebar).toBeVisible();
  await page.getByRole('button', { name: 'Toggle preview' }).click();
  await expect(inspector).toBeInViewport();
  await expect(sidebar).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(inspector).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath('small.png') });
  await page.setViewportSize({ width: 1100, height: 760 });
  await expect(sidebar).toBeInViewport();
  await expect(inspector).toBeInViewport();
});

for (const windows of [false, true]) {
  test(
    (windows ? 'Windows actions' : 'macOS') + ' folder artwork, marks and selection',
    async ({ page }) => {
      await page.setViewportSize({ width: 1200, height: 780 });
      await page.getByLabel('Appearance', { exact: true }).selectOption(windows ? 'dark' : 'light');
      await page.getByLabel('View mode').selectOption('grid');
      await expect(page.getByLabel('View mode')).toHaveValue('grid');
      const grid = page.getByRole('grid', { name: 'Files' });
      const first = grid.locator('[data-file-index="0"]');
      const folder = first.locator('.flat-folder');
      await expect(folder).toBeVisible();
      await expect(folder).toHaveAttribute('data-mark', 'plain');
      const face = folder.locator('rect').last();
      const box = await folder.boundingBox();
      await expect(face).toHaveCSS('fill', windows ? 'rgb(66, 105, 223)' : 'rgb(255, 208, 116)');
      await expect(grid.locator('.folder-initial')).toHaveCount(0);
      await expect(grid.locator('.file-art img')).toHaveCount(12);
      const sources = await grid
        .locator('.file-art img')
        .evaluateAll((images) => images.map((img) => img.getAttribute('src')));
      expect(new Set(sources).size).toBe(12);
      await first.click();
      await expect(page.getByLabel('Folder icon')).toHaveValue('plain');
      await page.getByLabel('Folder icon').selectOption('initial');
      await expect(first.locator('.folder-initial')).toHaveText('E');
      await page.getByLabel('Folder icon').selectOption('plain');
      await expect(first.locator('.folder-initial')).toHaveCount(0);
      await page.getByLabel('Folder icon').selectOption('photos');
      await expect(first.locator('.folder-art .ui-icon')).toBeVisible();
      await page.getByLabel('Folder icon').selectOption('edits');
      await expect(folder).toHaveAttribute('data-mark', 'edits');
      await expect(grid.locator('.art-pdf img').first()).toBeVisible();
      await expect(grid.locator('.art-xmp img').first()).toBeVisible();
      await expect(page.locator('.preview .flat-folder')).toHaveAttribute('data-mark', 'edits');
      await expect(grid.locator('[data-file-index="15"] .thumbnail-name')).toBeInViewport({
        ratio: 1,
      });
      await page.screenshot({ path: test.info().outputPath('grid.png'), scale: 'css' });
      const appearance = page.getByLabel('Appearance', { exact: true });
      await appearance.selectOption(windows ? 'light' : 'dark');
      await expect(face).toHaveCSS('fill', windows ? 'rgb(255, 208, 116)' : 'rgb(66, 105, 223)');
      expect(await folder.boundingBox()).toEqual(box);
      await page.screenshot({ path: test.info().outputPath('alternate.png'), scale: 'css' });
      await appearance.selectOption(windows ? 'dark' : 'light');
      await grid.press('Shift+ArrowRight');
      await expect(page.locator('.preview')).toContainText('2 items selected');
      await page.getByRole('button', { name: 'More folder options' }).click();
      await page.getByRole('button', { name: 'Select all', exact: true }).click();
      await expect(page.locator('.preview')).toContainText('16 items selected');
      await page.keyboard.press('Escape');
      await page.reload();
      await page.getByLabel('View mode').selectOption('details');
      await expect(page.getByLabel('View mode')).toHaveValue('details');
      await first.click();
      await expect(page.getByLabel('Folder icon')).toHaveValue('edits');
      await page.screenshot({ path: test.info().outputPath('list.png'), scale: 'css' });
    },
  );
}

test('gallery movie preview stays above the file grid at narrow and wide widths', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1400, height: 850 });
  await page.getByLabel('View mode').selectOption('gallery');
  const grid = page.getByRole('grid', { name: 'Files' });
  await grid.locator('[data-file-index="0"]').click();
  const header = page.locator('.explorer-gallery-preview');
  const quick = header.getByRole('button', { name: 'Quick preview' });
  await expect(header.locator('.art-video img')).toBeVisible();
  for (const width of [1400, 640]) {
    await page.setViewportSize({ width, height: width === 640 ? 480 : 850 });
    await expect(quick).toBeInViewport({ ratio: 1 });
    const box = await grid.boundingBox();
    for (const item of [header.locator('strong'), quick, header.locator('.file-art')]) {
      const rect = await item.boundingBox();
      expect(rect!.y + rect!.height).toBeLessThanOrEqual(box!.y);
    }
    await page.screenshot({
      path: test.info().outputPath('movie-' + width + '.png'),
      scale: 'css',
    });
  }
  await quick.click();
  await expect(page.getByRole('dialog', { name: 'Quick preview' })).toBeVisible();
});

test('shared cleanup warning appears once and plan actions follow selection', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Cleanup Review');
  await page.getByRole('button', { name: 'Scan for cleanup' }).click();
  const area = page.getByRole('region', { name: 'Storage recommendations' });
  await expect(area.getByText(/No verified keeper/)).toHaveCount(1);
  await expect(area.getByRole('checkbox')).toHaveCount(16);
  await expect(area.getByRole('checkbox').nth(6)).toBeInViewport();
  await page.screenshot({ path: test.info().outputPath('overview.png') });
  await area.getByRole('checkbox').first().check();
  await expect(area.getByRole('button', { name: 'Preview cleanup plan' })).toBeEnabled();
  await page.getByLabel('Appearance', { exact: true }).selectOption('dark');
  await page.screenshot({ path: test.info().outputPath('selected.png'), animations: 'disabled' });
  await page.setViewportSize({ width: 640, height: 480 });
  await expect(area.getByRole('button', { name: 'Preview cleanup plan' })).toBeInViewport();
  expect(await area.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await area.getByRole('button', { name: 'Clear selection' }).click();
  await expect(area.getByRole('button', { name: 'Preview cleanup plan' })).toHaveCount(0);
});

test('borderless gallery toolbar keeps keyboard focus and native view choices', async ({
  page,
}) => {
  const view = page.getByRole('combobox', { name: 'View mode' });
  const bar = page.locator('.folder-tools');
  await view.selectOption('gallery');
  await expect(bar.locator('.toolbar-choice').first()).toContainText('Gallery');
  await expect(view.locator('option')).toHaveCount(6);
  await page.getByRole('combobox', { name: 'Sort by' }).focus();
  await page.keyboard.press('Shift+Tab');
  await expect(view).toBeFocused();
  await expect(bar.locator('.toolbar-choice').first()).not.toHaveCSS('box-shadow', 'none');
  for (const selector of ['.tab-strip', '.location-row', '.folder-tools']) {
    await expect(page.locator(selector)).toHaveCSS('border-bottom-width', '0px');
  }
  await page.keyboard.press('Tab');
  await expect(page.getByRole('combobox', { name: 'Sort by' })).toBeFocused();
  await page.getByRole('button', { name: 'Refresh', exact: true }).focus();
  await page
    .locator('.shell-center')
    .screenshot({ path: test.info().outputPath('toolbar.png'), animations: 'disabled' });
});

test('profile and settings stay fully visible when navigation needs scrolling', async ({
  page,
}) => {
  for (const height of [760, 480]) {
    await page.setViewportSize({ width: 1100, height });
    for (const density of ['compact', 'comfortable']) {
      await page.getByLabel('Density', { exact: true }).selectOption(density);
      for (const name of ['Edit local profile', 'Settings']) {
        await expect(page.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
      }
      const last = page.getByRole('button', { name: 'Review Queue' });
      await page.getByRole('button', { name: 'Edit local profile' }).focus();
      await page.keyboard.press('Shift+Tab');
      await expect(last).toBeFocused();
      await expect(last).toBeInViewport({ ratio: 0.95 });
    }
  }
});

for (const theme of ['light', 'dark'])
  test(`shell accessibility and view review ${theme}`, async ({ page }, info) => {
    await page.setViewportSize({ width: 1100, height: 760 });
    await page.getByLabel('Appearance', { exact: true }).selectOption(theme);
    const review = async (name: string) => {
      await expect(page.locator('body')).not.toContainText('Something went wrong');
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      const unnamed = await page
        .locator('button:visible')
        .evaluateAll((nodes) =>
          nodes
            .filter(
              (n) =>
                !n.getAttribute('aria-label')?.trim() &&
                !n.getAttribute('aria-labelledby') &&
                !n.textContent?.trim() &&
                !n.getAttribute('title')?.trim(),
            )
            .map((n) => n.outerHTML.slice(0, 180)),
        );
      await page.screenshot({
        path: `artifacts/phase25/${info.project.name}/${theme}-${name}.png`,
        animations: 'disabled',
      });
      expect.soft(unnamed, name).toEqual([]);
    };
    const view = page.getByRole('combobox', { name: 'View mode' });
    for (const mode of ['details', 'list', 'grid', 'compact', 'columns', 'gallery']) {
      await view.selectOption(mode);
      await expect(view).toHaveValue(mode);
      await expect(page.locator('[data-file-index]').first()).toBeVisible();
      await review(mode);
    }
    const nav = page.getByRole('navigation', { name: 'Workspaces' });
    for (const name of [
      'Gallery',
      'Photography',
      'Search',
      'Storage',
      'Duplicates',
      'Activity',
      'Settings',
    ]) {
      const button = nav.getByRole('button', { name, exact: true });
      await button.click();
      await expect(button).toHaveAttribute('aria-current', 'page');
      await expect(page.getByText('Loading workspace…', { exact: true })).toHaveCount(0);
      await review(name);
    }
  });

test('sidebar pointer reorder persists and supports keyboard reversal', async ({ page }) => {
  const items = page.locator('[data-favorite]');
  const home = page.locator('[data-favorite="Home"]');
  const target = page.locator('[data-favorite="Desktop"]');
  await expect(items.first()).toHaveText('Home');
  await home.dragTo(target);
  await expect(items.first()).toHaveText('Desktop');
  await expect(page.locator('.reorder-feedback')).toContainText('Home at position 2');
  await page.reload();
  await expect(items.first()).toHaveText('Desktop');
  await home.focus();
  await page.keyboard.press('Alt+ArrowUp');
  await expect(items.first()).toHaveText('Home');
  await expect(home).toBeFocused();
});

test('long breadcrumb folder artwork preserves full ancestors and visible segments', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 640 });
  const nav = page.getByRole('navigation', { name: 'Breadcrumbs' });
  await expect(nav.getByRole('combobox', { name: 'Earlier folders' })).toBeVisible();
  await expect(nav.locator('button').last()).toHaveAttribute('title', /Trip\/Japan$/);
  for (const width of [1000, 1350, 875]) {
    await page.setViewportSize({ width, height: 640 });
    await expect
      .poll(() =>
        nav.evaluate((node) => {
          const rect = node.getBoundingClientRect();
          return Array.from(node.querySelectorAll('button')).every((button) => {
            const box = button.getBoundingClientRect();
            return (
              getComputedStyle(button).visibility === 'hidden' ||
              (box.left >= rect.left - 1 && box.right <= rect.right + 1)
            );
          });
        }),
      )
      .toBe(true);
  }
});

test('split geometry and focus survive a workspace and tab switch', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'Dual pane', exact: true }).click();
  const handle = page.getByRole('separator', { name: 'Resize split panes' });
  await handle.focus();
  await page.keyboard.press('ArrowRight');
  await expect(handle).toHaveAttribute('aria-valuenow', '55');
  await page.locator('.native-directory').nth(1).getByRole('grid', { name: 'Files' }).focus();
  await expect(page.locator('.native-directory').nth(1)).toHaveAttribute('data-active', 'true');
  await page.getByRole('button', { name: 'New tab' }).click();
  await expect(handle).toHaveCount(0);
  await page.getByRole('tab').first().click();
  await expect(handle).toHaveAttribute('aria-valuenow', '55');
  await expect(page.locator('.native-directory').nth(1)).toHaveAttribute('data-active', 'true');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('tablist', { name: 'Locations' })).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Navigation toolbar' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Explorer', exact: true }).click();
  await expect(handle).toHaveAttribute('aria-valuenow', '55');
  await page.setViewportSize({ width: 640, height: 480 });
  await expect(handle).toHaveAttribute('aria-orientation', 'horizontal');
  await handle.focus();
  await page.keyboard.press('ArrowDown');
  await expect(handle).toHaveAttribute('aria-valuenow', '60');
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(handle).toHaveAttribute('aria-orientation', 'vertical');
  await expect(handle).toHaveAttribute('aria-valuenow', '60');
});

test('settings search and confirmed resets remain scoped at narrow widths', async ({ page }) => {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Search settings' }).fill('hidden files');
  await expect(page.getByRole('heading', { name: 'Search results' })).toBeVisible();
  const hidden = page.getByLabel('Show hidden files');
  await hidden.check();
  const reset = page.getByRole('button', { name: 'Reset Explorer & Gallery' });
  await reset.click();
  const dialog = page.getByRole('dialog', { name: 'Restore defaults?' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(hidden).toBeChecked();
  await page.setViewportSize({ width: 900, height: 640 });
  await reset.click();
  await dialog.getByRole('button', { name: 'Restore defaults' }).click();
  await expect(hidden).not.toBeChecked();
  await page.getByRole('searchbox', { name: 'Search settings' }).fill('not a real setting');
  await expect(hidden).toHaveCount(0);
});

test('workspace navigation stays on the left when collapsed and expanded', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole('button', { name: 'Toggle sidebar' }).click();
  const nav = page.getByRole('navigation', { name: 'Workspaces' });
  await expect(nav).toHaveClass('workspace-rail');
  const bounds = (await nav.boundingBox())!;
  expect(bounds.width).toBeLessThan(65);
  expect(bounds.height).toBeGreaterThan(bounds.width);
  await nav.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByLabel('Top menu visibility')).toHaveCount(0);
  await nav.getByRole('button', { name: 'Explorer', exact: true }).click();
  await page.getByRole('button', { name: 'Toggle sidebar' }).click();
  await expect(page.getByRole('complementary', { name: 'Navigation sidebar' })).toBeVisible();
  await nav.getByRole('button', { name: 'Storage', exact: true }).click();
  await nav.getByRole('button', { name: 'Large Files', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Large Files', exact: true })).toBeVisible();
});

test('Storage overview is read-only and section navigation works through the narrow sidebar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 640 });
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Storage Overview' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Volume capacity' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Scan for cleanup' })).toHaveCount(0);
  await expect(page.getByLabel('Storage view', { exact: true })).toHaveCount(0);
  await openStorageSection(page, 'Cleanup Review');
  await expect(page.getByRole('region', { name: 'Cleanup review', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Scan for cleanup' })).toBeVisible();
  await expect(page.getByLabel('Disk analysis scope')).toHaveCount(0);
  await openStorageSection(page, 'Storage Overview');
  await expect(page.getByRole('button', { name: 'Open Duplicate Files' })).toBeVisible();
  await page.getByRole('button', { name: 'Open Duplicate Files' }).click();
  await expect(page.getByRole('region', { name: 'Duplicate detection' })).toBeVisible();
  await expect(page.getByLabel('Disk analysis scope')).toHaveCount(0);
  expect(
    await page.locator('.storage-content').evaluate((node) => node.scrollWidth <= node.clientWidth),
  ).toBe(true);
});

test('Photography drive selector is available without leaving Photography', async ({ page }) => {
  await page.getByRole('button', { name: 'Photography', exact: true }).click();
  const photo = page.getByRole('region', { name: 'Photo browser' });
  const drives = photo.getByRole('combobox', { name: 'Mounted drives' });
  await expect(drives).toBeEnabled();
  const target = await drives.locator('option').nth(1).getAttribute('value');
  await drives.selectOption(target!);
  await expect(photo).toBeVisible();
  await expect(page.getByRole('button', { name: 'Photography', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await photo.getByRole('button', { name: 'Refresh mounted drives' }).click();
  await expect(drives).toBeEnabled();
});

test('Storage duplicate detection retains the Storage view and independent scan scope', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Analyze folder', exact: true }).click();
  await openStorageSection(page, 'Duplicate Files');
  const duplicates = page.getByRole('region', { name: 'Duplicate detection' });
  await expect(duplicates).toBeVisible();
  await expect(duplicates.getByRole('button', { name: 'Scan folder' })).toBeEnabled();
  await expect(page.getByLabel('Disk analysis scope')).toHaveCount(0);
  await openStorageSection(page, 'Large Files');
  await expect(page.getByRole('region', { name: 'Storage files' })).toBeVisible();
  await expect(page.getByLabel('Disk analysis scope')).toBeVisible();
  await openStorageSection(page, 'Review Queue');
  await expect(page.getByRole('region', { name: 'Queued references' })).toBeVisible();
  await expect(page.getByLabel('Disk analysis scope')).toHaveCount(0);
  await openStorageSection(page, 'Exclusions and Protected Files');
  await expect(page.getByRole('textbox', { name: /Additional file/ })).toBeVisible();
});

test('folder and layout popups stay opaque above gallery tiles and dismiss correctly', async ({
  page,
}) => {
  await page.evaluate(() => localStorage.setItem('explorer.material.v1', JSON.stringify('glass')));
  await page.reload();
  await page.setViewportSize({ width: 1024, height: 600 });
  await page.getByLabel('View mode').selectOption('gallery');
  const folder = page.locator('.folder-options');
  const layout = page.locator('.layout-menu');
  for (const theme of ['light', 'dark']) {
    await page.getByLabel('Appearance', { exact: true }).selectOption(theme);
    await page.getByRole('button', { name: 'More folder options' }).click();
    await expect(folder).toBeVisible();
    expect(
      await folder.evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        const hit = document.elementFromPoint(bounds.left + 12, bounds.top + 12);
        const style = getComputedStyle(element);
        return {
          topLayer: element.matches(':popover-open'),
          opaque: /^rgb\(/.test(style.backgroundColor),
          hit: hit === element || element.contains(hit),
          fits:
            bounds.left >= 0 &&
            bounds.top >= 0 &&
            bounds.right <= innerWidth &&
            bounds.bottom <= innerHeight,
        };
      }),
    ).toEqual({ topLayer: true, opaque: true, hit: true, fits: true });
    await page.getByRole('button', { name: 'Layouts', exact: true }).click();
    await expect(folder).toBeHidden();
    await expect(layout).toBeVisible();
    await expect(layout).toHaveCSS(
      'background-color',
      theme === 'dark' ? 'rgb(36, 36, 41)' : 'rgb(255, 255, 255)',
    );
    await page.keyboard.press('Escape');
    await expect(layout).toBeHidden();
  }
});

test('file context actions preserve multi-selection and support keyboard invocation', async ({
  page,
}) => {
  const grid = page.getByRole('grid', { name: 'Files' });
  const first = grid.locator('[data-file-index="0"]');
  const second = grid.locator('[data-file-index="1"]');
  await first.click();
  await second.click({ modifiers: ['Shift'] });
  await first.click({ button: 'right' });
  const menu = page.getByRole('menu', { name: 'File actions' });
  await expect(menu).toBeVisible();
  await expect(first).toHaveAttribute('aria-selected', 'true');
  await expect(second).toHaveAttribute('aria-selected', 'true');
  await expect(menu.getByRole('menuitem', { name: 'Copy selected' })).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'Rename…' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await second.click();
  await grid.press('Shift+F10');
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'Quick preview' })).toBeVisible();
  await page.keyboard.press('End');
  await expect(menu.getByRole('menuitem').last()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
});

test('archive browser create dialog fits a narrow window with advanced limits open', async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 540 });
  const dialog = page.getByRole('dialog', { name: 'Archives' });
  for (const theme of ['light', 'dark']) {
    await page.getByLabel('Appearance', { exact: true }).selectOption(theme);
    await page.locator('[data-file-index="0"]').first().click();
    await page.getByRole('button', { name: 'Archives', exact: true }).click();
    await dialog.getByRole('button', { name: 'Create', exact: true }).click();
    const advanced = dialog.locator('.archive-advanced');
    if ((await advanced.getAttribute('open')) === null) await advanced.locator('summary').click();
    await expect(dialog.getByLabel('Entries')).toBeVisible();
    const result = await dialog.evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      return (
        bounds.left >= 0 &&
        bounds.top >= 0 &&
        bounds.right <= innerWidth &&
        bounds.bottom <= innerHeight &&
        element.scrollWidth <= element.clientWidth + 1
      );
    });
    expect(result).toBe(true);
    await expect(dialog.getByRole('button', { name: 'Create archive' })).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  }
});

for (const theme of ['light', 'dark']) {
  test(`file operations groups remain usable in a narrow modal ${theme}`, async ({ page }) => {
    // The status bar collapses its appearance picker on narrow windows.
    await page.getByLabel('Appearance', { exact: true }).selectOption(theme);
    await page.setViewportSize({ width: 800, height: 500 });
    await page.locator('[data-file-index="0"]').first().click();
    await page.getByRole('button', { name: 'File operations', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'File operations' });
    await expect(dialog.getByRole('region', { name: 'Create' })).toBeVisible();
    await expect(dialog.locator('.operation-action-grid button svg')).toHaveCount(10);
    const geometry = await dialog.evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      return {
        fits:
          bounds.left >= 0 &&
          bounds.top >= 0 &&
          bounds.right <= innerWidth &&
          bounds.bottom <= innerHeight,
        modal: element.matches(':modal'),
        background: getComputedStyle(element).backgroundColor,
        horizontalOverflow: element.scrollWidth > element.clientWidth,
      };
    });
    expect(geometry.fits).toBe(true);
    expect(geometry.modal).toBe(true);
    expect(geometry.background).not.toMatch(/transparent|rgba\(/);
    expect(geometry.horizontalOverflow).toBe(false);
    await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeInViewport();
    const remove = dialog.getByRole('region', { name: 'Remove' });
    await remove.getByRole('button', { name: 'Delete permanently' }).scrollIntoViewIfNeeded();
    await remove.getByRole('button', { name: 'Delete permanently' }).click();
    await expect(dialog.getByRole('button', { name: 'Permanently delete' })).toBeDisabled();
    await expect(dialog.getByRole('button', { name: 'Cancel', exact: true })).toBeInViewport();
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(dialog).toBeHidden();
  });
}

test('context menu fits the gallery edge and selected file actions offer a second entry point', async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 500 });
  await page.getByLabel('View mode').selectOption('gallery');
  const tile = page.locator('[data-file-index="0"]').first();
  await tile.click({ button: 'right' });
  const menu = page.getByRole('menu', { name: 'File actions' });
  await expect(menu).toBeVisible();
  expect(
    await menu.evaluate((node) => {
      const b = node.getBoundingClientRect();
      const hit = document.elementFromPoint(b.left + 12, b.top + 12);
      return (
        b.left >= 0 &&
        b.top >= 0 &&
        b.right <= innerWidth &&
        b.bottom <= innerHeight &&
        (node === hit || node.contains(hit))
      );
    }),
  ).toBe(true);
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await page.getByRole('button', { name: 'Selected file actions' }).click();
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'Copy selected' })).toBeVisible();
  await page.keyboard.press('Escape');
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`${colorScheme} glass tints the monitor backdrop while keeping data surfaces opaque`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator('.file-canvas').first()).toHaveCSS('background-color', /^rgb\(/);
    await page.getByRole('button', { name: 'System Monitor', exact: true }).click();
    const monitor = page.getByRole('region', { name: 'System monitor' });
    const content = page.locator('main#content');
    await expect(monitor.locator('.monitor-card').first()).toHaveCSS('background-color', /^rgb\(/);
    await expect(monitor.locator('.ui-chart-plot').first()).toHaveCSS('background-color', /^rgb\(/);
    if ((await page.locator('.app-shell').getAttribute('data-material')) === 'glass') {
      await expect(content).toHaveCSS('background-color', /^rgba\(.+, 0\.\d+\)$/);
      await expect(monitor).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      // Simulate the native window material behind the transparent webview.
      await page.addStyleTag({
        content: 'body { background: linear-gradient(145deg, #254138, #697275 45%, #fbe9d3) }',
      });
      await page.mouse.move(0, 0);
      await page.screenshot({
        path: test.info().outputPath(`monitor-${colorScheme}.png`),
        scale: 'css',
        animations: 'disabled',
      });
      await page.emulateMedia({ colorScheme, contrast: 'more' });
    }
    await expect(monitor).toHaveCSS('background-color', /^rgb\(/);
  });
}

test('application inventory and system monitor expose real-shaped read-only fixture data', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 650 });
  await page.getByRole('button', { name: 'Applications', exact: true }).click();
  const apps = page.getByRole('region', { name: 'Applications inventory' });
  await expect(apps.getByText('Fixture Editor', { exact: true })).toBeVisible();
  await apps.getByRole('button', { name: /Fixture Editor/ }).click();
  await apps.getByRole('button', { name: 'Measure bundle size' }).click();
  await expect(apps.getByText('12 MB', { exact: true })).toBeVisible();
  await apps.getByRole('button', { name: 'Check activity' }).click();
  await expect(apps.getByRole('img', { name: /Application CPU history/ })).toBeVisible();
  await expect(apps.getByRole('img', { name: /Application resident RAM history/ })).toBeVisible();
  await apps.getByRole('radio', { name: 'Processes' }).check();
  await expect(apps.getByText('Fixture helper')).toBeVisible();
  await expect(apps.getByText('Other process')).toHaveCount(0);
  await apps.getByRole('checkbox', { name: 'Observed only' }).check();
  await apps.getByRole('combobox', { name: 'Sort applications by' }).selectOption('residentBytes');
  await apps.getByRole('button', { name: 'Start live' }).click();
  await expect(apps.getByRole('button', { name: 'Pause live' })).toBeEnabled();
  await apps.getByRole('button', { name: 'Pause live' }).click();
  expect(await apps.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  await page.getByRole('button', { name: 'System Monitor', exact: true }).click();
  const monitor = page.getByRole('region', { name: 'System monitor' });
  await expect(monitor.getByText('18.5%', { exact: true })).toBeVisible();
  await expect(monitor.getByText('16 GB', { exact: true })).toBeVisible();
  await expect(monitor.getByRole('img', { name: /CPU utilization history/ })).toBeVisible();
  await expect(
    monitor.getByRole('img', { name: /Network interface throughput history/ }),
  ).toBeVisible();
  await expect(monitor.getByRole('img', { name: /Battery charge history/ })).toBeVisible();
  await expect(monitor.getByText('Plugged in · Not charging')).toBeVisible();
  await expect(monitor.getByRole('img', { name: /GPU driver utilization history/ })).toBeVisible();
  await monitor.getByText('Resource details', { exact: false }).click();
  await expect(monitor.getByRole('progressbar', { name: 'Core 2 utilization' })).toBeVisible();
  await expect(monitor.getByRole('combobox', { name: 'Select disk device' })).toHaveValue('a');
  await expect(
    monitor.getByRole('img', { name: /disk0 physical disk throughput history/ }),
  ).toBeVisible();
  const activity = monitor.getByRole('region', { name: 'Process activity' });
  await expect(activity.getByText('Fixture helper')).toBeVisible();
  await activity.getByRole('button', { name: /Inspect Fixture helper/ }).click();
  const details = monitor.getByRole('complementary', { name: 'Process details' });
  await expect(details.getByRole('img', { name: /Selected process CPU history/ })).toBeVisible();
  await expect(details.getByRole('img', { name: /Selected process RAM history/ })).toBeVisible();
  await monitor.getByRole('checkbox', { name: 'Matched apps only' }).check();
  await expect(activity.getByText('Other process')).toHaveCount(0);
  await monitor.getByRole('button', { name: 'Pause' }).click();
  await expect(monitor.getByText('Sampling paused')).toBeVisible();
  expect(await monitor.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  await page.setViewportSize({ width: 800, height: 600 });
  expect(await monitor.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
});

test('macOS motion and material samples respect accessibility and persist independently', async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' }),
  );
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload();
  const shell = page.locator('.app-shell');
  const row = page.locator('.file-detail-row:not([aria-selected="true"])').first();
  await expect(shell).toHaveAttribute('data-mac-motion', 'system');
  await expect(row).toHaveCSS('transition-duration', '0.08s');
  await page.evaluate(() => document.documentElement.setAttribute('data-hold-directory', ''));
  const refresh = page.getByRole('button', { name: 'Refresh', exact: true });
  await refresh.hover();
  await page.mouse.down();
  await expect(refresh).toHaveCSS('scale', '0.96');
  await page.mouse.up();
  const reading = page.getByText('Reading directory…');
  await expect(reading).toBeVisible();
  await expect
    .poll(() => reading.evaluate((el) => getComputedStyle(el, '::before').animationName))
    .toContain('mac-spin');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect
    .poll(() => reading.evaluate((el) => getComputedStyle(el, '::before').animationName))
    .toBe('none');
  await page.evaluate(() => {
    document.documentElement.removeAttribute('data-hold-directory');
    document.dispatchEvent(new Event('resume-directory'));
  });
  await expect(reading).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const originalBackground = await row.evaluate((el) => getComputedStyle(el).backgroundColor);
  await row.hover();
  await expect(row).not.toHaveCSS('background-color', originalBackground);
  const view = page.getByRole('combobox', { name: 'View mode', exact: true });
  await view.selectOption('grid');
  await expect(page.locator('.explorer-grid')).toHaveCSS('animation-name', 'mac-fade');
  await view.selectOption('details');
  await expect(page.locator('.explorer-details')).toHaveCSS('animation-name', 'mac-enter');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(row).toHaveCSS('transition-duration', '0s');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByRole('button', { name: 'Edit local profile' }).click();
  const samples = page.getByRole('group', { name: 'Surface previews' });
  await samples.getByRole('button', { name: 'Frosted' }).click();
  await expect(page.getByLabel('Window style')).toHaveValue('frosted');
  await expect(samples.getByRole('button', { name: 'Frosted' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await samples.scrollIntoViewIfNeeded();
  await page.screenshot({
    path: test.info().outputPath('mac-appearance.png'),
    animations: 'disabled',
    scale: 'css',
  });
  await page.getByLabel('Reduce motion').check();
  await expect(shell).toHaveAttribute('data-mac-motion', 'reduced');
  await page.reload();
  await expect(shell).toHaveAttribute('data-material-preference', 'frosted');
  await expect(shell).toHaveAttribute('data-mac-motion', 'reduced');
  await expect(page.locator('.navigation-sidebar')).toHaveCSS('animation-name', 'none');
});

test('macOS layout preserves focus across the filmstrip, split panes and palette changes', async ({
  page,
}, info) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' }),
  );
  await page.setViewportSize({ width: 1380, height: 895 });
  await page.reload();
  const capture = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.png'), animations: 'disabled', scale: 'css' });
  const views = page.getByRole('group', { name: 'Quick views' });
  const grid = page.getByRole('grid', { name: 'Files' });
  await grid.locator('[data-file-index="1"]').click();
  await views.getByRole('button', { name: 'Show gallery view' }).click();
  await expect(grid).toHaveAttribute('data-filmstrip', 'true');
  await grid.focus();
  await page.keyboard.press('End');
  await expect(grid.locator('[data-file-index="299"]')).toBeInViewport();
  await expect(page.locator('.explorer-gallery-caption')).toContainText('Document 299');
  expect(await grid.locator('[data-file-index]').count()).toBeLessThan(30);
  await capture('filmstrip');
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.explorer-gallery-caption')).toContainText('Document 298');
  await views.getByRole('button', { name: 'Show details view' }).click();
  await expect(grid.locator('[data-file-index="298"]')).toBeInViewport();
  await page.getByRole('button', { name: 'Dual pane', exact: true }).click();
  await expect(grid).toHaveCount(2);
  await capture('dual');
  await page.getByRole('button', { name: 'Dual pane', exact: true }).click();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page
    .getByRole('navigation', { name: 'Settings sections' })
    .getByRole('button', { name: 'Appearance' })
    .click();
  const colors = page.getByRole('group', { name: 'Color theme' });
  await colors.getByRole('button', { name: 'Violet' }).click();
  await expect(page.locator('.app-shell')).toHaveAttribute('data-palette', 'Violet');
  await capture('appearance');
  await page.getByLabel('Window tint').uncheck();
  await page.reload();
  await expect(page.locator('.app-shell')).toHaveAttribute('data-palette', 'Violet');
  await expect(page.locator('.app-shell')).not.toHaveAttribute('data-tint', 'on');
  await page.setViewportSize({ width: 640, height: 480 });
  await expect(page.getByLabel('View mode')).toBeVisible();
});

test('macOS header leaves room for paths and keeps search usable when resized', async ({
  page,
}, info) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' }),
  );
  await page.setViewportSize({ width: 1200, height: 780 });
  await page.reload();
  const header = page.locator('.directory-header');
  const search = header.locator('.ui-search input');
  await header.getByRole('button', { name: 'Show grid view' }).click();
  await expect(page.locator('.directory-pagination input[type=range]')).toBeInViewport();
  expect((await page.locator('.file-canvas').first().boundingBox())!.y).toBeLessThan(100);
  for (const width of [1440, 1200, 1130, 1100, 1040, 960, 800, 640]) {
    await page.setViewportSize({ width, height: 780 });
    await search.click();
    await expect(search).toBeFocused();
    const geometry = await header.evaluate((el) => {
      const box = (selector: string) => el.querySelector(selector)!.getBoundingClientRect();
      return {
        width: el.clientWidth,
        overflow: el.scrollWidth - el.clientWidth,
        path: box('.explorer-address').width,
        input: box('.ui-search input').width,
        height: el.clientHeight,
      };
    });
    expect(geometry.overflow).toBeLessThanOrEqual(1);
    expect(geometry.path).toBeGreaterThan(85);
    expect(geometry.input).toBeGreaterThan(75);
    if (geometry.width >= 725) expect(geometry.height).toBeLessThan(55);
    if (width === 640 || width === 1200)
      await page.screenshot({
        path: info.outputPath('search-' + width + '.png'),
        scale: 'css',
        animations: 'disabled',
      });
    await search.blur();
  }
  await page.setViewportSize({ width: 1200, height: 780 });
  const shell = page.locator('.app-shell');
  const sidebar = page.locator('.navigation-sidebar');
  if ((await shell.getAttribute('data-material')) === 'glass') {
    await page.addStyleTag({
      content: 'body { background: linear-gradient(135deg, #8dc6ff, #fba297) }',
    });
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      await expect(sidebar).toHaveCSS('opacity', '1');
      await expect(page.locator('.file-canvas').first()).toHaveCSS('background-color', /^rgb\(/);
      await page.screenshot({
        path: info.outputPath('glass-' + colorScheme + '.png'),
        scale: 'css',
        animations: 'disabled',
      });
    }
    await page.emulateMedia({ contrast: 'more' });
    await expect(shell).toHaveAttribute('data-material', 'solid');
    await expect(sidebar).toHaveCSS('background-color', /^rgb\(/);
  }
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`macOS controls distinguish focus, selection and popup actions in ${colorScheme}`, async ({
    page,
  }, info) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'platform', { value: 'MacIntel' });
      localStorage.setItem('explorer.mac-palette.v1', JSON.stringify('Violet'));
    });
    await page.setViewportSize({ width: 1280, height: 810 });
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.reload();
    const capture = (name: string) =>
      page.screenshot({
        path: info.outputPath(name + '-' + colorScheme + '.png'),
        scale: 'css',
        animations: 'disabled',
      });
    const grid = page.getByRole('grid', { name: 'Files' });
    const item = (i: number) => grid.locator('[data-file-index="' + i + '"]');
    const back = page.getByRole('button', { name: 'Back', exact: true });
    await expect(back).toBeDisabled();
    await item(1).click();
    await page.keyboard.press('Shift+ArrowDown');
    await expect(grid.locator('[aria-selected=true]')).toHaveCount(2);
    await expect(item(2)).toHaveCSS('outline-style', 'solid');
    await expect(item(1)).toHaveCSS('outline-style', 'none');
    const selected = await item(1).evaluate((el) => getComputedStyle(el).backgroundColor);
    await item(1).hover();
    await expect(item(1)).toHaveCSS('background-color', selected);
    await capture('selection');
    await item(1).click({ button: 'right' });
    const menu = page.getByRole('menu', { name: 'File actions' });
    await expect(menu).toBeVisible();
    await page.mouse.move(5, 5);
    await page.keyboard.press('ArrowDown');
    const action = menu.getByRole('menuitem').nth(1);
    await expect(action).toBeFocused();
    await expect(action).toHaveCSS('background-color', selected);
    await capture('menu');
    const firstAction = menu.getByRole('menuitem').first();
    await firstAction.hover();
    await expect(firstAction).toBeFocused();
    await expect(action).not.toHaveCSS('background-color', selected);
    await page.keyboard.press('ArrowDown');
    await expect(action).toBeFocused();
    await expect(firstAction).not.toHaveCSS('background-color', selected);
    await page.keyboard.press('Escape');
    await expect(grid).toBeFocused();
    const sort = page.getByRole('combobox', { name: 'Sort by' });
    await sort.focus();
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByLabel('View mode')).toBeFocused();
    await expect(page.locator('.toolbar-choice').first()).toHaveCSS('outline-width', '2px');
    await capture('dropdown');
    const more = page.getByRole('button', { name: 'More folder options' });
    await more.click();
    await expect(page.getByLabel('Recent locations')).toBeVisible();
    await capture('options');
    await page.keyboard.press('Escape');
    await expect(page.getByLabel('Recent locations')).toBeHidden();
    const layouts = page.getByRole('button', { name: 'Layouts', exact: true });
    await layouts.click();
    const preset = page.getByLabel('Layout preset');
    await expect(preset).toHaveCSS('appearance', 'auto');
    await preset.focus();
    await capture('layouts');
    await page.keyboard.press('Escape');
    await expect(preset).toBeHidden();
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page
      .getByRole('navigation', { name: 'Settings sections' })
      .getByRole('button', { name: 'Appearance' })
      .click();
    const tint = page.getByLabel('Window tint');
    await expect(tint).toBeChecked();
    await tint.uncheck();
    await tint.check();
    await expect
      .poll(() => tint.evaluate((el) => getComputedStyle(el, '::after').content))
      .not.toBe('none');
    await capture('controls');
    await page.getByRole('button', { name: 'Reset Appearance' }).click();
    const dialog = page.getByRole('dialog', { name: 'Restore defaults?' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Restore defaults' })).toHaveCSS(
      'background-color',
      selected,
    );
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await capture('dialog');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(tint).toBeChecked();
  });
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`macOS workspace controls expose accessible names and native picker affordances in ${colorScheme}`, async ({
    page,
  }, info) => {
    await page.addInitScript(() =>
      Object.defineProperty(navigator, 'platform', { value: 'MacIntel' }),
    );
    await page.setViewportSize({ width: 1380, height: 880 });
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.reload();
    const nav = page.getByRole('navigation', { name: 'Workspaces' });
    const roles = [
      'button',
      'checkbox',
      'combobox',
      'slider',
      'textbox',
      'searchbox',
      'switch',
      'radio',
      'tab',
    ] as const;
    const failures: string[] = [];
    for (const name of [
      'Explorer',
      'Gallery',
      'Photography',
      'Search',
      'Storage',
      'Duplicates',
      'Applications',
      'System Monitor',
      'Activity',
      'Settings',
    ]) {
      const link = nav.getByRole('button', { name, exact: true });
      await link.click();
      await expect(link).toHaveAttribute('aria-current', 'page');
      await expect(page.locator('.workspace-loading')).toHaveCount(0);
      await expect(page.locator('main')).toBeVisible();
      await page.screenshot({
        path: info.outputPath(name + '-' + colorScheme + '.png'),
        scale: 'css',
        animations: 'disabled',
      });
      if (name === 'Duplicates') {
        const scan = page.getByRole('button', { name: 'Scan folder', exact: true });
        await expect(scan).toBeEnabled();
        await readableButton(scan);
      }
      for (const role of roles) {
        const unnamed = await page
          .getByRole(role, { name: '', exact: true })
          .evaluateAll((nodes) => nodes.map((el) => el.outerHTML.slice(0, 130)));
        for (const control of unnamed) failures.push(name + ' ' + role + ' ' + control);
      }
      const missing = await page
        .locator('select:visible')
        .evaluateAll((nodes) =>
          nodes
            .filter(
              (el) =>
                getComputedStyle(el).appearance === 'none' &&
                !el.closest('.ui-select-control,.toolbar-choice,.hidden-ancestors'),
            )
            .map((el) => el.outerHTML.slice(0, 120)),
        );
      for (const control of missing) failures.push(name + ' picker ' + control);
    }
    expect(failures).toEqual([]);
    const categories = page.getByRole('navigation', { name: 'Settings sections' });
    await categories.getByRole('button', { name: 'Workspace & layouts', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Workspace & layouts' })).toHaveCount(1);
    const slider = page.getByRole('slider', { name: 'Sidebar width' });
    const value = page.locator('.ui-slider:has([aria-label="Sidebar width"]) + output');
    await expect(value).toBeVisible();
    expect(Math.abs((await slider.boundingBox())!.y - (await value.boundingBox())!.y)).toBeLessThan(
      12,
    );
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await expect(value).toHaveText((await slider.inputValue()) + ' px');
    await page.screenshot({
      path: info.outputPath('settings-layouts-' + colorScheme + '.png'),
      scale: 'css',
      animations: 'disabled',
    });
    await categories.getByRole('button', { name: 'Appearance', exact: true }).click();
    const section = page.locator('.desktop-settings-section');
    const original = await section.evaluate((el) => getComputedStyle(el).backgroundColor);
    await page
      .getByRole('group', { name: 'Color theme' })
      .getByRole('button', { name: 'Ocean' })
      .click();
    await expect(section).not.toHaveCSS('background-color', original);
    await page.getByLabel('Window tint').uncheck();
    await expect(section).toHaveCSS('background-color', original);
  });
}

test('macOS keeps the active tab and footer arrows visible with eight tabs', async ({
  page,
}, info) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' }),
  );
  await page.setViewportSize({ width: 1100, height: 760 });
  await page.reload();
  const add = page.getByRole('button', { name: 'New tab', exact: true });
  for (let i = 1; i < 8; i++) await add.click();
  const tabs = page.getByRole('tablist', { name: 'Locations' });
  await expect(tabs.getByRole('tab')).toHaveCount(8);
  const verify = async () => {
    await expect
      .poll(() =>
        tabs.evaluate((bar) => {
          const frame = bar.getBoundingClientRect();
          const entries = Array.from(bar.querySelectorAll('.desktop-tab'));
          return entries.every((tab) => {
            const r = tab.getBoundingClientRect();
            const clipped = r.left < frame.left - 1 || r.right > frame.right + 1;
            const hidden = r.right <= frame.left + 1 || r.left >= frame.right - 1;
            return !clipped || (hidden && tab.getAttribute('data-active') !== 'true');
          });
        }),
      )
      .toBe(true);
  };
  for (const width of [1100, 900, 640, 1440]) {
    await page.setViewportSize({ width, height: 760 });
    await verify();
    if (width === 1100)
      await page.screenshot({
        path: info.outputPath('tabs.png'),
        scale: 'css',
        animations: 'disabled',
      });
  }
  await tabs.getByRole('tab').last().focus();
  await page.keyboard.press('ArrowRight');
  await expect(tabs.getByRole('tab').first()).toBeFocused();
  await verify();
  for (const name of ['Appearance', 'Density'])
    await expect(page.getByLabel(name, { exact: true })).toHaveCSS('padding-right', '20px');
});

test('macOS image workspace keeps the selected photo, caption and histogram aligned', async ({
  page,
}, info) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' }),
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.reload();
  await page.route('**/thumbnail-fixture/*', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320"><rect width="480" height="320" fill="#476675"/></svg>',
    }),
  );
  const files = page.getByRole('grid', { name: 'Files' });
  await files.focus();
  await page.keyboard.press('Home');
  await page.keyboard.press('Space');
  const viewer = page.getByRole('region', { name: 'Image viewer' });
  const button = (name: string) => viewer.getByRole('button', { name, exact: true });
  await expect(viewer.locator('.iv-pane:not([hidden]) .iv-base')).toBeVisible();
  await button('Compare').click();
  await button('Info').click();
  const panes = viewer.locator('.iv-pane:not([hidden])');
  await expect(panes).toHaveCount(2);
  const active = viewer.locator('.iv-pane.is-active');
  const current = viewer.locator('.iv-strip [aria-current]');
  const capture = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.png'), scale: 'css', animations: 'disabled' });
  for (const side of ['A', 'B']) {
    await viewer.locator('.iv-strip [data-side="' + side + '"]').click();
    const file = await current.getAttribute('aria-label');
    await expect(active.locator('.iv-side')).toHaveText(side);
    await expect(viewer.locator('header strong')).toHaveText(file!);
    await expect(viewer.locator('.iv-info > strong')).toHaveText(file!);
    await expect(active.locator('.iv-caption b')).toHaveText(file!);
    await expect(viewer.getByRole('img', { name: 'RGB histogram' })).toBeVisible();
    await capture('compare-' + side);
  }
  await page.setViewportSize({ width: 640, height: 480 });
  await expect(button('Sync zoom & pan')).toBeVisible();
  await expect(button('Info')).toBeVisible();
  const panel = viewer.locator('.iv-info');
  const right = await panes.last().boundingBox();
  expect(right!.x + right!.width).toBeLessThanOrEqual((await panel.boundingBox())!.x + 1);
  await expect(current).toBeInViewport({ ratio: 0.98 });
  await capture('compact');
  await button('Info').click();
  await button('Compare').click();
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(panes).toHaveCount(1);
  await expect(viewer.locator('.iv-side')).toHaveCount(0);
  await capture('single');
  await page.keyboard.press('Escape');
  await expect(files).toBeFocused();
});

test('macOS document preview fits search, zoom and properties in compact windows', async ({
  page,
}, info) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' }),
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  await mockPreviewRaster(page);
  await page.reload();
  const grid = page.getByRole('grid', { name: 'Files' });
  await grid.focus();
  await grid.press('Home');
  const inspector = page.getByRole('complementary', { name: 'Preview and properties' });
  await inspector.getByRole('searchbox').fill('needle');
  await expect(inspector.locator('mark')).toHaveCount(1);
  const capture = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.png'), scale: 'css', animations: 'disabled' });
  await capture('inspector');
  await grid.press('Space');
  const modal = page.getByRole('dialog', { name: 'Quick preview' });
  const find = modal.getByRole('searchbox');
  await find.fill('needle');
  await find.press('Shift+Enter');
  await expect(modal.getByText('2 / 2')).toBeVisible();
  const zoom = modal.getByRole('group', { name: 'Zoom' });
  const row = modal.locator('.preview-find');
  expect(Math.abs((await zoom.boundingBox())!.y - (await row.boundingBox())!.y)).toBeLessThan(2);
  await capture('document');
  await page.setViewportSize({ width: 640, height: 480 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await modal.locator('summary').click();
  await expect(modal.getByText('Logical size')).toBeInViewport();
  await expect(modal.locator('mark[aria-current]')).toBeInViewport();
  await expect(modal.getByLabel('Close preview')).toBeInViewport();
  await expect(modal.getByText('Read-only attribute')).toBeInViewport();
  await capture('properties');
  await modal.getByLabel('Next file').click();
  await expect(modal.getByText('Page 1 / 2')).toBeVisible();
  await modal.getByLabel('Next file').click();
  await expect(modal.getByText(/No safe preview/)).toBeVisible();
  await capture('fallback');
});

test('macOS archive browser keeps actions visible and distinguishes preview from extraction', async ({
  page,
}, info) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' }),
  );
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.reload();
  await page.locator('[data-file-index="0"]').first().click();
  await page.getByRole('button', { name: 'Archives', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Archives' });
  const button = (name: string) => dialog.getByRole('button', { name, exact: true });
  const capture = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.png'), scale: 'css', animations: 'disabled' });
  await button('Create').click();
  await dialog.locator('summary').click();
  await capture('create');
  await page.setViewportSize({ width: 640, height: 480 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await dialog.getByLabel('Entries').focus();
  await expect(button('Create archive')).toBeInViewport({ ratio: 1 });
  await expect(button('Close')).toBeInViewport({ ratio: 1 });
  await capture('limits');
  await button('Browse & extract').click();
  await page.evaluate(() => document.documentElement.setAttribute('data-delay-archive', ''));
  await button('Open archive').click();
  await expect(button('Cancel operation')).toBeInViewport({ ratio: 1 });
  await capture('progress');
  await page.evaluate(() => window.dispatchEvent(new Event('resume-archive')));
  await button('folder/').click();
  await button('note.txt').press('Enter');
  await expect(button('note.txt')).toHaveAttribute('aria-current', 'true');
  await expect(button('Extract selected')).toBeDisabled();
  const check = dialog.getByLabel('Select folder/note.txt');
  await check.press('Space');
  await expect(check).toBeChecked();
  await expect(button('Extract selected')).toBeEnabled();
  await expect(button('Extract selected')).toBeInViewport({ ratio: 1 });
  await expect(dialog.getByLabel('New folder')).toBeInViewport({ ratio: 1 });
  await capture('compact');
  await page.setViewportSize({ width: 1024, height: 768 });
  await capture('browse');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('macOS file operations show selection, conflicts and guarded deletion at compact size', async ({
  page,
}, info) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' }),
  );
  await page.setViewportSize({ width: 640, height: 480 });
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.reload();
  await page.locator('[data-file-index="0"]').first().click();
  const open = () => page.getByRole('button', { name: 'File operations', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'File operations' });
  const button = (name: string) => dialog.getByRole('button', { name, exact: true });
  const capture = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.png'), scale: 'css', animations: 'disabled' });
  await open();
  await expect(dialog.locator('.operation-selection')).toContainText('Document 000.txt');
  await expect(button('Delete permanently')).toBeInViewport({ ratio: 1 });
  await capture('operations');
  await button('Rename').click();
  await expect(dialog.getByRole('textbox')).toBeFocused();
  await capture('rename');
  await button('Cancel').click();
  await open();
  await button('Paste').click();
  await expect(button('Copy')).toBeDisabled();
  await dialog.getByRole('combobox').selectOption('rename');
  await dialog.getByLabel('Conflict name').fill('Document 000 copy.txt');
  await expect(button('Copy')).toBeEnabled();
  await capture('conflict');
  await button('Cancel').click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await open();
  await button('Delete permanently').hover();
  await capture('hover');
  await button('Delete permanently').click();
  await expect(button('Cancel')).toBeFocused();
  const execute = button('Permanently delete');
  await expect(execute).toBeDisabled();
  for (const width of [640, 420]) {
    await page.setViewportSize({ width, height: 480 });
    await expect(dialog.locator('.operation-prompt')).toBeInViewport({ ratio: 1 });
    expect(
      await dialog
        .locator('.operation-danger-note')
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
    await capture(width === 640 ? 'review' : 'compact');
  }
  await page.setViewportSize({ width: 640, height: 480 });
  await dialog.getByRole('textbox').fill('DELETE');
  await expect(execute).toBeEnabled();
  await execute.hover();
  await capture('confirm');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('macOS cloud consent and system actions keep details readable at narrow widths', async ({
  page,
}, info) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' }),
  );
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.reload();
  const capture = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.png'), scale: 'css', animations: 'disabled' });
  const dialog = page.getByRole('dialog');
  const close = dialog.getByRole('button', { name: 'Close', exact: true });
  const body = dialog.locator('.item-body');
  const checkWidth = async () =>
    expect(await body.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await page.getByRole('combobox', { name: 'Mounted drives' }).selectOption({ label: 'OneDrive' });
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  const status = page.getByRole('button', { name: 'Storage capabilities' });
  await status.click();
  await expect(dialog.getByText('Read only')).toBeVisible();
  await expect(dialog.locator('dd')).toHaveCount(11);
  await expect(dialog.getByText('8 MB', { exact: true })).toBeVisible();
  await capture('capabilities');
  await page.setViewportSize({ width: 420, height: 420 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await dialog.getByText('Offline access to local files').scrollIntoViewIfNeeded();
  await expect(close).toBeInViewport({ ratio: 1 });
  await expect(dialog.locator('h2')).toBeInViewport({ ratio: 1 });
  await checkWidth();
  await capture('compact');
  await close.click();
  await expect(status).toBeFocused();
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.getByLabel('View mode').selectOption('grid');
  await page.locator('[data-file-index="0"]').first().dblclick();
  await page.setViewportSize({ width: 420, height: 420 });
  const cancel = dialog.getByRole('button', { name: 'Cancel' });
  await expect(cancel).toBeFocused();
  await expect(dialog.getByRole('button', { name: 'Download file' })).toBeInViewport({ ratio: 1 });
  await checkWidth();
  await capture('download');
  await cancel.click();
  expect(
    await page.evaluate(() => (window as unknown as { storageCalls: string[] }).storageCalls),
  ).toEqual([]);
});

test('macOS actions present Finder details and keep Quick Look reachable', async ({
  page,
}, info) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' }),
  );
  await page.setViewportSize({ width: 800, height: 540 });
  await page.reload();
  await page.locator('[data-file-index="0"]').first().click();
  await page.evaluate(() => {
    document.body.dataset.awaitDetails = 'true';
  });
  await page.getByRole('grid', { name: 'Files' }).press('Meta+i');
  const dialog = page.getByRole('dialog', { name: 'System actions' });
  const capture = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.png'), scale: 'css', animations: 'disabled' });
  await expect(dialog.getByRole('status')).toHaveText('Checking system actions…');
  await capture('loading');
  await page.evaluate(() => window.dispatchEvent(new Event('show-details')));
  await expect(dialog.getByText('POSIX mode 0644')).toBeVisible();
  await capture('system');
  await page.setViewportSize({ width: 420, height: 420 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  const look = dialog.getByRole('button', { name: 'Quick Look' });
  await look.focus();
  await expect(look).toBeInViewport();
  await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeInViewport({
    ratio: 1,
  });
  expect(
    await dialog.locator('.item-body').evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
  await capture('finder');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('macOS cleanup keeps preview separate from selection and restores focus after review', async ({
  page,
}, info) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' }),
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.reload();
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Cleanup Review');
  const area = page.getByRole('region', { name: 'Storage recommendations' });
  await area.getByRole('button', { name: 'Scan for cleanup' }).click();
  const check = area.getByRole('checkbox', { name: 'Select work.tmp' });
  const preview = area.getByRole('button', { name: 'Preview work.tmp' });
  const capture = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.png'), scale: 'css', animations: 'disabled' });
  await expect(check).toBeEnabled();
  await expect(area.locator('[data-protected] .cleanup-glyph')).toBeVisible();
  await capture('cleanup');
  await preview.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
  await expect(check).not.toBeChecked();
  await expect(area.locator('[data-previewing]')).toHaveCount(1);
  await capture('preview');
  await page.keyboard.press('Escape');
  await expect(preview).toBeFocused();
  await check.press('Space');
  const plan = area.getByRole('button', { name: 'Preview cleanup plan' });
  await expect(plan).toBeEnabled();
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await capture('selected');
  await plan.press('Enter');
  const cancel = dialog.getByRole('button', { name: 'Cancel' });
  const move = dialog.getByRole('button', { name: 'Move to Trash' });
  await expect(cancel).toBeFocused();
  await expect(move).toBeDisabled();
  await page.setViewportSize({ width: 420, height: 420 });
  await expect(cancel).toBeInViewport({ ratio: 1 });
  await expect(dialog.getByRole('checkbox')).toBeInViewport({ ratio: 1 });
  const details = dialog.getByRole('region', { name: 'Review details' });
  await details.press('End');
  await expect(dialog.getByText('draft contents')).toBeInViewport();
  await expect(move).toBeInViewport({ ratio: 1 });
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await capture('compact');
  await dialog.getByRole('checkbox').check();
  await expect(move).toBeEnabled();
  await page.setViewportSize({ width: 800, height: 600 });
  await capture('review');
  await cancel.click();
  await expect(plan).toBeFocused();
  await expect(check).toBeChecked();
  await expect(page.locator('body')).not.toHaveAttribute('data-cleaned', '1');
});

test('macOS duplicate review preserves focus and locks stale proposals during swaps', async ({
  page,
}, info) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' }),
  );
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.reload();
  await page.getByRole('button', { name: 'Duplicates', exact: true }).click();
  const area = page.getByRole('region', { name: 'Duplicate detection' });
  const button = (name: string) => area.getByRole('button', { name, exact: true });
  const capture = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.png'), scale: 'css', animations: 'disabled' });
  const options = area.locator('summary').first();
  await options.click();
  await capture('options');
  await page.setViewportSize({ width: 420, height: 480 });
  const slider = area.getByRole('slider');
  await slider.scrollIntoViewIfNeeded();
  await expect(slider).toBeInViewport();
  expect(await area.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await capture('options-compact');
  await page.setViewportSize({ width: 1280, height: 850 });
  await options.click();
  await button('Scan folder').click();
  await expect(area.locator('.duplicate-keeper h3')).toHaveText('original.txt');
  await capture('groups');
  await button('Show previews').press('Enter');
  await expect(button('Hide previews')).toBeFocused();
  await expect(area.locator('pre')).toHaveCount(2);
  await capture('compare');
  await page.evaluate(() => {
    document.body.dataset.holdComparison = '1';
  });
  const swap = button('Swap sides');
  const review = button('Review for Trash');
  await swap.press('Enter');
  await expect(area.locator('.duplicate-pair')).toHaveAttribute('aria-busy', 'true');
  await expect(review).toBeDisabled();
  await expect(area.locator('.duplicate-keeper h3')).toHaveText('original.txt');
  await page.evaluate(() => window.dispatchEvent(new Event('finish-comparison')));
  await expect(review).toBeEnabled();
  await expect(swap).toBeFocused();
  await expect(area.locator('.duplicate-keeper h3')).toHaveText('copy.txt');
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 800, height: 600 });
  await review.scrollIntoViewIfNeeded();
  await capture('swapped');
  await review.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await expect(dialog.locator('.duplicate-confirm-row bdi')).toHaveText([
    'copy.txt',
    'original.txt',
  ]);
  await page.setViewportSize({ width: 420, height: 420 });
  await expect(dialog.getByRole('button', { name: 'Move to Trash' })).toBeInViewport({ ratio: 1 });
  await expect(dialog.getByText(/This is the suggested keeper/)).toBeInViewport();
  await capture('confirm');
  await page.keyboard.press('Escape');
  await expect(review).toBeFocused();
  await expect(area.getByText(/Only the file marked/)).toBeVisible();
  await capture('stacked');
  await expect(page.locator('body')).not.toHaveAttribute('data-trashed', 'confirmed');
  expect(await area.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test('macOS disk analyzer links chart hover and keyboard focus to directory shares', async ({
  page,
}, info) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' }),
  );
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.reload();
  await page.getByRole('button', { name: 'Analyze folder', exact: true }).click();
  await page.getByRole('button', { name: 'Analyze current folder' }).click();
  const panel = page.getByRole('region', { name: 'Disk analysis' });
  const capture = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.png'), scale: 'css', animations: 'disabled' });
  const row = panel.locator('.usage-directory-row').filter({ hasText: 'Photographs' });
  const travel = panel.getByRole('button', { name: /Open Travel:/ });
  await travel.focus();
  await expect(row).toHaveAttribute('data-highlighted', 'true');
  await expect(row).toContainText('60.0%');
  await expect(panel.locator('.chart-caption')).toHaveText('Travel');
  await expect(panel.locator('.usage-chart text').first()).toHaveText('300 KB');
  await capture('sunburst');
  await row.hover();
  await expect(panel.getByRole('button', { name: /Open Photographs:/ })).toHaveAttribute(
    'data-highlighted',
    'true',
  );
  await panel.getByRole('button', { name: 'Treemap' }).click();
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  const documents = panel.getByRole('button', { name: /Open Documents:/ });
  await documents.hover();
  await expect(panel.locator('.usage-directory-row[data-highlighted]')).toContainText('Documents');
  await capture('treemap');
  await page.setViewportSize({ width: 800, height: 600 });
  await panel.locator('.analyzer-body').scrollIntoViewIfNeeded();
  await capture('medium');
  await row.press('Enter');
  await expect(panel.locator('.analyzer-focus-path strong')).toHaveText('Photographs');
  await expect(panel.locator('.usage-directory-row')).toContainText('Travel');
  await page.setViewportSize({ width: 420, height: 480 });
  await panel.locator('.usage-chart').scrollIntoViewIfNeeded();
  expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await capture('compact');
  await panel.getByRole('button', { name: 'Parent', exact: true }).click();
  await expect(row).toBeVisible();
});

test('macOS storage rankings keep actions and file evidence reachable in narrow panels', async ({
  page,
}, info) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' }),
  );
  const wide = { width: 1350, height: 850 };
  const narrow = { width: 420, height: 480 };
  await page.setViewportSize(wide);
  await page.reload();
  const capture = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.png'), scale: 'css', animations: 'disabled' });
  await page.getByRole('button', { name: 'Analyze folder', exact: true }).click();
  await page.getByRole('button', { name: 'Analyze current folder' }).click();
  await expect(page.getByRole('region', { name: 'Scan totals' })).toBeVisible();
  await openStorageSection(page, 'Largest Folders');
  await page.getByLabel('Sort folders').selectOption('name');
  await expect(page.getByRole('columnheader', { name: 'Folder', exact: true })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
  await page.getByRole('button', { name: 'Folder size chart', exact: true }).click();
  await capture('folders');
  const table = page.locator('.storage-ranking-table');
  const fits = async () =>
    expect(await table.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await page.setViewportSize(narrow);
  const analyze = page.getByRole('button', { name: 'Analyze Photographs' });
  await analyze.scrollIntoViewIfNeeded();
  await fits();
  await expect(analyze).toBeInViewport({ ratio: 1 });
  await capture('folders-compact');
  await page.setViewportSize(wide);
  await page.getByRole('button', { name: 'Large Files', exact: true }).click();
  const file = table.locator('.storage-file-name').first();
  await file.press('Enter');
  const evidence = page.getByRole('region', { name: 'Usage evidence' });
  await expect(evidence).toBeVisible();
  await expect(file).toHaveAttribute('aria-pressed', 'true');
  await fits();
  await capture('files');
  await evidence.getByRole('button', { name: 'Close evidence' }).click();
  await expect(file).toBeFocused();
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.setViewportSize(narrow);
  await file.scrollIntoViewIfNeeded();
  await fits();
  await expect(table.getByRole('button', { name: 'Add to review' }).first()).toBeInViewport({
    ratio: 1,
  });
  // Spacer rows must not create extra columns when metadata is hidden.
  await expect.poll(() => file.evaluate((el) => el.clientHeight)).toBeLessThan(60);
  await capture('files-compact');
  await file.press('Enter');
  await expect(evidence).toBeFocused();
  await expect(evidence.getByRole('button', { name: 'Close evidence' })).toBeInViewport({
    ratio: 1,
  });
  await capture('evidence');
  await page.keyboard.press('Escape');
  await expect(file).toBeFocused();
  await expect(evidence).toHaveCount(0);
  await page.setViewportSize(wide);
  await page.getByRole('button', { name: 'File size chart', exact: true }).click();
  await page.getByRole('button', { name: 'Inspect Document 299.txt' }).click();
  await expect(file).toHaveAttribute('aria-pressed', 'true');
  await capture('chart');
});

test('macOS storage history keeps scan markers and changes aligned when reversing the comparison', async ({
  page,
}, info) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' }),
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  await page.getByRole('button', { name: 'Analyze folder', exact: true }).click();
  const analyze = page.getByRole('button', { name: 'Analyze current folder' });
  await analyze.click();
  await expect(page.getByRole('region', { name: 'Scan totals' })).toBeVisible();
  await analyze.click();
  await openStorageSection(page, 'Storage History');
  const history = page.getByRole('region', { name: 'Saved storage history' });
  const comparison = history.getByRole('region', { name: 'Scan comparison' });
  const swap = comparison.getByRole('button', { name: 'Swap scans' });
  const from = comparison.getByRole('combobox', { name: 'From scan' });
  const to = comparison.getByRole('combobox', { name: 'To scan' });
  const capture = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.png'), scale: 'css', animations: 'disabled' });
  await expect(comparison).toContainText('+250 KB');
  await expect(history.locator('.history-chart circle').first()).toHaveAttribute(
    'data-endpoint',
    'From',
  );
  await capture('history');
  const chart = history.locator('.history-chart');
  await chart.locator('circle').first().hover();
  await expect(history.locator('.storage-history-plot strong')).toContainText('1 MB');
  await chart.press('End');
  await expect(history.locator('.storage-history-plot strong')).toContainText('1.3 MB');
  await expect(from).toHaveValue('history-1');
  await expect(to).toHaveValue('history-2');
  await swap.press('Enter');
  await expect(from).toHaveValue('history-2');
  await expect(to).toHaveValue('history-1');
  await expect(comparison).toContainText('−250 KB');
  await expect(comparison).toContainText('+100 KB');
  await expect(history.locator('.history-chart circle').first()).toHaveAttribute(
    'data-endpoint',
    'To',
  );
  await expect(history.locator('.history-list > div').first()).toHaveAttribute(
    'data-endpoint',
    'From',
  );
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await capture('reversed');
  await page.setViewportSize({ width: 420, height: 480 });
  await comparison.scrollIntoViewIfNeeded();
  for (const area of [history, comparison.locator('.storage-table-scroll')]) {
    expect(await area.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  }
  await capture('compact');
  await from.selectOption('history-1');
  await expect(swap).toBeDisabled();
  await expect(comparison.getByText('Choose two different scans.')).toBeVisible();
  await expect(history.locator('circle[data-endpoint="Both"]')).toHaveCount(1);
  await to.selectOption('history-2');
  await expect(swap).toBeEnabled();
  await expect(comparison).toContainText('+250 KB');
});

test('uninstaller separates support and user data before a selected Finder handoff', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Uninstaller');
  await page.getByRole('button', { name: /System Tool/ }).click();
  await expect(page.getByText(/Removal is unavailable/)).toBeVisible();
  const reveal = page.getByRole('button', { name: 'Show in Finder' });
  await expect(reveal).toHaveCount(0);
  await page.getByRole('button', { name: /Fixture Editor/ }).click();
  await expect(page.getByText('~/Library/Caches/Fixture Editor')).toBeVisible();
  await expect(page.getByText(/Some locations could/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'User data' })).toBeVisible();
  await expect(page.locator('body')).not.toHaveAttribute('data-handoff');
  await page.screenshot({ path: test.info().outputPath('uninstall.png'), scale: 'css' });
  await reveal.click();
  await expect(page.locator('body')).toHaveAttribute('data-handoff', '"abcd"');
  await page.getByLabel('Filter installed apps').fill('system');
  await expect(reveal).toHaveCount(0);
});
test('Windows uninstaller delegates inventory to Installed apps without a target', async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 600 });
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Uninstaller');
  await page.getByRole('button', { name: 'Open Installed apps' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-handoff', 'null');
  await expect(page.getByText(/Request sent/)).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('settings.png'), scale: 'css' });
});

test('stale uninstaller target requires a new review after refresh', async ({ page }) => {
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Uninstaller');
  await page.getByRole('button', { name: /Fixture Editor/ }).click();
  const reveal = page.getByRole('button', { name: 'Show in Finder' });
  await reveal.click();
  await expect(page.getByText(/Could not open the native view/)).toBeVisible();
  await expect(reveal).toBeDisabled();
  await page
    .getByRole('region', { name: 'Installed applications' })
    .getByRole('button', { name: 'Refresh' })
    .click();
  await expect(page.getByText('Review an application')).toBeVisible();
  await expect(reveal).toHaveCount(0);
});

test('developer cleanup explains rebuild costs and protects active folders', async ({ page }) => {
  await page.setViewportSize({ width: 1050, height: 780 });
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Cleanup Review');
  const area = page.getByRole('region', { name: 'Storage recommendations' });
  await area.getByRole('button', { name: 'Scan for cleanup' }).click();
  await expect(area.getByText('Developer folder sizes unmeasured')).toBeVisible();
  await area.getByText('Developer cleanup (1)').click();
  await expect(area.getByText(/clean build may recompile/)).toBeVisible();
  await expect(area.getByRole('button', { name: 'Docker storage (0)' })).toBeDisabled();
  await area.getByRole('button', { name: 'Cargo outputs (1)' }).click();
  await expect(area.getByLabel('Category')).toHaveValue('Cargo outputs');
  await expect(area.getByRole('checkbox')).toBeDisabled();
  await expect(area.getByText('Unmeasured', { exact: true })).toBeVisible();
  await expect(area.getByRole('button', { name: /Preview/ })).toHaveCount(0);
  await area
    .getByText('Build activity and rebuild costs')
    .evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: test.info().outputPath('developer.png'), scale: 'css' });
  await area.getByRole('button', { name: 'Inspect project/target' }).click();
  await expect(page.getByRole('dialog').getByText(/Contents skipped/)).toBeVisible();
  await expect(page.getByRole('dialog').getByText(/Work may be active/)).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('developer-detail.png'), scale: 'css' });
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 810, height: 600 });
  expect(await area.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('photography and video cleanup preserves previews and warns about offline edits', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1110, height: 830 });
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Cleanup Review');
  const area = page.getByRole('region', { name: 'Storage recommendations' });
  await area.getByRole('button', { name: 'Scan for cleanup' }).click();
  await expect(area.getByText('Protected folder sizes unmeasured')).toBeVisible();
  await area.getByText('Photography and video (1)').click();
  await expect(area.getByText(/Previews may be your only/)).toBeVisible();
  await expect(area.getByRole('button', { name: 'Final Cut generated media (0)' })).toBeDisabled();
  await area.getByRole('button', { name: 'Lightroom previews (1)' }).click();
  await expect(area.getByLabel('Category')).toHaveValue('Lightroom previews');
  await expect(area.getByRole('checkbox')).toBeDisabled();
  await expect(area.getByText('Unmeasured', { exact: true })).toBeVisible();
  await expect(area.getByRole('button', { name: /^Preview / })).toHaveCount(0);
  await area
    .getByText('Previews and caches', { exact: true })
    .evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: test.info().outputPath('media.png'), scale: 'css' });
  await area.getByRole('button', { name: 'Inspect Travel Smart Previews.lrdata' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/Contents skipped/)).toBeVisible();
  await expect(dialog.getByText(/Reconnect originals/)).toBeVisible();
  await page.setViewportSize({ width: 810, height: 600 });
  await page.screenshot({ path: test.info().outputPath('media-detail.png'), scale: 'css' });
  await page.keyboard.press('Escape');
  expect(await area.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('gaming and communication cleanup keeps recordings, thumbnails and installers protected', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1130, height: 850 });
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Cleanup Review');
  const area = page.getByRole('region', { name: 'Storage recommendations' });
  await area.getByRole('button', { name: 'Scan for cleanup' }).click();
  await expect(area.getByText(/^1 file ·/)).toBeVisible();
  await area.getByText('Gaming and communication (4)').click();
  await expect(area.getByText(/require an app ID/)).toBeVisible();
  await expect(area.getByText('Unmeasured', { exact: true })).toHaveCount(3);
  await expect(area.getByRole('button', { name: /^Preview / })).toHaveCount(0);
  await area
    .getByText('Game files and local conversations', { exact: true })
    .evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: test.info().outputPath('gaming.png'), scale: 'css' });
  for (const category of [
    'Steam shader caches',
    'Game launcher installers',
    'Meeting recordings',
    'Messaging thumbnails',
  ]) {
    await area.getByRole('button', { name: category + ' (1)' }).click();
    await expect(area.getByLabel('Category')).toHaveValue(category);
    await expect(area.getByRole('checkbox')).toBeDisabled();
    await expect(area.getByText('Unmeasured', { exact: true })).toHaveCount(
      category === 'Game launcher installers' ? 0 : 1,
    );
    await expect(area.getByRole('button', { name: /^Preview / })).toHaveCount(0);
  }
  await area.getByRole('button', { name: 'Inspect Discord/Thumbnails' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/Contents skipped/)).toBeVisible();
  await expect(dialog.getByText(/last visible copy/)).toBeVisible();
  await page.setViewportSize({ width: 810, height: 600 });
  await page.screenshot({ path: test.info().outputPath('chat-detail.png'), scale: 'css' });
  await page.keyboard.press('Escape');
  expect(await area.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

for (const os of ['macOS', 'Windows']) {
  test(
    os + ' native maintenance opens only explicit OS tools and keeps recovery advisory',
    async ({ page }) => {
      const mac = os === 'macOS';
      await page.setViewportSize(mac ? { width: 1240, height: 810 } : { width: 900, height: 600 });
      await page.getByRole('button', { name: 'Storage', exact: true }).click();
      await openStorageSection(page, 'Native Maintenance');
      const tools = page.getByRole('region', { name: 'Native maintenance tools' });
      await expect(tools.getByRole('button')).toHaveCount(3);
      await expect(
        tools.getByRole('region', { name: 'Guidance only' }).getByRole('button'),
      ).toHaveCount(0);
      await expect(
        page.getByRole('button', { name: /Analyze current folder|Scan for cleanup/ }),
      ).toHaveCount(0);
      await expect(page.locator('body')).not.toHaveAttribute('data-maintenance');
      await expect(
        tools.getByText(mac ? /Show APFS Snapshots/ : /prevent rolling back/),
      ).toBeVisible();
      await page.screenshot({
        path: test.info().outputPath(os + '-maintenance.png'),
        scale: 'css',
      });
      for (const [heading, action] of [
        [mac ? 'Updates and storage' : 'Windows Update cleanup', 'openStorageSettings'],
        [mac ? 'APFS snapshots' : 'Restore points', 'openSnapshotTools'],
        [mac ? 'Time Machine backups' : 'Windows Backup', 'openBackupSettings'],
      ] as const) {
        const row = tools.getByRole('region', { name: heading, exact: true });
        const button = row.getByRole('button');
        await button.focus();
        await button.press('Enter');
        await expect(page.locator('body')).toHaveAttribute('data-maintenance', action);
        if (!mac && action === 'openStorageSettings') {
          await expect(row.getByRole('alert')).toContainText('Could not open');
          await button.click();
        }
        await expect(row.getByRole('status')).toContainText('Request sent');
        await expect(tools.getByRole('alert')).toHaveCount(0);
      }
      expect(await tools.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await expect(page.locator('body')).not.toHaveAttribute('data-cleaned');
    },
  );
}

test('storage growth compares only observed UTC periods', async ({ page }) => {
  await page.setViewportSize({ width: 1240, height: 810 });
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Storage Growth');
  const panel = page.getByRole('region', { name: 'Storage growth' });
  const rows = panel.locator('tbody tr');
  await expect(rows).toHaveCount(5);
  await expect(panel.getByText('About 35 days to full')).toBeVisible();
  await expect(panel.getByText('+6 GB', { exact: true })).toBeVisible();
  await expect(panel.getByText('−3 GB', { exact: true })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('growth.png'), scale: 'css' });
  await panel.getByRole('button', { name: 'Weekly' }).click();
  await expect(rows).toHaveCount(3);
  await page.setViewportSize({ width: 900, height: 600 });
  await panel.getByRole('button', { name: 'Monthly' }).click();
  await expect(rows).toHaveCount(2);
  await expect(panel.getByText('+14 GB', { exact: true })).toBeVisible();
  await expect(panel.getByText('2026-01-28 to 2026-02-04')).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('monthly.png'), scale: 'css' });
});
test('storage growth suppresses predictions for sparse history', async ({ page }) => {
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Storage Growth');
  await expect(page.getByText(/No reliable estimate/)).toBeVisible();
  await expect(page.getByText(/Scan this folder in another period/)).toBeVisible();
  await expect(page.getByText(/days to full/)).toHaveCount(0);
});

test('application advisor compares profiles without writing preferences', async ({ page }) => {
  await page.setViewportSize({ width: 1240, height: 810 });
  await page.evaluate(() => {
    localStorage.setItem('storage:conservative', 'true');
    localStorage.setItem('explorer.search.exclusions', JSON.stringify('private-example,builds'));
    localStorage.setItem('explorer.photos.size', '240');
    localStorage.removeItem('storage:excluded');
  });
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Application Advisor');
  const panel = page.getByRole('region', { name: 'Application recommendations' });
  await expect(panel.getByRole('button', { name: 'Balanced' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(panel).toContainText('Saved · 240 px tiles');
  await expect(panel).toContainText('Saved · 2 excluded names');
  await expect(panel).not.toContainText('private-example');
  await expect(panel).toContainText('Conservative scan on');
  await page.screenshot({ path: test.info().outputPath('advisor.png'), scale: 'css' });
  await panel.getByRole('button', { name: 'Performance-first' }).press('Enter');
  await expect(panel).toContainText('Keep conservative scanning on');
  await panel.getByRole('button', { name: 'Storage-saving' }).click();
  await expect(panel).toContainText('Use direct search');
  expect(
    await page.evaluate(() =>
      [
        'storage:conservative',
        'explorer.photos.size',
        'explorer.search.exclusions',
        'storage:excluded',
      ].map((k) => localStorage.getItem(k)),
    ),
  ).toEqual(['true', '240', '"private-example,builds"', null]);
  await page.evaluate(() => localStorage.setItem('explorer.photos.size', 'invalid'));
  await panel.getByRole('button', { name: 'Refresh settings' }).click();
  await expect(panel).toContainText('Setting unavailable');
  expect(await page.evaluate(() => localStorage.getItem('explorer.photos.size'))).toBe('invalid');
});

test('application advisor forgets pasted settings and refuses unsupported data', async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 600 });
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Application Advisor');
  const panel = page.getByRole('region', { name: 'Application recommendations' });
  await panel.getByText('Visual Studio Code · Local History').click();
  const input = panel.getByRole('textbox');
  const paste = (value: string) =>
    input.evaluate((el, text) => {
      const data = new DataTransfer();
      data.setData('text/plain', text);
      el.dispatchEvent(
        new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: data }),
      );
    }, value);
  await paste('"workbench.localHistory.maxFileEntries": 42,');
  await expect(panel).toContainText('Entries per file · 42');
  await expect(input).toHaveValue('');
  await panel.getByRole('button', { name: 'Storage-saving' }).click();
  await expect(panel).toContainText('fewer older versions');
  await panel.getByRole('button', { name: 'Forget selection' }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath('advisor-code.png'), scale: 'css' });
  await panel.getByRole('button', { name: 'Forget selection' }).click();
  await expect(panel).not.toContainText('Entries per file');
  await paste('"workbench.localHistory.enabled": true, "token":"private-example"');
  await expect(panel.getByRole('alert')).toBeVisible();
  await expect(panel).not.toContainText('private-example');
  await expect(input).toHaveValue('');
});

async function migrationReview(page: Page) {
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Migration and Archive');
  const panel = page.getByRole('region', { name: 'Verified migration' });
  await panel.getByRole('button', { name: 'Review destination' }).click();
  return panel;
}
function migrationCalls(page: Page) {
  return page.evaluate(() =>
    (window as unknown as { storageCalls: string[] }).storageCalls.filter(
      (v) => v.startsWith('operation-') && v !== 'operation-status',
    ),
  );
}
test('verified migration requires separate approval after copying', async ({ page }) => {
  await page.setViewportSize({ width: 1240, height: 810 });
  const panel = await migrationReview(page);
  await expect(panel).toContainText('/Projects/Film');
  await expect(panel).toContainText('90 GB available');
  await expect(panel.getByRole('checkbox')).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath('migration-review.png'), scale: 'css' });
  await panel.getByRole('button', { name: 'Copy and verify' }).click();
  await expect(panel).toContainText('Copy verified · 24 files');
  const trash = panel.getByRole('button', { name: 'Move original to Trash' });
  await expect(trash).toBeDisabled();
  expect(await migrationCalls(page)).toEqual(['operation-migration', 'operation-execute']);
  await page.setViewportSize({ width: 900, height: 600 });
  await page.screenshot({ path: test.info().outputPath('migration.png'), scale: 'css' });
  await panel.getByRole('checkbox').check();
  await trash.click();
  await expect(panel).toContainText('Original moved to Trash');
  expect(await migrationCalls(page)).toEqual([
    'operation-migration',
    'operation-execute',
    'operation-migrationTrash',
  ]);
});
test('verified migration archive keeps the original', async ({ page }) => {
  const panel = await migrationReview(page);
  await panel.getByRole('button', { name: 'Copy and verify' }).click();
  await panel.getByRole('button', { name: 'Keep original' }).press('Enter');
  await expect(panel).toContainText('Original kept');
  await expect(panel.getByRole('checkbox')).toHaveCount(0);
  expect(await migrationCalls(page)).toEqual([
    'operation-migration',
    'operation-execute',
    'operation-migrationKeep',
  ]);
});
test('verified migration cancel copy never offers removal', async ({ page }) => {
  const panel = await migrationReview(page);
  await panel.getByRole('button', { name: 'Copy and verify' }).click();
  await panel.getByRole('button', { name: 'Cancel copy' }).click();
  await expect(panel.getByRole('alert')).toContainText('Operation cancelled');
  await expect(panel.getByRole('checkbox')).toHaveCount(0);
  expect(await migrationCalls(page)).toEqual([
    'operation-migration',
    'operation-execute',
    'operation-cancel',
  ]);
});
test('verified migration insufficient capacity blocks copying', async ({ page }) => {
  const panel = await migrationReview(page);
  await expect(panel.getByRole('alert')).toContainText('Free space');
  await expect(panel.getByRole('button', { name: 'Copy and verify' })).toHaveCount(0);
  expect(await migrationCalls(page)).toEqual(['operation-migration']);
});

for (const os of ['macOS', 'Windows']) {
  test(
    os + ' cloud optimization shows metadata and hands off only selected current files',
    async ({ page }) => {
      const windows = os === 'Windows';
      await page.setViewportSize(
        windows ? { width: 900, height: 600 } : { width: 1240, height: 810 },
      );
      await page.getByRole('button', { name: 'Storage', exact: true }).click();
      await openStorageSection(page, 'Cloud Optimization');
      const panel = page.getByRole('region', { name: 'Cloud file status' });
      const calls = () =>
        page.evaluate(() => (window as unknown as { storageCalls: string[] }).storageCalls);
      await expect(panel.getByRole('table')).toBeVisible();
      for (const status of ['Online only', 'Pinned', 'Syncing', 'Error', 'Unknown'])
        await expect(panel.getByRole('cell', { name: status, exact: true })).toHaveCount(1);
      await expect(panel.getByRole('button', { name: /^Review / })).toHaveCount(1);
      await expect(panel).toContainText(windows ? 'Free up space' : 'Remove Download');
      expect(await calls()).toEqual([]);
      await page.screenshot({ path: test.info().outputPath('cloud.png'), scale: 'css' });
      await panel.getByRole('button', { name: /^Pinned/ }).click();
      await expect(panel.locator('tbody tr')).toHaveCount(1);
      await expect(panel.getByRole('button', { name: /^Review / })).toHaveCount(0);
      await panel.getByRole('button', { name: 'Show all files' }).click();
      await panel.getByRole('button', { name: /^Local/ }).click();
      await panel.getByRole('button', { name: /^Review Document 004/ }).press('Enter');
      await expect(panel).toContainText('Review requested');
      expect(await calls()).toEqual(['reviewCloud-4']);
      await panel.getByRole('button', { name: 'Next', exact: true }).click();
      await panel.getByRole('button', { name: /^Review Document 256/ }).click();
      await expect(panel).toContainText('Review requested');
      await panel.getByRole('button', { name: 'Refresh status' }).click();
      await expect(panel).toContainText('Entries 1–256');
      await panel.getByRole('combobox').selectOption({ index: 1 });
      await expect(panel.getByRole('table')).toBeVisible();
      expect(await calls()).toEqual(['reviewCloud-4', 'reviewCloud-256']);
    },
  );
}

test('stale cloud optimization handoff requires a refresh', async ({ page }) => {
  await page.getByRole('button', { name: 'Storage', exact: true }).click();
  await openStorageSection(page, 'Cloud Optimization');
  const panel = page.getByRole('region', { name: 'Cloud file status' });
  const review = panel.getByRole('button', { name: /^Review Document 004/ });
  await review.click();
  await expect(panel.getByRole('alert')).toContainText('Refresh');
  await expect(review).toBeDisabled();
  await panel.getByRole('button', { name: 'Refresh status' }).click();
  await expect(review).toBeEnabled();
});

storageVisualTests(openStorageSection);
