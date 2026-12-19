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
  /**
   * Optional expected mount-root object identity for explicit volume analysis.
   */
  expectedRootIdentity?: string | null;
  focus?: number;
  offset?: number;
  requestId: string;
  root?: BrowsePath | null;
  scanId?: string | null;
  version: number;
}
