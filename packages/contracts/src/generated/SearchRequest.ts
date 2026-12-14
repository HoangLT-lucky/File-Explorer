/* Generated from Rust. Run pnpm contracts:generate. */

export type SearchMode = "direct" | "native" | "indexed" | "refresh" | "rebuild" | "clear";

export interface SearchRequest {
  content: boolean;
  exclusions: string[];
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
