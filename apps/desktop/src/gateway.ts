import { directoryChanged, volumesChanged } from './monitoring';
import { convertFileSrc, invoke, isTauri } from '@tauri-apps/api/core';
import { parseStatus, type FoundationStatus, type FoundationRequest } from '@explorer/contracts';
function request(): FoundationRequest {
  return { version: 1, requestId: crypto.randomUUID() };
}
export async function getStatus(): Promise<FoundationStatus> {
  if (!isTauri()) throw new Error('Native desktop required');
  return parseStatus(await invoke<unknown>('foundation_status', { request: request() }));
}
export type ThumbnailScrollProbe = {
  frames: number;
  p95Ms: number;
  over50Ms: number;
  firstImageMs: number;
  items: number;
};

export type RecoveryReport = {
  unclean: boolean;
  restoredBackup: boolean;
  cacheRepairs: number;
  interrupted: number | null;
};
export async function smokeStage(
  smokeStage:
    | 'ActivityOverview'
    | 'ActivityProcesses'
    | 'ActivityApplications'
    | 'ActivityStartup'
    | 'ActivityDiagnostics'
    | 'ActivityHistory'
    | 'ActivityTasks'
    | 'ActivityComplete'
    | 'Frames'
    | 'PauseFixture'
    | 'ShutdownReview'
    | 'ResumeFixture'
    | 'Windows'
    | 'Storage'
    | 'NativeItem'
    | 'Duplicates'
    | 'Cleanup'
    | 'CleanupPlan'
    | 'CleanupDeferred'
    | 'CleanupPreview'
    | 'Search'
    | 'Previews',
) {
  await invoke('frontend_ready', { request: request(), smokeStage });
}

export async function announceReady(thumbnailScroll?: ThumbnailScrollProbe) {
  return invoke<RecoveryReport | null>('frontend_ready', { request: request(), thumbnailScroll });
}

import { listen } from '@tauri-apps/api/event';
import {
  parseVolumes,
  parseShell,
  parseTaskManager,
  type ShellState,
  type SaveShellRequest,
  type TaskManagerRequest,
  type TaskControlRequest,
} from '@explorer/contracts';
export async function restoreShell() {
  if (!isTauri()) throw new Error('Native desktop required');
  return parseShell(await invoke<unknown>('shell_restore', { request: request() }));
}
export async function saveShell(state: ShellState) {
  const payload: SaveShellRequest = { ...request(), state };
  await invoke('shell_save', { request: payload });
}
export async function taskStatus(afterSequence = '0') {
  const payload: TaskManagerRequest = { ...request(), afterSequence };
  return parseTaskManager(await invoke<unknown>('task_manager_status', { request: payload }));
}
export async function controlTask(jobId: string, action: TaskControlRequest['action']) {
  const payload: TaskControlRequest = { ...request(), jobId, action };
  await invoke('task_manager_control', { request: payload });
}
export async function simulateJob() {
  return invoke<string>('simulate_job', { request: request() });
}
type CloseReply =
  | { kind: 'review'; token: string }
  | { kind: 'windowBusy' }
  | { kind: 'closing' }
  | { kind: 'checkpoint'; attempt: string };
function closeReply(value: unknown): CloseReply {
  if (value && typeof value === 'object' && 'kind' in value) {
    if (value.kind === 'closing' || value.kind === 'windowBusy') return { kind: value.kind };
    if (
      value.kind === 'review' &&
      'token' in value &&
      typeof value.token === 'string' &&
      /^[1-9]\d{0,19}$/.test(value.token)
    )
      return { kind: 'review', token: value.token };
    if (
      value.kind === 'checkpoint' &&
      'attempt' in value &&
      typeof value.attempt === 'string' &&
      /^[1-9]\d{0,19}$/.test(value.attempt)
    )
      return { kind: 'checkpoint', attempt: value.attempt };
  }
  throw new Error('Invalid shutdown response');
}
export async function quitShell(cancelToken?: string) {
  return closeReply(await invoke('shell_quit', { request: request(), cancelToken }));
}
export async function quitIdle() {
  const reply = await invoke<{ kind: unknown }>('shell_quit', {
    request: request(),
    checkOnly: true,
  });
  if (reply?.kind !== 'idle' && reply?.kind !== 'busy') throw new Error('Invalid shutdown status');
  return reply.kind === 'idle';
}
export async function dismissQuit(dismissToken: string) {
  await invoke('shell_quit', { request: request(), dismissToken });
}
export async function shellEvents(command: (id: string) => void, changed: () => void) {
  if (!isTauri()) return () => {};
  const stops: (() => void)[] = [];
  try {
    stops.push(
      await listen<unknown>('shell-command', (e) => {
        if (typeof e.payload === 'string') command(e.payload);
      }),
    );
    stops.push(await listen<unknown>('directory-changed', (e) => directoryChanged(e.payload)));
    stops.push(
      await listen('volumes-changed', () => {
        volumeEpoch++;
        volumesChanged();
        command('volumes-changed');
      }),
    );
    for (const event of ['tauri://resize', 'tauri://move'])
      stops.push(await listen(event, changed));
  } catch (error) {
    stops.forEach((stop) => stop());
    throw error;
  }
  return () => stops.forEach((stop) => stop());
}

