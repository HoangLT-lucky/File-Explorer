/* Generated from Rust. Run pnpm contracts:generate. */

export interface PreviewView {
  error?: string | null;
  extension: string;
  image?: ImageInfo | null;
  kind: string;
  pages: number;
  playback: boolean;
  rows?: string[][] | null;
  searchable: boolean;
  text?: string | null;
  zoom: boolean;
}
export interface ImageInfo {
  fields: [string, string, string][];
  height: number;
  histogram: number[][];
  orientation: number;
  profile: string;
  raw: boolean;
  width: number;
}
