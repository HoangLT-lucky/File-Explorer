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

export interface BrowseRequest {
  descending: boolean;
  foldersFirst?: boolean;
  group?: string;
  includeHidden?: boolean;
  location: string;
  offset: number;
  path?: BrowsePath | null;
  query: string;
  requestId: string;
  snapshot?: string | null;
  sort: string;
  version: number;
}
