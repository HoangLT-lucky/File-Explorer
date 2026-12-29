/* Generated from Rust. Run pnpm contracts:generate. */

export type CleanupAction =
  | {
      exclusions: string[];
      mode?: CleanupMode | null;
      type: "scan";
    }
  | {
      paused: boolean;
      type: "pause";
    }
  | {
      category: string;
      days: number;
      offset: number;
      scan: string;
      type: "list";
      view?: CleanupView | null;
    }
  | {
      index: number;
      scan: string;
      type: "preview";
    }
  | {
      indices: number[];
      scan: string;
      type: "plan";
    }
  | {
      caution: boolean;
      confirmation: string;
      proposal: string;
      scan: string;
      type: "trash";
    };
export type CleanupMode =
  | {
      type: "quick";
    }
  | {
      type: "deep";
    }
  | {
      minimumMiB: number;
      type: "custom";
    }
  | {
      type: "safe";
    }
  | {
      type: "recovery";
    };
export type CleanupRisk = "all" | "verified" | "caution" | "protected";
export type CleanupSort = "largest" | "smallest" | "name" | "oldest" | "newest";

export interface CleanupRequest {
  action: CleanupAction;
  requestId: string;
  snapshot: string;
  version: number;
}
export interface CleanupView {
  minimumMib: number;
  pathContains: string;
  risk: CleanupRisk;
  sort: CleanupSort;
}
