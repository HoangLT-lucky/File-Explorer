import type { ProcessInventory } from './ProcessTable';
import { appendPoint, numberValue } from './monitor-model';
import type { ChartPoint } from '@explorer/ui';

export type Process = ProcessInventory['processes'][number];
type History = Record<'cpu' | 'memory' | 'read' | 'write', ChartPoint[]>;
export type ProcessSelection = {
  last: Process;
  at: number;
  status: 'observed' | 'notObserved' | 'replaced' | 'gap' | 'unverified';
  history: History;
};
function historySample(history: History, at: number, p?: Process): History {
  return {
    cpu: appendPoint(history.cpu, at, numberValue(p?.cpuPercent)),
    memory: appendPoint(history.memory, at, numberValue(p?.residentBytes)),
    read: appendPoint(history.read, at, numberValue(p?.readBytesPerSecond)),
    write: appendPoint(history.write, at, numberValue(p?.writeBytesPerSecond)),
  };
}
export function selectProcess(p: Process, at: number): ProcessSelection {
  return {
    last: p,
    at,
    status: 'observed',
    history: historySample({ cpu: [], memory: [], read: [], write: [] }, at, p),
  };
}
export function updateProcess(
  previous: ProcessSelection | undefined,
  at: number,
  inventory?: ProcessInventory,
): ProcessSelection | undefined {
  if (!previous || previous.status === 'replaced' || previous.status === 'unverified')
    return previous;
  const candidate = inventory?.supported
    ? inventory.processes.find((p) => p.pid === previous.last.pid)
    : undefined;
  if (candidate && previous.last.instanceId && candidate.instanceId === previous.last.instanceId) {
    return {
      last: candidate,
      at,
      status: 'observed',
      history: historySample(previous.history, at, candidate),
    };
  }
  const status = !inventory?.supported
    ? 'gap'
    : !previous.last.instanceId || (candidate && !candidate.instanceId)
      ? 'unverified'
      : candidate
        ? 'replaced'
        : 'notObserved';
  return { ...previous, status, history: historySample(previous.history, at) };
}

export const monitorReasons = {
  system: 'System or privileged process',
  critical: 'Critical process',
  securityService: 'Security service',
  fileExplorer: 'File Explorer',
  otherUser: 'Owned by another user',
  ownerUnknown: 'Owner unknown',
  identityUnknown: 'Identity unverified',
  protectionUnknown: 'Protection status unknown',
  controlsDisabled: 'Process controls disabled',
} satisfies Record<ProcessSelection['last']['monitorOnlyReason'], string>;

export function systemProtected(p: Process) {
  return (
    p.pid <= 1 ||
    p.owner === 'privileged' ||
    p.monitorOnlyReason === 'critical' ||
    p.monitorOnlyReason === 'system' ||
    p.monitorOnlyReason === 'securityService'
  );
}

export function processFileKey(p: Process) {
  return !systemProtected(p) &&
    p.owner === 'currentUser' &&
    p.instanceId &&
    (p.monitorOnlyReason === 'protectionUnknown' ||
      p.monitorOnlyReason === 'fileExplorer' ||
      p.monitorOnlyReason === 'controlsDisabled') &&
    p.fileKey &&
    /^[a-f0-9]{32}$/i.test(p.fileKey)
    ? p.fileKey
    : undefined;
}

export function photoProfile(p: Process) {
  return p.owner === 'currentUser' &&
    p.instanceId &&
    p.appKey &&
    p.appName &&
    p.pid > 1 &&
    (p.monitorOnlyReason === 'protectionUnknown' || p.monitorOnlyReason === 'controlsDisabled')
    ? p.creativeProfile
    : undefined;
}

export function controlReason(p: Process) {
  return photoProfile(p)
    ? 'Photo and video work may be in progress'
    : monitorReasons[p.monitorOnlyReason];
}

// This only offers a native review. The host makes the decision on fresh evidence.
export function quitReviewKey(p: Process) {
  return !p.creativeProfile &&
    p.monitorOnlyReason === 'protectionUnknown' &&
    p.owner === 'currentUser' &&
    p.instanceId &&
    p.pid > 1 &&
    p.appKey &&
    p.quitKey &&
    /^[a-f0-9]{48}$/i.test(p.quitKey)
    ? p.quitKey
    : undefined;
}
