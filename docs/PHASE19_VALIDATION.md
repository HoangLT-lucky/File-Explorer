# Phase 19 · Storage management

## Review a folder

1. Open **Storage → Storage Overview**. The latest disk analysis and mounted volumes appear alongside cleanup recommendations. **Analyze current folder** starts the separate metadata-only analyzer. **Duplicate Files** opens side-by-side duplicate comparison for the current Explorer folder.
2. Choose the current folder, Downloads, or a folder added to the Review Queue. **Manage exclusions** shares the disk analyzer’s list of names. Cleanup accepts up to 64 names of 128 bytes each, one per line, matched case-insensitively below the root.
3. Select **Scan for cleanup**. This reads local file contents to verify matches. The dashboard shows logical bytes counted once per file identity, exact groups, and an estimate for eligible lower-risk copies in the current filter. Each file appears once in a result list even if several categories apply.
4. Choose a recommendation or filter by category and days since modification. **Preview** shows a supported image, an inert text sample or a hexadecimal sample. Select up to 32 eligible files across pages and filters. Nothing is preselected.
5. **Preview cleanup plan** checks each selected file and shows the entire selection, including hidden-by-filter rows, with content samples, reasons, keeper paths when available and a selection-specific estimate. Check the folder and every path. Acknowledge caution items separately. Escape or Cancel closes the dialog without moving anything. Only **Move to Trash** submits the plan.
6. Review **Cleanup History** for the latest 100 journaled attempts and their last recorded states. Use the native Trash or Recycle Bin for recovery. A stop can leave earlier moves in place. Check actual locations after an interruption. Scan again after a Trash request or when returning to the workspace.

## Categories and evidence

| Category              | Evidence                                                                                |
| --------------------- | --------------------------------------------------------------------------------------- |
| User-selected folders | Eligible scan scope, including review-only entries, largest files first                 |
| Large files           | At least 100,000,000 logical bytes                                                      |
| Old files             | Last modified at least 180 days before the scan. This says nothing about last use.      |
| Empty directories     | No directory entries at all, including hidden and excluded entries. Review only.        |
| Duplicate files       | Separate objects with equal main streams, verified byte for byte. One keeper is locked. |
| Downloads             | Files under a Downloads path component                                                  |
| Temporary files       | Temp folders or extensions such as TMP, PART and CRDOWNLOAD                             |
| Application caches    | Recognized cache directory names in the selected tree. Review only.                     |
| Logs                  | Log directories and LOG or ETL extensions                                               |
| Installers            | Installer and executable extensions, including DMG, PKG, MSI and EXE                    |
| Archives              | Archive and disk-image extensions, including ZIP, TAR, 7Z and ISO                       |
| Videos                | Video extensions, including MOV, MP4, MKV and M4V                                       |
| Photos                | Photo and RAW extensions, including HEIC, JPEG, DNG, NEF and ARW                        |

Directory and extension hints can misclassify files. They never authorize removal. **Safe to review** includes verified ordinary copies and certain read-only review outcomes such as empty folders. **Caution** covers unique files, logs, temporary items, caches, read-only files and uncertain or multiple links. Linked, read-only and unknown-link files cannot be selected. Matching main streams can have different resource forks, alternate streams, tags or sidecars.

## Safety and coverage

- Cleanup always skips protected roots and descendants, including system and application support locations, Library, AppData, hidden items, packages, links to other locations, placeholders and other volumes. It does not crawl protected cache or temporary stores. There is no privileged sweep, recursive folder removal, permanent-delete fallback or automatic Trash emptying.
- Estimates use reported private bytes where available, capped at allocation, or reported allocation when full sharing is not established. Missing allocation or a known clone without private bytes makes a contributing estimate unknown. The plan includes all eligible selected files. Compression, shared blocks, snapshots and retained Trash can reduce actual recovery to zero.
- A scan admits up to 100,000 file and empty-directory records, 32 MiB of relative paths and depth 64. Results are paged by 32. Narrow the scope after a limit error. The skipped count covers exclusions and failed checks, including duplicate reads. Unreadable files cannot pass plan verification. Cancel is cooperative and a blocked filesystem call can delay it.
- One blocking operation runs across cleanup and duplicate comparison. One active cleanup report is retained per process until replacement, a Trash attempt or exit. Leaving the dashboard releases its browse snapshot. Review tokens are window- and snapshot-bound and expire after ten minutes. Confirmation occurs in the app. Each move passes through the normal journal, which persists local paths. No plan is replayed on restart.
- The final native path-based Trash call can race external filesystem changes. A multi-file plan is not atomic. A failure before journal admission produces no history row. See [ADR 0021](adr/0021-storage-cleanup.md).

## Validation

On Apple Silicon macOS, the locked Rust suite passed 153 tests with `RUST_TEST_THREADS=1 pnpm rust:test`. A parallel run encountered a transient journal lock in the existing cut-and-paste test. The native helper needed access outside the command sandbox. Coverage includes all 13 categories, hidden and excluded children, protected roots, age boundaries, missing allocation, retained originals, hard links, alias rejection, cancellation, stale keepers, missing acknowledgment, replay, expiry, timestamp-preserving edits and persistent journal outcomes.

The renderer passed 56 tests. Ten targeted Playwright runs passed across Chromium and WebKit, covering disk analysis, duplicate comparison and cleanup. Browser fixtures verify filter requests, disabled targets, preview, Escape, caution acknowledgment, confirmation and history. The release desktop smoke test uses disposable files and stops at the native plan preview. The existing operation engine tests exercise successful movement with a private recycle bin. No user files were moved or removed.

Run `pnpm cleanup:bench` for a disposable 128 MiB corpus of 1,024 files including 256 duplicate pairs. The final release run took 991 ms through the first page and 20 ms to prepare 17 selected previews. Peak process RSS was 21,004,288 bytes. Timing excludes fixture setup, UI and Trash. Newly written files were likely cached.

Rust formatting and Clippy, TypeScript, lint, generated contracts, dependency boundaries and the desktop release build were checked. Windows x64 application and platform library Clippy passed with the pure Rust BLAKE3 feature. The [native CI matrix](../.github/workflows/validate.yml) runs the desktop tests and smoke probe on Windows. Native Windows behavior, physical disconnects, actual Trash recovery and performance on network volumes remain unverified.