export async function reportProbe(
  metrics: Omit<import('@explorer/contracts').ShellProbeRequest, 'version' | 'requestId'>,
) {
  return invoke<{ path: BrowsePage['path']; scrollDirectory: string | null; search: boolean }>(
    'shell_probe',
    {
      request: { ...request(), ...metrics },
    },
  );
}

// A mount event may wake several windows while the native provider is busy.
async function withAdmissionRetry<T>(run: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
    try {
      return await run();
    } catch (error) {
      if (
        attempt >= 4 ||
        !error ||
        typeof error !== 'object' ||
        !('retryable' in error) ||
        error.retryable !== true
      )
        throw error;
      await new Promise((resolve) => setTimeout(resolve, 100 * 2 ** attempt));
    }
  }
}
let volumeRequest: Promise<ReturnType<typeof parseVolumes>> | undefined;
let volumeEpoch = 0;
let volumeRequestEpoch = 0;
export function loadVolumes(): Promise<ReturnType<typeof parseVolumes>> {
  if (volumeRequest && volumeRequestEpoch !== volumeEpoch)
    return volumeRequest.catch(() => undefined).then(() => loadVolumes());
  volumeRequestEpoch = volumeEpoch;
  volumeRequest ??= withAdmissionRetry(() =>
    invoke<unknown>('shell_volumes', { request: request() }),
  )
    .then(parseVolumes)
    .finally(() => {
      volumeRequest = undefined;
    });
  return volumeRequest;
}

import { parseBrowse, type BrowseRequest } from '@explorer/contracts';
export async function browseDirectory(
  options: Omit<BrowseRequest, 'version' | 'requestId'>,
  signal?: AbortSignal,
) {
  if (!isTauri()) throw new Error('Open the native desktop application to browse files.');
  const identity = request();
  const cancel = () => {
    void invoke('cancel_browse', { request: identity }).catch(() => {});
  };
  if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    return parseBrowse(
      await withAdmissionRetry(
        () => invoke<unknown>('browse_directory', { request: { ...identity, ...options } }),
        signal,
      ),
    );
  } finally {
    signal?.removeEventListener('abort', cancel);
  }
}

import {
  parseUsage,
  type BrowsePage,
  type UsageRequest,
  type UsageRevealRequest,
} from '@explorer/contracts';
export async function storageUsage(
  root: BrowsePage['path'] | null = null,
  options: Omit<UsageRequest, 'version' | 'requestId' | 'root'> = {},
) {
  const payload: UsageRequest = { ...request(), root, ...options };
  return parseUsage(await invoke<unknown>('storage_usage', { request: payload }));
}
export async function revealStorageFile(jobId: string, entryId: string) {
  const payload: UsageRevealRequest = { ...request(), jobId, entryId };
  await invoke('storage_reveal', { request: payload });
}

import { parseUsageFiles, parseUsageHistory } from '@explorer/contracts';
export async function storageFiles(
  jobId: string,
  mode: 'large' | 'unused' | 'downloads',
  days: number,
  offset: number,
  filters?: { query?: string; category?: string; minBytes?: string },
) {
  return parseUsageFiles(
    await invoke<unknown>('storage_files', {
      request: { ...request(), jobId, mode, days, offset, ...filters },
    }),
  );
}
export async function storageHistory() {
  return parseUsageHistory(await invoke<unknown>('storage_history', { request: request() }));
}

export async function releaseDirectory(snapshot: string) {
  await invoke('release_browse', { request: { version: 1, requestId: snapshot } });
}

