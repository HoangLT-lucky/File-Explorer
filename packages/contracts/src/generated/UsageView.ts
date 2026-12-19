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
  ages?: UsageCategoryView[];
  catalogCount?: number;
  catalogPartial?: boolean;
  categories?: UsageCategoryView[];
  childCount?: number;
  errors: string;
  estimatedReclaimable?: string | null;
  excluded: string;
  exclusionReasons?: {
    [k: string]: string;
  };
  files: string;
  finished: boolean;
  focus?: number;
  hardLinks?: string;
  issues?: string[];
  jobId?: string | null;
  largest?: UsageNodeView[];
  nodes: UsageNodeView[];
  observed?: string;
  observedExcludedBytes?: string;
  partial: boolean;
  permissionErrors?: string;
  sharedClones?: string;
  state?: string;
  unknownIdentity?: string;
  /**
   * Identity requested at the start of a whole-volume scan.
   */
  volumeIdentity?: string | null;
}
export interface UsageCategoryView {
  bytes: string;
  files: string;
  name: string;
}
export interface UsageNodeView {
  allocated?: string | null;
  bytes: string;
  directBytes?: string;
  directories?: string;
  files?: string;
  id?: number;
  name: string;
  parent?: number | null;
  path: BrowsePath;
}
