/* Generated from Rust. Run pnpm contracts:generate. */

export type CleanupAction =
  | {
      exclusions: string[];
      type: "scan";
    }
  | {
      category: string;
      days: number;
      offset: number;
      scan: string;
      type: "list";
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

export interface CleanupRequest {
  action: CleanupAction;
  requestId: string;
  snapshot: string;
  version: number;
}