export async function openWindow(state: ShellState) {
  await invoke('shell_open_window', { request: { ...request(), state } });
}
export async function closeWindow() {
  return closeReply(await invoke('shell_close_window', { request: request() }));
}

export async function quitReady(attempt: string, saved: boolean) {
  await invoke('shell_quit_ready', { request: request(), attempt, saved });
}

export type ConflictDecision = {
  index: number;
  choice: 'skip' | 'both' | 'replace' | 'rename';
  remaining: boolean;
  name?: string;
};
export type FileResponse = {
  plan?: string;
  operation?: string;
  transferBytes?: string;
  available?: string | null;
  verifiedFiles?: number;
  removal?: string | null;
  trashed?: boolean;
  items?: { from: string | null; to: string | null; conflict: boolean }[];
  history?: string[];
  interrupted?: number;
  undo?: string | null;
  bytes?: number;
  total?: number;
  itemsDone?: number;
  count?: number;
  speed?: number;
  remaining?: number | null;
  paused?: boolean;
};
export function fileOperation(
  action: string,
  options: {
    snapshot?: string;
    indices?: number[];
    names?: string[];
    plan?: string;
    confirmation?: string;
    decisions?: ConflictDecision[];
  } = {},
) {
  return invoke<FileResponse>('file_operation', {
    request: { ...request(), action, ...options },
  }).catch((error: unknown) => {
    if (
      error &&
      typeof error === 'object' &&
      'message' in error &&
      typeof error.message === 'string'
    )
      throw new Error(error.message);
    throw new Error('File operation unavailable. Refresh the folder and review the journal.');
  });
}

export async function loadThumbnail(
  snapshot: string,
  index: number,
  pixels: number,
  prefetch: boolean,
  signal: AbortSignal,
): Promise<string | undefined> {
  if (!isTauri() || signal.aborted) return;
  const identity = request();
  const cancel = () => {
    void invoke('cancel_thumbnail', { request: identity }).catch(() => {});
  };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    const ready = await withAdmissionRetry(
      () =>
        invoke<boolean>('thumbnail_request', {
          request: { ...identity, snapshot, index, pixels, prefetch },
        }),
      signal,
    );
    return !signal.aborted && ready ? convertFileSrc(identity.requestId, 'thumbnail') : undefined;
  } finally {
    signal.removeEventListener('abort', cancel);
  }
}

import { parsePreview, type PreviewRequest } from '@explorer/contracts';
import { getCurrentWindow } from '@tauri-apps/api/window';

export function isPrimaryWindow() {
  return isTauri() && getCurrentWindow().label === 'main';
}

export async function loadPreview(
  snapshot: string,
  index: number,
  page: number,
  signal: AbortSignal,
  image?: PreviewRequest['image'],
) {
  const identity = request();
  const cancel = () => {
    void invoke('cancel_preview', { request: identity }).catch(() => {});
  };
  signal.addEventListener('abort', cancel, { once: true });
  const payload: PreviewRequest = {
    ...identity,
    snapshot,
    index,
    page,
    ...(image ? { image } : {}),
  };
  const view = parsePreview(
    await withAdmissionRetry(
      () => invoke<unknown>('preview_request', { request: payload }),
      signal,
    ).finally(() => {
      // Property scans share one signal. Completed scans have no resource to release.
      if (image?.metadataOnly) signal.removeEventListener('abort', cancel);
    }),
  );
  if (signal.aborted) {
    cancel();
    throw new DOMException('Cancelled', 'AbortError');
  }
  const url =
    view.playback || view.kind === 'image' || view.kind === 'pdf'
      ? convertFileSrc(identity.requestId, 'preview')
      : undefined;
  return { ...view, url };
}

// Restore only the window state changed by this preview.
export async function enterPreviewFullscreen() {
  const window = getCurrentWindow();
  if (await window.isFullscreen()) return;
  await window.setFullscreen(true);
  return () => window.setFullscreen(false);
}

export function exportPhotoXmp(
  snapshot: string,
  index: number,
  mark: import('./photography/model').Mark,
) {
  return invoke<void>('export_photo_xmp', {
    request: {
      ...request(),
      snapshot,
      index,
      rating: mark.rating,
      color: mark.color,
      flag: mark.flag,
    },
  });
}

import { Channel } from '@tauri-apps/api/core';
import { parseSearch, type SearchRequest, type SearchPage } from '@explorer/contracts';

