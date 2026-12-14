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

export interface UsageRequest {
  conservative?: boolean;
  exclusions?: string[];
  focus?: number;
  offset?: number;
  requestId: string;
  root?: BrowsePath | null;
  scanId?: string | null;
  version: number;
}
