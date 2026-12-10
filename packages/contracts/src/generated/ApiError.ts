/* Generated from Rust. Run pnpm contracts:generate. */

export type ErrorCode = "InvalidRequest" | "Forbidden" | "Busy" | "Cancelled" | "Internal";

export interface ApiError {
  code: ErrorCode;
  message: string;
  retryable: boolean;
}
