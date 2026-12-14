/* Generated from Rust. Run pnpm contracts:generate. */

export type ArchiveAction =
  | {
      index: number;
      limits: ArchiveLimits;
      password: string;
      type: "open";
    }
  | {
      offset: number;
      parent: string;
      scan: string;
      type: "list";
    }
  | {
      password: string;
      path: string;
      scan: string;
      type: "preview";
    }
  | {
      all: boolean;
      both: boolean;
      name: string;
      password: string;
      paths: string[];
      scan: string;
      type: "extract";
    }
  | {
      both: boolean;
      format: ArchiveFormat;
      indices: number[];
      level: number;
      limits: ArchiveLimits;
      name: string;
      password: string;
      type: "create";
    };
export type ArchiveFormat = "Zip" | "Tar" | "TarGz" | "Gzip" | "Seven";

export interface ArchiveRequest {
  action: ArchiveAction;
  requestId: string;
  snapshot: string;
  version: number;
}
export interface ArchiveLimits {
  depth: number;
  entries: number;
  memberMib: number;
  ratio: number;
  seconds: number;
  totalMib: number;
}
