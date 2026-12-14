# ADR 0022 — Read-only archive trees and exclusive publication

Accepted 2026-12-14. Extends [native operations](0006-native-paths-and-operation-journal.md).

## Decision

Use a read-only application catalog with implicit folders, portable component validation and BLAKE3 member hashes. The native adapter streams from an identity-checked folder selection. Opening validates every payload before returning a page. Preview and extraction repeat the scan and check the catalog, including hashes, before returning any content or publishing. This makes solid archives, sequential TAR and seekable ZIP behave consistently. It also makes previews proportional to the whole archive.

A single blocking worker slot is shared with cleanup and duplicate scans. Bind the active catalog to a window and live snapshot. Store limits with it. The renderer chooses server-validated virtual names and a single output leaf. No transport command accepts extraction paths or arbitrary commands. Static preview providers consume a bounded temporary file. Images and PDF first pages go through the existing helper and short-lived resource protocol. Embedded archives receive no recursive decoding.

Creation and extraction take the operations writer lock. Extract into a fresh sibling directory, create only new ordinary files and directories and discard archive modes, links and extended attributes. Reuse only folders created by the same operation. Check the parent identity and use no-follow descriptor-relative creation on macOS or a pinned parent handle on Windows. Publish using the native exclusive same-volume rename. A conflict stops the job or generates a numbered name. There is no overwrite, merge, in-place edit, permanent delete or automatic launch.

## Codecs and licensing

The allowlist covers ZIP, TAR, TAR.GZ, GZIP and 7Z. TGZ and GZ are filename aliases. ZIP uses zip 9.9.0 (MIT) with DEFLATE and AES support. TAR uses tar 0.4.46 (MIT or Apache-2.0) for headers and writing. Existing flate2 supplies GZIP. Sevenz-rust2 0.28.0 and lzma-rust2 0.26.1 use Apache-2.0. Enable compression, AES and DEFLATE without the general extraction utilities. No shell codec, system archive tool or extra container format is enabled. See [license texts for the new locked dependencies](../ARCHIVE_NOTICES.txt). Review licensing and hostile-input coverage before adding formats.

## Consequences

Hard bounds and fail-closed handling exclude some legitimate archives. A process crash can leave a hidden staging directory. Never replay or automatically purge it. Filesystems that lack exclusive rename may refuse publication. The OS and local filesystem remain trusted for identity and rename semantics. Concurrent hostile changes by another process with write access remain a risk, especially for path-based publication. Archive parsing happens in the native process. Moving codecs behind a resource-limited worker would improve crash and CPU isolation. See [Phase 20](../PHASE20_VALIDATION.md).
