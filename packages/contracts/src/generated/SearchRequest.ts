/* Generated from Rust. Run pnpm contracts:generate. */

export type SearchMode = "direct" | "native" | "indexed" | "refresh" | "rebuild" | "clear";

export interface SearchRequest {
  content: boolean;
  exclusions: string[];
  /**
   * Omitted means recursive, for compatibility with existing clients.
   */
  includeSubfolders?: boolean | null;
  marks: SearchMark[];
  mode: SearchMode;
  offset: number;
  query: string;
  requestId: string;
  snapshot: string;
  version: number;
}
export interface SearchMark {
  key: string;
  rating: number;
  tags: string;
}