export async function searchFiles(
  options: Omit<SearchRequest, 'version' | 'requestId'>,
  signal: AbortSignal,
  receive: (page: SearchPage) => void,
) {
  const identity = request();
  const progress = new Channel<unknown>();
  let live = true;
  progress.onmessage = (data) => {
    if (live && !signal.aborted) receive(parseSearch(data));
  };
  const cancel = () => {
    void invoke('cancel_search', { request: identity }).catch(() => {});
  };
  if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
  signal.addEventListener('abort', cancel, { once: true });
  try {
    return parseSearch(
      await invoke<unknown>('file_search', { request: { ...identity, ...options }, progress }),
    );
  } finally {
    live = false;
    signal.removeEventListener('abort', cancel);
  }
}

import {
  parseCleanup,
  parseArchive,
  type ArchiveRequest,
  type CleanupRequest,
  parseDuplicates,
  type DuplicateRequest,
} from '@explorer/contracts';
export async function duplicateFiles(
  snapshot: string,
  action: DuplicateRequest['action'],
  signal: AbortSignal,
  notify: (stage: string) => void,
) {
  const page = parseDuplicates(await folderRequest('duplicates', snapshot, action, signal, notify));
  for (const item of page.pair)
    if (item.picture) item.picture = convertFileSrc(item.picture, 'thumbnail');
  return page;
}
export async function storageCleanup(
  snapshot: string,
  action: CleanupRequest['action'],
  signal: AbortSignal,
  notify: (stage: string) => void,
  controls?: (pause: (paused: boolean) => Promise<void>) => void,
) {
  const page = parseCleanup(
    await folderRequest('storage_cleanup', snapshot, action, signal, notify, controls),
  );
  for (const item of page.items)
    if (item.picture) item.picture = convertFileSrc(item.picture, 'thumbnail');
  return page;
}
async function folderRequest(
  command: 'duplicates' | 'storage_cleanup' | 'archive_management',
  snapshot: string,
  action: DuplicateRequest['action'] | CleanupRequest['action'] | ArchiveRequest['action'],
  signal: AbortSignal,
  notify: (stage: string) => void,
  controls?: (pause: (paused: boolean) => Promise<void>) => void,
) {
  const identity = request();
  const progress = new Channel<string>();
  let live = true;
  const pause = async (paused: boolean) => {
    if (!live || signal.aborted) return;
    await invoke('storage_cleanup', {
      request: { ...identity, snapshot, action: { type: 'pause', paused } },
      progress: new Channel<string>(),
    });
  };
  progress.onmessage = (message) => {
    if (live && !signal.aborted && typeof message === 'string') {
      if (command === 'storage_cleanup' && action.type === 'scan') controls?.(pause);
      notify(message);
    }
  };
  const cancel = () => {
    void invoke('cancel_duplicates', { request: identity }).catch(() => {});
  };
  signal.throwIfAborted();
  signal.addEventListener('abort', cancel, { once: true });
  try {
    return await invoke<unknown>(command, { request: { ...identity, snapshot, action }, progress });
  } finally {
    live = false;
    signal.removeEventListener('abort', cancel);
  }
}

export async function manageArchive(
  snapshot: string,
  action: ArchiveRequest['action'],
  signal: AbortSignal,
  notify: (stage: string) => void,
) {
  const page = parseArchive(
    await folderRequest('archive_management', snapshot, action, signal, notify),
  );
  if (page.picture) page.picture = convertFileSrc(page.picture, 'thumbnail');
  return page;
}

export function downloadItem(snapshot: string, index: number, entryId: string) {
  const payload: import('@explorer/contracts').DownloadRequest = {
    ...request(),
    snapshot,
    index,
    entryId,
    confirmed: true,
  };
  return invoke<void>('download_item', { request: payload });
}

export type NativeTarget = { snapshot: string; index: number; entryId: string };
export type NativeDetails = {
  viewer: 'Finder' | 'Explorer';
  association: string | null;
  permissions: string | null;
  owner: string | null;
  readOnly: boolean;
  preview: boolean;
  canOpen: boolean;
};
export type NativeAction = 'describe' | 'icon' | 'open' | 'preview' | 'reveal' | 'reviewCloud';
export async function nativeItem<A extends NativeAction>(target: NativeTarget, action: A) {
  type Result = A extends 'describe' ? NativeDetails : A extends 'icon' ? ArrayBuffer : null;
  const value = await invoke<unknown>('native_item', {
    request: { ...request(), ...target, action },
  });
  if (action === 'describe') {
    const item = value as Partial<NativeDetails> | null;
    if (
      !item ||
      !['Finder', 'Explorer'].includes(item.viewer ?? '') ||
      ![item.association, item.permissions, item.owner].every(
        (v) => v === null || typeof v === 'string',
      ) ||
      ![item.readOnly, item.preview, item.canOpen].every((v) => typeof v === 'boolean')
    )
      throw new Error('Invalid native capabilities');
  } else if (action === 'icon' && (!(value instanceof ArrayBuffer) || value.byteLength > 4194304)) {
    throw new Error('Invalid icon');
  }
  return value as Result;
}

