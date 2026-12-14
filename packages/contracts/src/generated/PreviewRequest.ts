/* Generated from Rust. Run pnpm contracts:generate. */

export interface PreviewRequest {
  image?: ImageRequest | null;
  index: number;
  page: number;
  requestId: string;
  snapshot: string;
  version: number;
}
export interface ImageRequest {
  fullRaw?: boolean;
  metadataOnly?: boolean;
  prefetch: boolean;
  tile?: ImageTile | null;
}
export interface ImageTile {
  sample: number;
  x: number;
  y: number;
}
