import * as gateway from '../gateway';
import type { ShellController } from './controller';
export async function probeShell(controller: ShellController) {
  await gateway.smokeStage('Frames');
  await gateway.simulateJob();
  const status = await gateway.taskStatus();
  const activeJobs = status.jobs.filter(
    (j) => !['Succeeded', 'Cancelled', 'Failed'].includes(j.state),
  ).length;
  let frames = 0;
  let maxFrameMs = 0;
  let previous = 0;
  let interactions = 0;
  await new Promise<void>((resolve) => {
    function frame(time: number) {
      if (previous) maxFrameMs = Math.max(maxFrameMs, time - previous);
      previous = time;
      frames++;
      if (frames % 15 === 0) {
        const button = document.querySelector<HTMLButtonElement>('[aria-label="New tab"]');
        const before = controller.state.workspace.tabs.length;
        button?.click();
        if (controller.state.workspace.tabs.length === before + 1) interactions++;
      }
      if (frames >= 120) resolve();
      else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
  await gateway.smokeStage('Windows');
  await controller.newWindow();
  for (let attempt = 0; attempt < 30 && !controller.state.windowTargets.length; attempt++) {
    controller.discoverWindows();
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  const source = controller.state.session.tabs[0]!.id;
  const destination = controller.state.windowTargets[0];
  if (destination) await controller.moveToWindow(destination.id, 0);
  const transferred = !controller.state.session.tabs.some((tab) => tab.id === source);
  const workspace = {
    ...controller.state.workspace,
    sessionData: JSON.stringify(controller.state.session),
  };
  await gateway.saveShell(workspace);
  const restored = await gateway.restoreShell();
  const { path, scrollDirectory, search } = await gateway.reportProbe({
    frames,
    maxFrameMs,
    interactions,
    activeJobs,
    restored:
      transferred &&
      JSON.stringify(restored.tabs) === JSON.stringify(workspace.tabs) &&
      restored.activeTab === workspace.activeTab &&
      restored.sessionData === workspace.sessionData,
  });
  // The native smoke fixture and its history database are both disposable.
  await gateway.smokeStage('Storage');
  let scan = await gateway.storageUsage(path);
  for (let attempt = 0; attempt < 100 && scan.state !== 'Succeeded'; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 30));
    scan = await gateway.storageUsage();
  }
  if (!scan.jobId || !scan.finished || scan.partial || !Number(scan.files))
    throw new Error('Storage scan failed');
  const files = await gateway.storageFiles(scan.jobId, 'large', 180, 0);
  const history = await gateway.storageHistory();
  if (
    !files.items.length ||
    !history.scans.some((s) => s.bytes === scan.nodes[0]?.bytes && s.files === scan.files)
  )
    throw new Error('Storage results unavailable');
  await gateway.smokeStage('NativeItem');
  const fixture = await gateway.browseDirectory({
    location: 'Thumbnail fixture',
    path,
    snapshot: null,
    offset: 0,
    query: '',
    sort: 'name',
    descending: false,
  });
  try {
    const index = fixture.entries.findIndex((e) => e.name === 'fixture.txt');
    const target = { snapshot: fixture.snapshot, index, entryId: fixture.entries[index]!.id };
    const details = await gateway.nativeItem(target, 'describe');
    const png = new Uint8Array(await gateway.nativeItem(target, 'icon'));
    if (
      !details.permissions ||
      !details.owner ||
      png.slice(0, 8).join(',') !== '137,80,78,71,13,10,26,10'
    )
      throw new Error('Native details or icon unavailable');
    if (details.viewer === 'Finder') {
      if (!details.preview) throw new Error('Quick Look unavailable');
      // Quick Look opens a separate window and can occlude the frame sampler.
      if (!scrollDirectory) await gateway.nativeItem(target, 'preview');
    }
    if (search) {
      const signal = new AbortController().signal;
      await gateway.smokeStage('Duplicates');
      const duplicates = await gateway.duplicateFiles(
        fixture.snapshot,
        {
          type: 'scan',
          exclusions: [],
          threshold: 6,
          folder: '',
          format: 'txt',
          resolution: true,
          oldest: false,
        },
        signal,
        () => {},
      );
      if (
        duplicates.exact !== 1 ||
        (!duplicates.proposal &&
          !/^(Build tools|Rendering or encoding tools|An editing app|Heavy disk activity|Process or disk activity)/.test(
            duplicates.blockedReason ?? '',
          )) ||
        duplicates.pair[0]?.path !== 'fixture.txt'
      )
        throw new Error('Duplicate scan failed');
      const comparison = await gateway.duplicateFiles(
        fixture.snapshot,
        { type: 'compare', scan: duplicates.scan, group: 0, left: 0, right: 1, preview: true },
        signal,
        () => {},
      );
      if (
        comparison.pair.length !== 2 ||
        comparison.pair.some((item) => item.excerpt !== 'Safe <script>test</script>')
      )
        throw new Error('Duplicate comparison failed');
      await gateway.smokeStage('Cleanup');
      const cleanup = await gateway.storageCleanup(
        fixture.snapshot,
        { type: 'scan', exclusions: [] },
        signal,
        () => {},
      );
      const copy = cleanup.items.find((item) => item.keeper && item.selectable);
      if (cleanup.groups !== 1 || !copy) throw new Error('Cleanup recommendations unavailable');
      if (!cleanup.activity) throw new Error('Missing cleanup activity');
      const deferred = !!cleanup.activity.deferred;
      const plan = await gateway.storageCleanup(
        fixture.snapshot,
        deferred
          ? { type: 'preview', scan: cleanup.scan, index: copy.index }
          : { type: 'plan', scan: cleanup.scan, indices: [copy.index] },
        signal,
        () => {},
      );
      if (!!plan.proposal === deferred || plan.items[0]?.excerpt !== 'Safe <script>test</script>')
        throw new Error('Cleanup preview failed');
      await gateway.smokeStage('Search');
      const request = {
        snapshot: fixture.snapshot,
        query: 'content:safe ext:txt',
        offset: 0,
        content: true,
        marks: [],
        exclusions: [],
      };
      for (const mode of ['direct', 'refresh', 'indexed'] as const) {
        const response = await gateway.searchFiles(
          { ...request, mode },
          new AbortController().signal,
          () => {},
        );
        if (
          mode === 'refresh' ? response.changed < 3 : response.hits[0]?.relative !== 'fixture.txt'
        )
          throw new Error('Search fixture failed');
      }
      const native = await gateway.searchFiles(
        { ...request, mode: 'native', query: 'name:fixture.txt', content: false },
        new AbortController().signal,
        () => {},
      );
      if (native.hits[0]?.relative !== 'fixture.txt')
        throw new Error('Native search or fallback failed');
      const metadata = await gateway.searchFiles(
        { ...request, mode: 'indexed', query: 'meta:256x128' },
        new AbortController().signal,
        () => {},
      );
      if (metadata.hits[0]?.relative !== 'fixture.bmp') throw new Error('Search metadata failed');
      await probeArchive(fixture, signal);
    }
    await gateway.smokeStage('Previews');
    const url = await gateway.loadThumbnail(
      fixture.snapshot,
      0,
      128,
      false,
      new AbortController().signal,
    );
    if (!url) throw new Error('Native thumbnail was not ready');
    const image = new Image();
    image.src = url;
    await image.decode();
    if (image.naturalWidth !== 128 || image.naturalHeight !== 64)
      throw new Error('Native thumbnail has unexpected dimensions');
    const preview = new AbortController();
    try {
      const read = (extension: string) =>
        gateway.loadPreview(
          fixture.snapshot,
          fixture.entries.findIndex((e) => e.name === 'fixture.' + extension),
          1,
          preview.signal,
        );
      const text = await read('txt');
      if (text.text !== 'Safe <script>test</script>') throw new Error('Text preview failed');
      const bitmap = await read('bmp');
      if (!bitmap.url) throw new Error('Missing image');
      const rendered = new Image();
      rendered.src = bitmap.url;
      await rendered.decode();
      if (rendered.naturalWidth !== 256) throw new Error('Preview size mismatch');
      const imageIndex = fixture.entries.findIndex((e) => e.name === 'fixture.bmp');
      const metadata = await gateway.loadPreview(fixture.snapshot, imageIndex, 1, preview.signal, {
        metadataOnly: true,
        prefetch: false,
      });
      if (metadata.url || metadata.image?.width !== 256 || metadata.image.histogram.length !== 0)
        throw new Error('Photo metadata failed');
      const overview = await gateway.loadPreview(fixture.snapshot, imageIndex, 1, preview.signal, {
        prefetch: false,
      });
      if (
        !overview.url ||
        overview.image?.width !== 256 ||
        overview.image.height !== 128 ||
        overview.image.histogram[3]?.reduce((sum, n) => sum + n, 0) !== 256 * 128
      )
        throw new Error('Viewer metadata mismatch');
      rendered.src = overview.url;
      await rendered.decode();
      const tile = await gateway.loadPreview(fixture.snapshot, imageIndex, 1, preview.signal, {
        prefetch: false,
        tile: { x: 0, y: 0, sample: 2 },
      });
      if (!tile.url) throw new Error('Viewer tile unavailable');
      rendered.src = tile.url;
      await rendered.decode();
      if (Number(rendered.naturalWidth) !== 128 || rendered.naturalHeight !== 64)
        throw new Error('Viewer sample mismatch');
      const media = await read('wav');
      if (!media.url) throw new Error('Missing media');
      const audio = new Audio();
      await new Promise<void>((resolve, reject) => {
        audio.onloadedmetadata = () => {
          if (Math.abs(audio.duration - 60) > 0.01) reject(new Error('Incorrect audio duration'));
          else audio.currentTime = 55;
        };
        audio.onseeked = () =>
          Math.abs(audio.currentTime - 55) < 0.1
            ? resolve()
            : reject(new Error('Incorrect seek position'));
        audio.onerror = () => reject(new Error('Audio playback failed'));
        audio.src = media.url!;
        audio.load();
      });
      audio.removeAttribute('src');
      audio.load();
      await gateway.exportPhotoXmp(fixture.snapshot, imageIndex, {
        rating: 5,
        flag: 'Pick',
        color: 'Blue',
      });
    } finally {
      preview.abort();
    }
  } finally {
    await gateway.releaseDirectory(fixture.snapshot);
  }
  return scrollDirectory ? scrollThumbnails(controller, scrollDirectory) : undefined;
}

async function scrollThumbnails(
  controller: ShellController,
  directory: string,
): Promise<gateway.ThumbnailScrollProbe> {
  const waitFor = async <T>(find: () => T | null | undefined): Promise<T> => {
    for (let timeout = 0; timeout < 240; timeout++) {
      const found = find();
      if (found) return found;
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
    throw new Error('Native thumbnail scroll fixture did not appear');
  };

  const previousPane = document.querySelector('.native-directory');
  controller.navigate(directory);
  controller.restoreLayout(controller.state.session, controller.state.workspace.activeTab);
  // Restoring a layout re-keys the pane. The old select can still be in the DOM
  // until React commits. Wait for the new folder before dispatching its change.
  const pane = await waitFor(() => {
    const next = document.querySelector<HTMLElement>('.native-directory[aria-busy="false"]');
    if (!next || next === previousPane || Number(next.dataset.thumbnailCount) < 1000) return;
    return next;
  });
  const view = pane.querySelector<HTMLSelectElement>('select[aria-label="View mode"]');
  if (!view) throw Error('Missing view selector');
  const started = performance.now();
  view.value = 'grid';
  view.dispatchEvent(new Event('change', { bubbles: true }));
  const canvas = await waitFor(() => {
    const grid = pane.querySelector<HTMLElement>('.thumbnail-canvas');
    if (!grid || !grid.isConnected || Number(grid.getAttribute('aria-rowcount')) < 1) return;
    if (
      Array.from(grid.querySelectorAll<HTMLImageElement>('img.native-file-thumbnail')).some(
        (image) => image.naturalWidth > 0,
      )
    )
      return grid;
  });
  const firstImageMs = performance.now() - started;
  const frames: number[] = [];
  let previous: number | undefined;
  await new Promise<void>((resolve) => {
    function tick(time: number) {
      if (previous !== undefined) frames.push(time - previous);
      previous = time;
      canvas.scrollTop =
        (frames.length * 815) % Math.max(1, canvas.scrollHeight - canvas.clientHeight);
      if (frames.length === 90) resolve();
      else requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
  frames.sort((a, b) => a - b);
  return {
    frames: frames.length,
    p95Ms: frames[Math.ceil(frames.length * 0.95) - 1]!,
    over50Ms: frames.filter((time) => time > 50).length,
    firstImageMs,
    items: Number(canvas.closest<HTMLElement>('.native-directory')?.dataset.thumbnailCount) || 0,
  };
}

async function probeArchive(
  fixture: import('@explorer/contracts').BrowsePage,
  signal: AbortSignal,
) {
  const limits = { entries: 10, depth: 3, memberMib: 1, totalMib: 2, ratio: 200, seconds: 20 };
  const password = 'disposable';
  const created = await gateway.manageArchive(
    fixture.snapshot,
    {
      type: 'create',
      format: 'Zip',
      name: 'sample',
      level: 0,
      both: false,
      limits,
      password,
      indices: ['fixture.txt', 'fixture.bmp'].map((name) =>
        fixture.entries.findIndex((e) => e.name === name),
      ),
    },
    signal,
    () => {},
  );
  if (created.output !== 'sample.zip') throw new Error('Archive creation failed');
  const fresh = await gateway.browseDirectory({
    location: 'Archive fixture',
    path: fixture.path,
    snapshot: null,
    offset: 0,
    query: '',
    sort: 'name',
    descending: false,
  });
  try {
    const run = (action: import('@explorer/contracts').ArchiveRequest['action']) =>
      gateway.manageArchive(fresh.snapshot, action, signal, () => {});
    const { scan, count } = await run({
      type: 'open',
      index: fresh.entries.findIndex((e) => e.name === created.output),
      limits,
      password,
    });
    if (count !== 2) throw new Error('Archive listing failed');
    const text = await run({ type: 'preview', scan, password, path: 'fixture.txt' });
    if (text.excerpt !== 'Safe <script>test</script>') throw new Error('Archive text failed');
    const image = await run({ type: 'preview', scan, password, path: 'fixture.bmp' });
    if (!image.picture) throw new Error('Archive image failed');
    const bitmap = new Image();
    bitmap.src = image.picture;
    await bitmap.decode();
    if (bitmap.naturalWidth !== 256) throw new Error('Archive image dimensions failed');
    const extracted = await run({
      type: 'extract',
      scan,
      password,
      all: false,
      paths: ['fixture.txt'],
      name: 'unpacked',
      both: false,
    });
    if (extracted.output !== 'unpacked') throw new Error('Extraction failed');
  } finally {
    await gateway.releaseDirectory(fresh.snapshot);
  }
}
