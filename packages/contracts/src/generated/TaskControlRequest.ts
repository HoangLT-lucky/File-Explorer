/* Generated from Rust. Run pnpm contracts:generate. */

export type TaskAction = "Cancel" | "Pause" | "Resume" | "Forget";

export interface TaskControlRequest {
  action: TaskAction;
  jobId: string;
  requestId: string;
  version: number;
}
