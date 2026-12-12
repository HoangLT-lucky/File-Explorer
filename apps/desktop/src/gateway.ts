import { directoryChanged, volumesChanged } from './monitoring';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { parseStatus, type FoundationStatus, type FoundationRequest } from '@explorer/contracts';
function request(): FoundationRequest {
  return { version: 1, requestId: crypto.randomUUID() };
}
export async function getStatus(): Promise<FoundationStatus> {
  if (!isTauri()) throw new Error('Native desktop required');
  return parseStatus(await invoke<unknown>('foundation_status', { request: request() }));
}
export async function announceReady(): Promise<void> {
  await invoke('frontend_ready', { request: request() });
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
export async function taskStatus() {
  const payload: TaskManagerRequest = { ...request(), afterSequence: '0' };
  return parseTaskManager(await invoke<unknown>('task_manager_status', { request: payload }));
}
export async function controlTask(jobId: string, action: TaskControlRequest['action']) {
  const payload: TaskControlRequest = { ...request(), jobId, action };
  await invoke('task_manager_control', { request: payload });
}
export async function simulateJob() {
  await invoke('simulate_job', { request: request() });
}
export async function quitShell() {
  await invoke('shell_quit', { request: request() });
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
  await invoke('shell_probe', { request: { ...request(), ...metrics } });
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
export function loadVolumes() {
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

import { parseUsage, type BrowsePage } from '@explorer/contracts';
export async function storageUsage(root: BrowsePage['path'] | null = null) {
  return parseUsage(await invoke<unknown>('storage_usage', { request: { ...request(), root } }));
}

import { parseUsageFiles, parseUsageHistory } from '@explorer/contracts';
export async function storageFiles(
  jobId: string,
  mode: 'large' | 'unused' | 'downloads',
  days: number,
  offset: number,
) {
  return parseUsageFiles(
    await invoke<unknown>('storage_files', {
      request: { ...request(), jobId, mode, days, offset },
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
  await invoke('shell_close_window', { request: request() });
}

export async function quitReady() {
  await invoke('shell_quit_ready', { request: request() });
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
  return invoke<FileResponse>('file_operation', { request: { ...request(), action, ...options } });
}
