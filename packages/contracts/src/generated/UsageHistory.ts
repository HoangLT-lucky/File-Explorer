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

export interface UsageHistory {
  scans: UsageHistoryEntry[];
}
export interface UsageHistoryEntry {
  allocated?: string | null;
  bytes: string;
  categories?: UsageCategoryView[];
  directories?: string | null;
  excluded: string;
  files: string;
  finishedAt?: number | null;
  id: string;
  label: string;
  partial: boolean;
  policy?: string | null;
  root: BrowsePath;
  startedAt: number;
  state: string;
}
export interface UsageCategoryView {
  bytes: string;
  files: string;
  name: string;
}
