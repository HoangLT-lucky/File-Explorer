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
  growth?: UsageGrowth[];
  scans: UsageHistoryEntry[];
}
export interface UsageGrowth {
  dailyIds: string[];
  forecast?: UsageForecast | null;
}
export interface UsageForecast {
  bytesPerDay: string;
  days: number;
  samples: number;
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
  rootIdentity?: string | null;
  startedAt: number;
  state: string;
  volumeAvailable?: string | null;
  volumeTotal?: string | null;
}
export interface UsageCategoryView {
  bytes: string;
  files: string;
  name: string;
}
