/* Generated from Rust. Run pnpm contracts:generate. */

export interface UsageFilesRequest {
  category?: string | null;
  days: number;
  jobId: string;
  minBytes?: string | null;
  mode: string;
  offset: number;
  /**
   * Optional filename substring, applied before pagination.
   */
  query?: string | null;
  requestId: string;
  version: number;
}
