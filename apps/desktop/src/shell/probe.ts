import { groupProcesses } from '../system/application-model';
import { energyReading, gpuReading, networkReading } from '../system/hardware-model';
import { memoryCounters, memoryReading } from '../system/memory-model';
import * as gateway from '../gateway';
import { probeCleanup } from './cleanup-probe';
import type { ShellController } from './controller';
export async function probeShell(controller: ShellController) {
  await gateway.smokeStage('Frames');
  const simulation = await gateway.simulateJob();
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
  // Synthetic chord only. The probe never toggles VoiceOver or requests AX access.
  const locationTab = document.querySelector<HTMLElement>(
    '.desktop-tabs [role="tab"][aria-selected="true"]',
  );
  if (
    !locationTab ||
    !locationTab.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowLeft',
        ctrlKey: true,
        altKey: true,
        bubbles: true,
        cancelable: true,
      }),
    )
  )
    throw Error('Modified navigation intercepted');
  // Only operate on the exact simulation returned by this isolated smoke session.
  const simulated = async () => {
    const row = (await gateway.taskStatus()).jobs.find((job) => job.id === simulation);
    if (!row || row.kind !== 'Hash' || !row.pauseSupported) throw Error('Missing task fixture');
    return row;
  };
  async function waitForTask(matches: (job: Awaited<ReturnType<typeof simulated>>) => boolean) {
    for (let attempt = 0; attempt < 50; attempt++) {
      const job = await simulated();
      if (matches(job)) return job;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw Error('Task transition unavailable');
  }
  await gateway.smokeStage('PauseFixture');
  await simulated();
  await gateway.controlTask(simulation, 'Pause');
  const paused = await waitForTask((job) => job.state === 'Paused');
  // A paused fixture must still trigger the host review. Exercise only the
  // non-destructive choice, and verify it leaves that exact job paused.
  await gateway.smokeStage('ShutdownReview');
  await controller.shutdown();
  if (!controller.state.quitReview?.token || (await gateway.quitIdle()))
    throw Error('Missing shutdown review');
  const resumeWork = () =>
    document.querySelector<HTMLButtonElement>('.shutdown-dialog[open] [data-variant="primary"]');
  for (let attempt = 0; attempt < 50 && !resumeWork(); attempt++)
    await new Promise((resolve) => setTimeout(resolve, 20));
  resumeWork()?.click();
  if (controller.state.quitReview || (await simulated()).state !== 'Paused')
    throw Error('Continue working changed the task');
  await gateway.smokeStage('ResumeFixture');
  await gateway.controlTask(simulation, 'Resume');
  await waitForTask((job) => BigInt(job.completed) > BigInt(paused.completed));
  await gateway.controlTask(simulation, 'Cancel');
  await waitForTask((job) => job.state === 'Cancelled');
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
    // Exercise the production monitor adapters without recording any observed values.
    const diagnostics = await gateway.systemInventory('diagnostics');
    if (
      diagnostics.kind !== 'diagnostics' ||
      diagnostics.data.inventory.processes.length > 2048 ||
      diagnostics.data.inventory.processes.some((p) => p.quitKey || p.appKey) ||
      diagnostics.data.host.diskDevices != null ||
      (details.viewer === 'Finder' && !diagnostics.data.inventory.supported)
    )
      throw new Error('Invalid diagnostic snapshot');
    const initialLimit = await gateway.systemInventory('activityRetention');
    if (initialLimit.kind !== 'activityRetention' || initialLimit.data !== 500)
      throw Error('Unexpected fixture retention');
    const changedLimit = await gateway.systemInventory('setActivityRetention', {
      expected: 500,
      limit: 250,
    });
    if (changedLimit.kind !== 'setActivityRetention' || changedLimit.data !== 250)
      throw Error('Retention change failed');
    const audit = await gateway.systemInventory('activityHistory');
    // Session recovery relaunches the same disposable profile. Put the original
    // limit back before checkpointing so every launch can verify the default.
    const restoredLimit = await gateway.systemInventory('setActivityRetention', {
      expected: changedLimit.data,
      limit: initialLimit.data,
    });
    if (restoredLimit.kind !== 'setActivityRetention' || restoredLimit.data !== initialLimit.data)
      throw Error('Fixture retention was not restored');
    if (
      audit.kind !== 'activityHistory' ||
      audit.data.limit !== 250 ||
      audit.data.missedWrites ||
      !audit.data.events.some((event) => event.action === 'diagnostics') ||
      !['pause', 'resume', 'cancel'].every((action) =>
        audit.data.events.some(
          (event) =>
            event.action === action &&
            event.result === 'accepted' &&
            event.reference === Number(simulation),
        ),
      )
    )
      throw new Error('Missing activity history');
    const startup = await gateway.systemInventory('startup');
    if (
      startup.kind !== 'startup' ||
      startup.data.entries.length > 512 ||
      (!startup.data.supported && (startup.data.complete || startup.data.entries.length > 0)) ||
      (details.viewer === 'Finder' && !startup.data.supported)
    )
      throw new Error('Invalid startup inventory');
    const resources = await gateway.systemInventory('resources');
    if (
      resources.kind !== 'resources' ||
      (resources.data.corePercent?.length ?? 0) > 256 ||
      (resources.data.diskDevices?.length ?? 0) > 64
    )
      throw new Error('Invalid resource sample');
    const { cpuPercent, cpuUserPercent, cpuSystemPercent, corePercent } = resources.data;
    if (
      [cpuPercent, cpuUserPercent, cpuSystemPercent, ...(corePercent ?? [])].some(
        (n) => n != null && !(n >= 0 && n <= 100),
      ) ||
      (cpuPercent != null &&
        (cpuUserPercent == null ||
          cpuSystemPercent == null ||
          Math.abs(cpuPercent - cpuUserPercent - cpuSystemPercent) >= 1e-6))
    ) {
      throw new Error('Invalid CPU accounting');
    }
    const hardware = resources.data;
    const network = networkReading(hardware);
    const energy = energyReading(hardware);
    if (
      (hardware.networkInterfaceCount != null && network.count == null) ||
      (hardware.networkReceiveBytesPerSecond != null && network.receive == null) ||
      (hardware.networkSendBytesPerSecond != null && network.send == null) ||
      (hardware.gpuPercent != null ? gpuReading(hardware) == null : !hardware.gpuIssue) ||
      (hardware.batteryPercent != null && energy.charge == null) ||
      (hardware.batteryCharging != null && energy.charging == null) ||
      (hardware.thermalState != null && energy.thermal == null)
    )
      throw new Error('Invalid hardware sample');
    const devices = resources.data.diskDevices ?? [];
    if (
      new Set(devices.map((d) => d.id)).size !== devices.length ||
      devices.some(
        (d) =>
          !d.id ||
          (d.capacityBytes != null && (d.aggregate || !/^[1-9]\d*$/.test(d.capacityBytes))) ||
          [d.readBytesPerSecond, d.writeBytesPerSecond].some((n) => n != null && !/^\d+$/.test(n)),
      )
    )
      throw new Error('Invalid disk accounting');
    const memory = memoryReading(resources.data);
    if (
      (resources.data.memoryTotal != null && memory.total == null) ||
      memoryCounters.some(([key]) => resources.data[key] != null && memory[key] == null) ||
      (resources.data.swapTotal != null && memory.capacity == null) ||
      (resources.data.swapUsed != null && memory.swap == null)
    ) {
      throw new Error('Invalid memory accounting');
    }
    const processes = await gateway.systemInventory('processes');
    if (
      processes.kind !== 'processes' ||
      processes.data.processes.length > 2048 ||
      processes.data.processes.some((sample) => !sample.monitorOnlyReason) ||
      (!processes.data.supported &&
        (processes.data.complete || processes.data.processes.length > 0))
    )
      throw new Error('Invalid process inventory');
    const own = processes.data.processes.find((p) => p.monitorOnlyReason === 'fileExplorer');
    if (own?.fileKey) {
      const files = await gateway.systemInventory('processFiles', own.fileKey);
      if (files.kind !== 'processFiles' || files.data.status !== 'ready')
        throw new Error('Own process metadata unavailable');
    }
    const members = processes.data.processes.filter((sample) => sample.appKey);
    const groups = Array.from(groupProcesses(processes.data).values());
    if (
      new Set(members.map((member) => member.pid)).size !== members.length ||
      members.some((member) => !member.appName) ||
      groups.reduce((total, group) => total + group.count, 0) !== members.length ||
      groups.some((group) =>
        Object.values(group.metrics).some(
          ({ known, total }) => known > group.count || (known === 0) !== (total == null),
        ),
      )
    )
      throw new Error('Invalid application grouping');
    if (details.viewer === 'Finder') {
      const inventory = await gateway.systemInventory('applications');
      const systemApp =
        inventory.kind === 'applications' &&
        inventory.data.applications.find((app) => app.scope === 'System');
      if (!systemApp || !(await gateway.applicationIcon(systemApp.key)))
        throw new Error('System application icon unavailable');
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
      await probeCleanup(fixture.snapshot, signal);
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
