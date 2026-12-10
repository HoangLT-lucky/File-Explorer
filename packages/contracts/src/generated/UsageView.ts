/* Generated from Rust. Run pnpm contracts:generate. */

/**
 * Native code units are transported losslessly; labels must never be used as identity.
 */
export type BrowsePath =
  | {
      Unix: number[];
    }
  | {
      Windows: number[];
    };

export interface UsageView {
  errors: string;
  excluded: string;
  files: string;
  finished: boolean;
  jobId?: string | null;
  nodes: UsageNodeView[];
  partial: boolean;
}
export interface UsageNodeView {
  bytes: string;
  name: string;
  parent?: number | null;
  path: BrowsePath;
}
