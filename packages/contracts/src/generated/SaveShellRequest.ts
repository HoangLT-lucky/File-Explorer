/* Generated from Rust. Run pnpm contracts:generate. */

export interface SaveShellRequest {
  requestId: string;
  state: ShellState;
  version: number;
}
export interface ShellState {
  activeTab: number;
  height: number;
  maximized: boolean;
  previewOpen: boolean;
  previewWidth: number;
  sessionData?: string | null;
  sidebarOpen: boolean;
  sidebarWidth: number;
  tabs: string[];
  version: number;
  width: number;
  x?: number | null;
  y?: number | null;
}
