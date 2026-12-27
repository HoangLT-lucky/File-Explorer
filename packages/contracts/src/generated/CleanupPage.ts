/* Generated from Rust. Run pnpm contracts:generate. */

export type CleanupOutcome = "moved" | "blocked" | "uncertain" | "notStarted";

export interface CleanupPage {
  categories: CleanupCategory[];
  count: number;
  estimate?: string | null;
  execution?: CleanupExecution | null;
  files: number;
  groups: number;
  items: CleanupItem[];
  logical: string;
  moved: number;
  proposal?: string | null;
  scan: string;
  skipped: number;
  stopped: boolean;
}
export interface CleanupCategory {
  advice: string;
  count: number;
  name: string;
}
export interface CleanupExecution {
  journalIncomplete: boolean;
  results: CleanupResult[];
}
export interface CleanupResult {
  outcome: CleanupOutcome;
  path: string;
}
export interface CleanupItem {
  allocated?: string | null;
  bytes: string;
  categories: string[];
  caution: boolean;
  excerpt?: string | null;
  index: number;
  keeper?: string | null;
  modified: number;
  path: string;
  picture?: string | null;
  reason: string;
  selectable: boolean;
}
