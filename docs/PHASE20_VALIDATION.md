# Phase 20 · Archive management

## Use Archives in Explorer

1. Select an archive and click **Archives**. Enter the password if needed. Review **Archive limits** before choosing **Open archive**. A failed integrity, safety or limit check stops the operation.
2. Click a folder to enter it or **Up** to return. Pages show up to 64 entries. Select a file name to preview supported images, the first page of a PDF, text, source code or delimited data. Other files show an inert text or hexadecimal sample. Previews accept members up to 32 MiB. No file is launched.
3. Check up to 256 files or folders across pages. **Extract selected** includes descendants and preserves relative paths. **Extract all** covers the entire archive, including other pages. Enter a new folder name in the current Explorer directory. **Stop** reports a conflict and allows a new name. **Keep both** tries numbered names.
4. To create an archive, select up to 256 files and folders in Explorer, open **Archives** and choose **Create**. Selected directories include hidden descendants. Links, special files, unavailable placeholders and volume crossings fail the operation. Enter a base name and choose a format. The application adds the extension.
5. Use **Cancel operation** or Escape during a job. Cancellation is cooperative. A blocked filesystem call, key derivation, compression or publication can delay it. Check the reported output if cancellation coincides with the final rename. Close the dialog to refresh after a successful write.

| Container   | Creation                               | Password support                                     |
| ----------- | -------------------------------------- | ---------------------------------------------------- |
| ZIP         | Stored or DEFLATE levels 1–9           | AES-256 for new file contents. Names remain visible. |
| TAR         | Uncompressed                           | None                                                 |
| TAR.GZ, TGZ | GZIP levels 0–9                        | None                                                 |
| GZIP, GZ    | One regular file, levels 0–9           | None                                                 |
| 7Z          | LZMA2 presets 0–6, independent streams | AES-256 including the header                         |

The provider accepts classic single-disk ZIP with an index up to 8 MiB, ordinary TAR files and directories with bounded GNU long names or local PAX paths, single-stream GZIP, and supported 7Z methods including LZMA and LZMA2. It rejects unsupported codecs, multi-volume and ZIP64 containers, sparse TAR entries and ambiguous paths. Filenames must be portable Unicode. Archive modes, ACLs, alternate streams, resource forks and other metadata are outside the copy scope. Nested archives remain opaque files. There is no in-place editing.

## Resource and security checks

| Limit              |     Default | Native ceiling |
| ------------------ | ----------: | -------------: |
| Explicit entries   |      10,000 |         20,000 |
| Path components    |          32 |             64 |
| One member         |     256 MiB |      2,048 MiB |
| All members        |   1,024 MiB |      2,048 MiB |
| Expansion ratio    |        200× |         2,000× |
| Time per operation | 300 seconds |  1,800 seconds |

The webview remembers numeric settings. The host validates them independently. The member limit must fit within the total. Opening freezes limits for the session. Extraction limits cover the whole input even when extracting a subset. High compression can trigger rejection of a legitimate archive, including one created locally. The ratio check applies on reading. Input size is capped at 2,304 MiB. The catalog admits 40,000 nodes including implicit directories, 8 MiB of paths, 1,024 bytes per path and 255 per component. The 7Z decoder has a 64 MiB limit for metadata and per dictionary or model. This is not a process memory ceiling.

The native session retains a single catalog for up to 30 minutes of authorized use. Opening another archive replaces it. Each preview and extraction checks source identity and streams every payload again, comparing the tree and member hashes before release. Worker progress reports processed KiB. ZIP checks local and central headers, overlaps and per-entry expansion. TAR checks header checksums, extensions, padding and end records. All decoders must produce the expected byte counts. The provider rejects absolute, UNC, drive-relative, traversal, alternate-stream, reserved device, link and colliding entries.

The dialog clears passwords on close and after saving. They travel over local IPC and are excluded from saved preferences and session metadata. The 7Z dependency caches its last derived key in process memory. Plaintext may exist temporarily on disk during preview and extraction. An abrupt process exit or disconnect can leave hidden staging data. Existing output trees are never merged or replaced. See [ADR 0022](adr/0022-archive-management.md) and [dependency notices](ARCHIVE_NOTICES.txt).

## Validation on Apple Silicon macOS

- The locked Rust suite passed 164 tests with five ignored benchmarks. Run `RUST_TEST_THREADS=1 pnpm rust:test` with permission to start the image helper. Two image-related tests failed in a restricted command sandbox and passed with helper access.
- Disposable fixtures covered all five round trips, empty directories, Unicode, selected folders, wrong and missing passwords, encrypted ZIP and 7Z, truncation, CRC corruption, oversized declarations, high compression, entry and depth limits, cancellation, expired deadlines, changed content, conflicts, pre-existing symlinks, link metadata, hostile PAX and GZIP names, Zip Slip and nested archive opacity.
- `pnpm check` passed TypeScript, lint, formatting, 59 frontend tests, contract generation checks and dependency boundaries. Six targeted Chromium and WebKit fixture runs passed across archive browsing, cleanup and file operations. The archive scenario covers inert preview, checked extraction and Escape at 1024 × 768.
- Rust formatting, workspace Clippy, the release desktop build and the native smoke probe passed. The native probe creates an encrypted ZIP from two generated files, opens it through a fresh snapshot, checks text and decoded image dimensions and extracts one member. Vite flagged the main JavaScript chunk above 500 kB.
- `pnpm archive:bench` measured 591 ms to create a level-6 ZIP, 42 ms to validate and catalog it and 143 ms to extract it. Peak process RSS was 18,792,448 bytes. One release run used 512 generated files totaling 32 MiB on local storage. Fixture setup and UI were excluded. Data was likely cached.
- Windows x64 application and platform library Clippy passed with pure Rust BLAKE3. Native Windows behavior remains unverified here. The [existing CI matrix](../.github/workflows/validate.yml) runs Rust tests and the updated native smoke probe on Windows and macOS. Further qualification should cover abrupt termination, disk exhaustion, removable and network media, Windows reparse points and broader third-party archives.
