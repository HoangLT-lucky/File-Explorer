/* Generated from Rust. Run pnpm contracts:generate. */

export type SystemInventoryView =
  | {
      data: number;
      kind: "activityRetention";
    }
  | {
      data: number;
      kind: "setActivityRetention";
    }
  | {
      data: ActivityHistory;
      kind: "activityHistory";
    }
  | {
      data: DiagnosticSnapshot;
      kind: "diagnostics";
    }
  | {
      data: StartupInventory;
      kind: "startup";
    }
  | {
      data: boolean;
      kind: "openStartupSettings";
    }
  | {
      data: ApplicationInventory;
      kind: "applications";
    }
  | {
      data: ResourceSample;
      kind: "resources";
    }
  | {
      data: ProcessInventory;
      kind: "processes";
    }
  | {
      data: ProcessFiles;
      kind: "processFiles";
    }
  | {
      data: GracefulQuitResult;
      kind: "requestGracefulQuit";
    }
  | {
      data: RestartResult;
      kind: "requestRestart";
    }
  | {
      data: ForceQuitResult;
      kind: "reviewForceQuit";
    }
  | {
      data: ApplicationSize;
      kind: "applicationSize";
    }
  | {
      data: UninstallReview;
      kind: "uninstallReview";
    }
  | {
      data: boolean;
      kind: "revealApplication";
    }
  | {
      data: boolean;
      kind: "nativeUninstall";
    }
  | {
      data: boolean;
      kind: "openStorageSettings";
    }
  | {
      data: boolean;
      kind: "openSnapshotTools";
    }
  | {
      data: boolean;
      kind: "openBackupSettings";
    };
export type AuditAction =
  | "pause"
  | "resume"
  | "cancel"
  | "forget"
  | "quit"
  | "forceQuit"
  | "restart"
  | "diagnostics"
  | "inspectFiles"
  | "startupSettings";
export type AuditConfirmation = "notRequired" | "notReached" | "confirmed" | "notConfirmed" | "unavailable";
export type AuditError =
  | "invalidRequest"
  | "forbidden"
  | "busy"
  | "cancelled"
  | "internal"
  | "policy"
  | "changed"
  | "expired"
  | "refused"
  | "stillRunning"
  | "activity"
  | "exitUnverified"
  | "reopenBlocked"
  | "reopenFailed"
  | "launchUnverified"
  | "unsupported"
  | "unavailable";
export type AuditPolicy =
  "taskState" | "verifiedApplication" | "failedQuitAndIdle" | "verifiedRelaunch" | "readOnly" | "nativeSettings";
export type AuditResult =
  | "accepted"
  | "exited"
  | "restarted"
  | "captured"
  | "partial"
  | "opened"
  | "cancelled"
  | "blocked"
  | "failed"
  | "unverified"
  | "unsupported";
export type AuditTarget = "task" | "application" | "process" | "system";
export type GpuIssue = "unsupported" | "noAccelerator" | "multipleAccelerators" | "counterUnavailable";
export type MemoryPressure = "normal" | "warning" | "critical";
export type ThermalState = "nominal" | "fair" | "serious" | "critical";
export type CreativeProfile = "lightroom" | "photoshop" | "luminar" | "captureOne" | "premiere" | "resolve";
export type MonitorOnlyReason =
  | "system"
  | "critical"
  | "securityService"
  | "fileExplorer"
  | "otherUser"
  | "ownerUnknown"
  | "identityUnknown"
  | "protectionUnknown"
  | "controlsDisabled";
export type ProcessOwner = "currentUser" | "otherUser" | "privileged";
export type ProcessStatus = "starting" | "runnable" | "sleeping" | "stopped" | "zombie";
export type ProcessFiles =
  | {
      complete: boolean;
      files: ProcessFile[];
      status: "ready";
    }
  | {
      status: "denied";
    }
  | {
      status: "stale";
    }
  | {
      status: "unavailable";
    }
  | {
      status: "unsupported";
    };
export type GracefulQuitResult =
  | (
      | "blocked"
      | "cancelled"
      | "expired"
      | "changed"
      | "refused"
      | "exited"
      | "stillRunning"
      | "unverified"
      | "unsupported"
    )
  | {
      reviewAvailable: {
        forceKey: string;
      };
    };