import { parseSystemInventory, type SystemInventoryRequest } from '@explorer/contracts';
export async function applicationIcon(appKey: string): Promise<string> {
  if (!isTauri()) throw new Error('Native desktop required');
  const data = await invoke<unknown>('application_icon', { request: { ...request(), appKey } });
  if (
    !(data instanceof ArrayBuffer) ||
    data.byteLength > 512 * 1024 ||
    new Uint8Array(data, 0, Math.min(data.byteLength, 8)).join(',') !== '137,80,78,71,13,10,26,10'
  )
    throw new Error('Invalid application icon');
  // PNG data URLs are already permitted by the desktop image policy.
  const src = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(new Blob([data], { type: 'image/png' }));
  });
  const image = new Image();
  image.src = src;
  await image.decode();
  return src;
}

type ApplicationAction = 'revealApplication' | 'applicationSize' | 'uninstallReview';
type InventoryArguments =
  | [
      action: Exclude<
        SystemInventoryRequest['action'],
        | ApplicationAction
        | 'setActivityRetention'
        | 'nativeUninstall'
        | 'processFiles'
        | 'requestRestart'
        | 'requestGracefulQuit'
        | 'reviewForceQuit'
      >,
    ]
  | [action: 'setActivityRetention', change: NonNullable<SystemInventoryRequest['retention']>]
  | [action: ApplicationAction, appKey: string]
  | [action: 'reviewForceQuit', quitKey: string, forceKey: string]
  | [action: 'requestGracefulQuit' | 'requestRestart', quitKey: string]
  | [action: 'processFiles', fileKey: string]
  | [action: 'nativeUninstall', appKey: string | undefined];

export async function systemInventory(...[action, key, forceKey]: InventoryArguments) {
  if (!isTauri()) throw new Error('Native desktop required');
  const response = parseSystemInventory(
    await invoke<unknown>('system_inventory', {
      request:
        action === 'setActivityRetention'
          ? { ...request(), action, retention: key }
          : action === 'reviewForceQuit'
            ? { ...request(), action, quitKey: key, forceKey }
            : action === 'requestGracefulQuit' || action === 'requestRestart'
              ? { ...request(), action, quitKey: key }
              : action === 'processFiles'
                ? { ...request(), action, fileKey: key }
                : { ...request(), action, appKey: key ?? null },
    }),
  );
  if (response.kind !== action) throw new Error('Unexpected system inventory response.');
  if (
    (response.kind === 'activityRetention' || response.kind === 'setActivityRetention') &&
    ![100, 250, 500].includes(response.data)
  )
    throw Error('Invalid retention.');

  if (
    response.kind === 'activityHistory' &&
    (![100, 250, 500].includes(response.data.limit) ||
      response.data.events.length > response.data.limit ||
      response.data.events.some(
        (event) =>
          !Number.isSafeInteger(event.timestampMs) ||
          event.timestampMs > 8_640_000_000_000_000 ||
          event.timestampMs < 0 ||
          !Number.isSafeInteger(event.durationMs) ||
          event.durationMs < 0 ||
          event.durationMs > 0xffffffff ||
          (event.reference != null &&
            (!Number.isSafeInteger(event.reference) ||
              event.reference < 0 ||
              event.reference > 0xffffffff)),
      ))
  ) {
    throw new Error('Invalid history.');
  }
  if (response.kind === 'processFiles' && response.data.status === 'ready') {
    const files = response.data.files;
    if (
      files.length > 64 ||
      files.some(
        (file) =>
          !file.name ||
          file.name.length > 255 ||
          file.name === '.' ||
          file.name === '..' ||
          /[\\/\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(file.name),
      )
    ) {
      throw new Error('Invalid process file metadata.');
    }
  }
  return response;
}
