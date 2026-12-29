/* Generated from Rust. Run pnpm contracts:generate. */

export type SystemInventoryView =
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
      data: ApplicationSize;
      kind: "applicationSize";
    }
  | {
      data: UninstallReview;
      kind: "uninstallReview";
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
export type MemoryPressure = "normal" | "warning" | "critical";
export type ThermalState = "nominal" | "fair" | "serious" | "critical";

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
export interface ResourceSample {
  batteryCharging?: boolean | null;
  batteryPercent?: number | null;
  batteryPresent?: boolean | null;
  corePercent?: (number | null)[] | null;
  cpuPercent?: number | null;
  diskDevices?: DiskDeviceRate[] | null;
  gpuPercent?: number | null;
  memoryActive?: string | null;
  memoryAvailable?: string | null;
  memoryCompressed?: string | null;
  memoryFree?: string | null;
  memoryInactive?: string | null;
  memoryPressure?: MemoryPressure | null;
  memoryTotal?: string | null;
  memoryWired?: string | null;
  networkInterfaceCount?: number | null;
  networkReceiveBytesPerSecond?: string | null;
  networkSendBytesPerSecond?: string | null;
  onAcPower?: boolean | null;
  swapTotal?: string | null;
  swapUsed?: string | null;
  thermalState?: ThermalState | null;
}
export interface DiskDeviceRate {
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
  /**
   * Local, opaque instance identity; never follow a reused PID.
   */
  instanceId?: string | null;
  name: string;
  pid: number;
  readBytesPerSecond?: string | null;
  residentBytes?: string | null;
  writeBytesPerSecond?: string | null;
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
