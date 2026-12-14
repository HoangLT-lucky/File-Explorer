/* Generated from Rust. Run pnpm contracts:generate. */

export interface ArchivePage {
  count: number;
  entries: ArchiveEntry[];
  excerpt?: string | null;
  offset: number;
  output?: string | null;
  parent: string;
  picture?: string | null;
  scan: string;
  total: string;
}
export interface ArchiveEntry {
  bytes: string;
  directory: boolean;
  path: string;
}
