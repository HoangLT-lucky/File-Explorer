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

export interface BrowsePage {
  entries: BrowseEntry[];
  errors: string;
  location: string;
  offset: number;
  parent?: BrowsePath | null;
  partial: boolean;
  path: BrowsePath;
  provider?: StorageProvider | null;
  snapshot: string;
  total: number;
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
export interface StorageProvider {
  available?: string | null;
  availableSpace: boolean;
  delete: boolean;
  label: string;
  list: boolean;
  offlineAccess: boolean;
  preview: boolean;
  read: boolean;
  rename: boolean;
  search: boolean;
  trash: boolean;
  watch: boolean;
  write: boolean;
}
