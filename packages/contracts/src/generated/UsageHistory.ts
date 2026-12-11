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
  bytes: string;
  excluded: string;
  files: string;
  finishedAt?: number | null;
  id: string;
  label: string;
  partial: boolean;
  root: BrowsePath;
  startedAt: number;
  state: string;
}
