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

export interface SearchPage {
  changed: number;
  hits: SearchHit[];
  more: boolean;
  skipped: number;
  source: string;
  updated?: number | null;
  visited: number;
  watching: boolean;
}
export interface SearchHit {
  bytes: string;
  kind: string;
  modified?: number | null;
  parent: BrowsePath;
  rating: number;
  relative: string;
}
