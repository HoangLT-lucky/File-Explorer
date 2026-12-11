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
  catalogCount?: number;
  catalogPartial?: boolean;
  categories?: UsageCategoryView[];
  errors: string;
  excluded: string;
  exclusionReasons?: {
    [k: string]: string;
  };
  files: string;
  finished: boolean;
  jobId?: string | null;
  nodes: UsageNodeView[];
  observedExcludedBytes?: string;
  partial: boolean;
  state?: string;
}
export interface UsageCategoryView {
  bytes: string;
  files: string;
  name: string;
}
export interface UsageNodeView {
  bytes: string;
  name: string;
  parent?: number | null;
  path: BrowsePath;
}
