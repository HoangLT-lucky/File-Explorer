/* Generated from Rust. Run pnpm contracts:generate. */

export type DuplicateAction =
  | {
      exclusions: string[];
      folder: string;
      format: string;
      oldest: boolean;
      resolution: boolean;
      threshold?: number | null;
      type: "scan";
    }
  | {
      group: number;
      left: number;
      preview: boolean;
      right: number;
      scan: string;
      type: "compare";
    }
  | {
      confirmation: string;
      proposal: string;
      scan: string;
      type: "trash";
    };

export interface DuplicateRequest {
  action: DuplicateAction;
  requestId: string;
  snapshot: string;
  version: number;
}
