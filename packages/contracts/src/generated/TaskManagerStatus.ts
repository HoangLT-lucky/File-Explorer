/* Generated from Rust. Run pnpm contracts:generate. */

export type JobFailure = "Cancelled" | "Transient" | "Permanent" | "WorkerPanicked" | "DependencyFailed";
export type JobKind =
  | "DirectoryScan"
  | "Thumbnail"
  | "Preview"
  | "Metadata"
  | "Copy"
  | "Move"
  | "Delete"
  | "Hash"
  | "SearchIndex"
  | "DiskUsage"
  | "DuplicateDetection"
  | "ArchiveExtraction";
export type JobPriority = "Background" | "Normal" | "High" | "Interactive";
export type JobState =
  | "Queued"
  | "Waiting"
  | "Running"
  | "Cancelling"
  | "PauseRequested"
  | "Paused"
  | "RetryWaiting"
  | "Succeeded"
  | "Failed"
  | "Cancelled";

export interface TaskManagerStatus {
  events: TaskEvent[];
  jobs: JobView[];
  latestSequence: string;
  resyncRequired: boolean;
  version: number;
}
export interface TaskEvent {
  job: JobView;
  removed: boolean;
  sequence: string;
}
export interface JobView {
  attempt: number;
  completed: string;
  destinationName?: string | null;
  error?: JobFailure | null;
  id: string;
  kind: JobKind;
  pauseSupported: boolean;
  priority: JobPriority;
  sourceName?: string | null;
  state: JobState;
  total?: string | null;
}
