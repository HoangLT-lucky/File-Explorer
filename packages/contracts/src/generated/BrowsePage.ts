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

export interface BrowsePage {
  entries: BrowseEntry[];
  errors: string;
  location: string;
  offset: number;
  parent?: BrowsePath | null;
  partial: boolean;
  path: BrowsePath;
  snapshot: string;
  total: number;
}
export interface BrowseEntry {
  bytes?: string | null;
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
