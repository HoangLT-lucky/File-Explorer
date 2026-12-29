/* Generated from Rust. Run pnpm contracts:generate. */

export type Availability = "Local" | "CloudOnly" | "Pinned" | "SyncError" | "Syncing" | "Unknown";
export type CloudReview = "Finder" | "Explorer";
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

export interface UsageFilesPage {
  items: UsageFileView[];
  jobId: string;
  offset: number;
  partial: boolean;
  total: number;
}
export interface UsageFileView {
  accessed?: number | null;
  allocated?: string | null;
  category: string;
  entry: BrowseEntry;
  estimatedReclaimable?: string | null;
  parentPath: BrowsePath;
  usage: string;
}
export interface BrowseEntry {
  availability?: Availability | null;
  bytes?: string | null;
  cloudReview?: CloudReview | null;
  created?: number | null;
  error?: string | null;
  id: string;
  kind: string;
  modified?: number | null;
  name: string;
  path: BrowsePath;
  permissions?: string | null;
  readOnly?: boolean | null;
}
