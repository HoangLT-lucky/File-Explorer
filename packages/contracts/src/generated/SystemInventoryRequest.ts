/* Generated from Rust. Run pnpm contracts:generate. */

export type InventoryAction =
  | "activityRetention"
  | "setActivityRetention"
  | "activityHistory"
  | "diagnostics"
  | "startup"
  | "openStartupSettings"
  | "applications"
  | "resources"
  | "processes"
  | "processFiles"
  | "requestGracefulQuit"
  | "requestRestart"
  | "reviewForceQuit"
  | "applicationSize"
  | "uninstallReview"
  | "revealApplication"
  | "nativeUninstall"
  | "openStorageSettings"
  | "openSnapshotTools"
  | "openBackupSettings";

export interface SystemInventoryRequest {
  action: InventoryAction;
  appKey?: string | null;
  fileKey?: string | null;
  forceKey?: string | null;
  quitKey?: string | null;
  requestId: string;
  retention?: RetentionChange | null;
  version: number;
}
export interface RetentionChange {
  expected: number;
  limit: number;
}
