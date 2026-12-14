# Phase 18 · Duplicate detection

## Review a folder

Open the folder in Explorer, switch to **Duplicates**, then select **Scan folder**. Scans include subfolders. Cancel stops at the next cooperative checkpoint. Leave the workspace to release the browse snapshot. Another scan replaces the current result across windows.

Under **Scan options and keeper preferences**, exclude up to 64 comma-separated file or folder names at any depth. The comparison ignores case. Turn off photo matching to skip image decoding during the scan. The default distance allows six changed bits out of 64. Choose zero through 16. Smaller values are stricter.

The suggested keeper appears first. Read-only files, multiple links and uncertain link counts take priority. Then the first difference wins among the preferred relative folder (case-sensitive, slash-separated, including its descendants), preferred filename extension (case-insensitive), larger pixel count when enabled and modification date. Newest wins by default. Relative path breaks ties. Settings apply on the next scan.

| Category         | Evidence and actions                                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Exact duplicates | Distinct objects with matching main data streams, verified byte for byte. Compare files within the group and swap sides to choose which to keep. |
| Similar photos   | Direct pairs with matching visual characteristics. Re-encoding or resizing can preserve the signature. Review only.                              |
| Same filename    | Same lowercased leaf name and different contents, with one example per content class. Review only.                                               |
| Hard links       | Multiple paths to one volume and file ID. The object participates once in exact matching. A linked object is never a Trash target.               |

**Show previews** compares rasterized images, up to 2 KiB of plain UTF-8 text or a hexadecimal sample of up to 256 bytes. The display includes size, modification time and available dimensions. An unavailable preview does not imply equal content.

**Review for Trash** displays the two paths. **Move to Trash** confirms one right-hand copy. Cancelling the dialog makes no change. Only an exact, writable copy with one known link qualifies. The operation reopens both files and validates identities, parent identities, sizes, timestamps, link counts, permissions, byte equality and the original digest. A failed check stops the operation. Scan again after a Trash request. If storage disappears, reconnect and reopen the folder first.

## Limits and privacy

- The scanner excludes hidden or protected descendants, placeholders, links to other locations, other volumes, unsupported paths and bidirectional formatting controls in relative names. Depth is bounded at 64. The skipped count includes excluded subtrees and failed checks. Inaccessible roots fail the scan.
- One blocking job per process, 100,000 file records, 32 MiB of relative names, 50,000 similar pairs and 20 million photo search steps. Exceeding a budget returns an error. Narrow the root, lower the threshold or disable photo matching. A blocked OS call can delay cancellation.
- Exact detection groups by size, samples up to 16 KiB at each end without overlap, hashes survivors with BLAKE3 in 256 KiB chunks, then verifies bytes. The main stream excludes resource forks, alternate streams, extended attributes and separate sidecars. Shared extents and Trash retention can affect space savings. No reclaim estimate is promised.
- The isolated preview helper supplies supported raster and embedded RAW previews. The visual hash uses a 9 by 8 luminance grid. Mean RGB channels must each differ by at most 40. Tiny or malformed images can be skipped. Similarity can miss rotations and crops or match unrelated low-detail scenes.
- The webview stores options and the latest 20 completed scan summaries locally, including folder names. **Clear history** removes those summaries. Group members and digests stay in the native process until replacement, a Trash attempt or exit. No new database tables or upload services were added. Existing operation journal retention applies.
- Proposals expire after ten minutes or on a new comparison. The local UI supplies confirmation. This is not an independent OS authorization dialog. There remains a narrow race between the final native checks and the path-based Trash call.

## Validation on Apple Silicon macOS

- The locked Rust workspace suite passed 147 tests. Coverage includes partial fingerprint false positives, forced full-digest collisions, empty files, timestamp-preserving changes, replacement, a changed keeper, hard links, exclusions, cancellation, missing storage simulated by moving a temporary root, and real image-helper output for resized and reversed gradients. A private recycle-bin fixture checks successful movement and a late target mutation. No user files were trashed.
- The renderer suite passed 53 tests. Targeted Playwright tests passed in Chromium and WebKit, four runs in total, covering the workspace, side-by-side comparison, Escape and explicit confirmation. The native smoke probe scanned a disposable folder and read both previews through Tauri. Rust formatting, Clippy, type checks, lint, contract checks, boundary checks and the desktop build were exercised.
- Run `pnpm duplicates:bench` for a release-mode local filesystem test. The generated corpus contains 1,024 files of 128 KiB each, including 256 duplicate pairs. Both runs sampled 1,024 files, fully hashed 512 and verified 256 pairs. Observed scan times were 692 ms and 858 ms. Peak test-process RSS on the instrumented run was 20,398,080 bytes. Timing excludes fixture generation and cleanup, image decoding and UI. Files were recently written and likely cached.
- The macOS execution sandbox prevented the helper from decoding images. The native tests passed outside that sandbox with the application's own helper isolation intact. Windows x64 application and platform library Clippy passed using the BLAKE3 pure Rust feature. This host lacks MSVC assembly tools and Windows headers for a full cross-build. The [native CI matrix](../.github/workflows/validate.yml) runs the locked suites and desktop smoke probe on Windows. Windows runtime behavior, physical drive removal, network storage, real system Trash recovery and large photo libraries remain unverified.
