/* Generated from Rust. Run pnpm contracts:generate. */

export interface DuplicatePage {
  blockedReason?: string | null;
  distance?: number | null;
  exact: number;
  group: number;
  hashed: number;
  links: number;
  members: number;
  name: number;
  pair: DuplicateItem[];
  proposal?: string | null;
  sampled: number;
  scan: string;
  similar: number;
  skipped: number;
  trashed: boolean;
  visited: number;
}
export interface DuplicateItem {
  bytes: string;
  dimensions?: string | null;
  excerpt?: string | null;
  index: number;
  links?: number | null;
  modified: number;
  path: string;
  picture?: string | null;
}
