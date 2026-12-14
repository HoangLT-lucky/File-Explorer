# ADR 0017 — Folder culling and opt-in RAW rendering

## Decision

Reuse directory snapshots, the thumbnail cache and the Phase 14 viewer. The Photography tab reads a bounded group of native entries, presents virtual rows, and schedules one cancellable metadata request at a time. A review session holds the current ordered set stable while a rating or flag changes. Returning to the sheet evaluates the filters again.

ImageIO and WIC supply metadata without an overview PNG. macOS reads container properties with a RAW type hint from the broker, since a JPEG inside an ARW may have no EXIF. The default display uses the embedded image. A separate explicit sensor request renders a region through Core Image or a WIC frame. The helper accepts the existing inherited read handle. Higher memory use warrants exclusive scheduler admission and a separate footprint ceiling. No process persists between decodes.

Use IndexedDB for the local, folder-scoped catalog, following the webview storage pattern for layouts. A single read-modify-write transaction serializes a batch and a BroadcastChannel announces commits to other windows. This avoids sending large selections or capture data across IPC. The native SQLite ratings table remains separate. IndexedDB depends on the lifetime of the local webview profile. Large catalogs will benefit from indexed per-photo records and migration to the storage worker.

XMP import uses an explicit file picker. Export is a separate native capability. Only an authorized image index and validated marks cross the bridge. Native code derives the sibling name and creates a new file exclusively, preserving other applications' packets. A browser download alone depends on webview download delegation and cannot reliably place the file next to its source.

## Consequences

Originals stay read-only. Metadata availability, color rendition and sensor decoding vary by installed system codecs. Collections do not follow renames or moves. Pairing and filters operate on the current group, which bounds renderer memory but can split companions. See [acceptance evidence and limits](../PHASE15_VALIDATION.md).
