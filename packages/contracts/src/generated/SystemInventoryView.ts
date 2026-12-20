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
      data: ApplicationSize;
      kind: "applicationSize";
    };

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
  cpuPercent?: number | null;
  memoryActive?: string | null;
  memoryAvailable?: string | null;
  memoryCompressed?: string | null;
  memoryFree?: string | null;
  memoryTotal?: string | null;
  memoryWired?: string | null;
}
export interface ApplicationSize {
  complete: boolean;
  files: number;
  logicalBytes: string;
}
