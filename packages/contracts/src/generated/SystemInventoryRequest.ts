/* Generated from Rust. Run pnpm contracts:generate. */

export type InventoryAction =
  "applications" | "resources" | "processes" | "applicationSize" | "uninstallReview" | "nativeUninstall";

export interface SystemInventoryRequest {
  action: InventoryAction;
  appKey?: string | null;
  requestId: string;
  version: number;
}