export type RestartResult =
  | "blocked"
  | "cancelled"
  | "changed"
  | "expired"
  | "refused"
  | "stillRunning"
  | "exitUnverified"
  | "reopenBlocked"
  | "reopenFailed"
  | "launchUnverified"
  | "restarted"
  | "unsupported";
export type ForceQuitResult =
  | "blocked"
  | "cancelled"
  | "expired"
  | "changed"
  | "activity"
  | "refused"
  | "exited"
  | "stillRunning"
  | "unverified"
  | "unsupported";

export interface ActivityHistory {
  events: AuditEvent[];
  limit: number;
  missedWrites: boolean;
}
/**
 * Only categorical data and bounded numeric references may leave the history store.
 */
export interface AuditEvent {
  action: AuditAction;
  confirmation: AuditConfirmation;
  durationMs: number;
  error?: AuditError | null;
  policy: AuditPolicy;
  reference?: number | null;
  result: AuditResult;
  target: AuditTarget;
  timestampMs: number;
}
export interface DiagnosticSnapshot {
  host: ResourceSample;
  inventory: ProcessInventory;
}
export interface ResourceSample {
  batteryCharging?: boolean | null;
  batteryPercent?: number | null;
  batteryPresent?: boolean | null;
  corePercent?: (number | null)[] | null;
  /**
   * Busy time as a percentage of all host CPU time.
   */
  cpuPercent?: number | null;
  cpuSystemPercent?: number | null;
  cpuUserPercent?: number | null;
  diskDevices?: DiskDeviceRate[] | null;
  gpuIssue?: GpuIssue | null;
  gpuPercent?: number | null;
  memoryActive?: string | null;
  memoryAvailable?: string | null;
  memoryCompressed?: string | null;
  memoryFileBacked?: string | null;
  memoryFree?: string | null;
  memoryInactive?: string | null;
  memoryPressure?: MemoryPressure | null;
  memoryPurgeable?: string | null;
  memorySystemCache?: string | null;
  memoryTotal?: string | null;
  memoryWired?: string | null;
  networkInterfaceCount?: number | null;
  networkReceiveBytesPerSecond?: string | null;
  networkSendBytesPerSecond?: string | null;
  onAcPower?: boolean | null;
  powerSaver?: boolean | null;
  swapTotal?: string | null;
  swapUsed?: string | null;
  thermalState?: ThermalState | null;
  thermalSupported?: boolean | null;
}
export interface DiskDeviceRate {
  aggregate?: boolean;
  capacityBytes?: string | null;
  id: string;
  name: string;
  readBytesPerSecond?: string | null;
  writeBytesPerSecond?: string | null;
}
export interface ProcessInventory {
  complete: boolean;
  processes: ProcessSample[];
  supported: boolean;
  unavailable: number;
}
export interface ProcessSample {
  appKey?: string | null;
  appName?: string | null;
  cpuPercent?: number | null;
  cpuTimeMs?: string | null;
  /**
   * Local inference from a matched bundle. Never authority for process actions.
   */
  creativeProfile?: CreativeProfile | null;
  fileKey?: string | null;
  /**
   * Local, opaque instance identity; never follow a reused PID.
   */
  instanceId?: string | null;
  monitorOnlyReason: MonitorOnlyReason;
  name: string;
  owner?: ProcessOwner | null;
  parentPid?: number | null;
  pid: number;
  quitKey?: string | null;
  readBytesPerSecond?: string | null;
  residentBytes?: string | null;
  startedUnixMs?: string | null;
  status?: ProcessStatus | null;
  threadCount?: number | null;
  writeBytesPerSecond?: string | null;
}
export interface StartupInventory {
  complete: boolean;
  entries: StartupEntry[];
  supported: boolean;
}
export interface StartupEntry {
  name: string;
  scope: string;
}
export interface ApplicationInventory {
  applications: InstalledApplication[];
  complete: boolean;
  supported: boolean;
}
export interface InstalledApplication {
  key: string;
  location: string;
  name: string;
  scope: string;
}
export interface ProcessFile {
  descriptor: number;
  logicalBytes?: string | null;
  name: string;
}
export interface ApplicationSize {
  complete: boolean;
  files: number;
  logicalBytes: string;
}
export interface UninstallReview {
  complete: boolean;
  supportFolders: string[];
}
