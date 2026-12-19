/* Generated from Rust. Run pnpm contracts:generate. */

/**
 * Native code units are transported losslessly; labels must never be used as identity.
 */
export type BrowsePath =
  | {
      Unix: number[];
    }
  | {
      Windows: number[];
    };

export interface ShellVolumes {
  complete: boolean;
  labels: string[];
  managed?: ManagedLocation[];
  unavailableCount: number;
  volumes?: VolumeView[];
}
export interface ManagedLocation {
  label: string;
  path: BrowsePath;
}
export interface VolumeView {
  available?: string | null;
  capacityError: boolean;
  filesystem?: string | null;
  kind: string;
  label: string;
  mount: BrowsePath;
  /**
   * Observed mount-root object identity; not a persistent physical disk UUID.
   */
  mountIdentity?: string | null;
  total?: string | null;
  used?: string | null;
}
