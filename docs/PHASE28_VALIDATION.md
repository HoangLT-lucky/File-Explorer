# Phase 28 · Smart Disk Cleanup

## 28.0 · Architecture audit

**Baseline** — File Explorer 0.3.0, `main` at `ad1b4c3`, 2026-12-27 on Apple Silicon. This is a read-only review of existing behavior. No cleanup rule, permission, migration or command was added.

**Recommendation** — Share scoped metadata between Disk Analyzer and Cleanup Review. Keep content reads opt-in and require fresh native checks for every proposed action. A volume selected for analysis must never change the folder approved for cleanup.

[Phase 27](PHASE27_VALIDATION.md) records milestones through 27.4 and outstanding regression work. The later macOS redesign includes Cleanup Review. Its presence alone does not close 27.5–27.9. In the separate FE backlog, FE-28.0 overlaps the proposed 28.1 index, FE-28.1 overlaps safety and execution, and FE-29.3/29.4 overlap cleanup and duplicates. Preserve those IDs and share the implementation.

## Feature matrix

| Area                           | Existing behavior and evidence                                                                                                                                                                                                                                                                                             | Remaining work                                                                                                                                                                                        |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 28.1 · Disk accounting         | [UsageScan](../crates/application/src/disk_usage/scan.rs) reads up to four streams of 256 entries per step. It bounds the in-memory tree, identity set and top-file catalog. [The desktop host](../apps/desktop/src-tauri/src/usage.rs) schedules a pausable job and saves summaries.                                      | Capture observations before ranking drops smaller files. A summary or a top-files page cannot establish complete coverage.                                                                            |
| 28.1 · Persistence             | [StorageWorker](../crates/infrastructure/src/storage/worker.rs) owns SQLite on a dedicated thread with a 64-entry queue. The generic FileMetadata collection has no production scanner feeding it. [Search](../crates/infrastructure/src/search/mod.rs) maintains its own policy-bound SQLite and Tantivy generations.     | Add bounded storage queries and separately disposable observations. Keep search consent, text extraction and durable user settings independent.                                                       |
| 28.1–3 · Changes               | [Folder monitoring](../crates/platform/src/monitoring.rs) reconciles nonrecursive snapshots. [Search](../crates/platform/src/search.rs) uses a recursive dirty signal.                                                                                                                                                     | Track coverage and checkpoints per volume and scope. Reconcile on gaps, disconnect or changed root identity. Neither watcher provides durable replay today.                                           |
| 28.2–5 · Eligibility           | [Scope::for_cleanup](../crates/platform/src/search.rs) checks ancestors, residency, type, protected names and volume. [Cleanup analysis](../apps/desktop/src-tauri/src/duplicates/cleanup/mod.rs) walks again, capped at 100,000 records and 32 MiB of relative paths.                                                     | Keep the stricter scope. Require positive ownership, activity, provider and version evidence before introducing app-specific actions. Add scan modes and pause support for cleanup.                   |
| 28.6 · Review                  | [CleanupDashboard](../apps/desktop/src/cleanup/CleanupDashboard.tsx) separates preview, selection and acknowledgment. [Application policy](../crates/application/src/cleanup.rs) supplies 13 overlapping categories, 32-row pages and a 32-item plan limit.                                                                | Explain each rule and protection. Show logical bytes, allocation, estimated recovery, pending Trash and observed free-space change separately. Preserve unknown values.                               |
| 28.7 · Execution               | The host consumes a single-use plan with a ten-minute lifetime, checks targets and keepers and calls [journaled Trash](../apps/desktop/src-tauri/src/operations.rs). [macOS](../crates/platform/src/macos.rs) checks file references. [Windows](../crates/platform/src/windows/shell.rs) uses a recycle guard and receipt. | Exercise replacement, changed permissions, unavailable Trash, cancellation between items and interrupted recovery on native hosts. Refuse uncertain targets. Keep permanent deletion outside cleanup. |
| 28.8–14 · Rules and duplicates | [Duplicate detection](../crates/application/src/duplicates/mod.rs) samples, hashes and compares streams. Cleanup retains a keeper. The current manual workflow also allows some unique files after caution acknowledgment.                                                                                                 | Keep duplicate retention and protect originals, sidecars, backups and projects. Category hints and equal bytes alone cannot authorize automatic action. No validated app-rule registry was found.     |
| 28.15–21 · Optimization        | Scan history, file transfers, provider checks and process inventory exist as separate features.                                                                                                                                                                                                                            | No demonstrated end-to-end recovery forecast, scheduled smart scan or process-aware cleanup. Keep these proposals separate from the initial index.                                                    |
| 28.22–26 · Qualification       | Existing fixture tests, benchmarks and [native CI](../.github/workflows/validate.yml) provide a baseline.                                                                                                                                                                                                                  | Measure large collections, validate native safety and accessibility, and resolve open regressions before release.                                                                                     |

## Evidence for rules and adapters

- [Apple cache locations](https://developer.apple.com/documentation/foundation/url/cachesdirectory) depend on sandbox context. Preserve the existing Library exclusion. A directory called Caches does not establish ownership, app version or safe disposal.
- [Microsoft Storage Sense](https://support.microsoft.com/en-us/windows/experience/storage-filemanagement/manage-drive-space-with-storage-sense) treats Downloads and cloud content as configurable choices. Keep these outside generic age-based removal. Modification time gives no proof of last use.
- [Adobe Lightroom Classic](https://helpx.adobe.com/lightroom-classic/desktop/technical-support/performance-guidelines/optimize-performance-lightroom.html) places preview data beside the catalog by default. Offer guidance on the application's preview settings. Exclude catalogs, originals, Smart Previews and sidecars from generic rules.
- [Foundation Trash](https://developer.apple.com/documentation/foundation/filemanager/trashitem%28at%3Aresultingitemurl%3A%29) can return a renamed destination. [Windows recycle flags](https://learn.microsoft.com/en-us/windows/win32/api/shobjidl_core/nf-shobjidl_core-ifileoperation-setoperationflags) express a requested action. Preserve available receipts and report uncertain outcomes. Neither API proves freed space.

These sources support exclusions and adapter choices. No browser, developer or creative-app deletion rule has the required version, resolver, retention, exclusions, impact and recovery evidence. No third-party rule lists were imported.

## Dependencies and design

Both lockfiles match the [license inventory](THIRD_PARTY_LICENSES.tsv) by package name and version for 589 external Cargo entries and 285 npm entries. Reuse rusqlite 0.41.0 (MIT), notify 8.2.0 (CC0-1.0), blake3 1.8.9 (CC0 or Apache alternatives), objc2 0.6.5 (MIT) and windows 0.101.0 (MIT or Apache-2.0). No additional SQLite binding, traversal library or Trash wrapper is needed for this audit. This check covers declared licenses and inventory drift. Distribution review remains open.

Reuse [semantic tokens](../packages/ui/src/tokens.css), the shared icon family and [Storage navigation](../apps/desktop/src/features/storage-views.ts). The existing shell supports 640 × 480. Retain that minimum and include the proposed 900 × 600 and 1440 × 900 sizes in testing. Keep preview separate from selection and retain keyboard focus restoration.

## Proposed acceptance tests for 28.1

1. Feed one metadata walk to two compatible consumers. Count directory reads and prove that an unchanged, fully covered scope needs no second walk or content reads. Narrower exclusions, incomplete coverage and different root identities must never silently broaden access.
2. Preserve [native identity and size fields](../crates/domain/src/filesystem.rs). Store aliases separately from objects. Test hard links, sparse files, clones, missing allocation and replacement at the same name. Do not truncate a 128-bit file ID into a SQLite integer.
3. Publish a generation only after its final batch succeeds. Cancel mid-batch, fill the queue and simulate a restart. The previous generation must remain distinguishable from partial or stale data. Bound retention and support clearing the local index.
4. Reconcile affected subtrees on [FSEvents rescan flags](https://developer.apple.com/documentation/coreservices/1455361-fseventstreameventflags/kfseventstreameventflagmustscansubdirs) or missing [NTFS journal records](https://learn.microsoft.com/en-us/windows/win32/fileio/change-journal-records). Simulate a disconnected volume returning under the same path with a new identity.
5. Reject stale candidates through the native plan API even when cached metadata appears unchanged. Keep the [separation of recommendations and authorization](adr/0021-storage-cleanup.md).

## Baseline results

- Rust formatting, workspace Clippy with warnings denied, TypeScript, contract generation checks and dependency boundaries passed. ESLint reported one existing Fast Refresh warning in `FileContextMenu.tsx` and no errors.
- All 168 Vitest tests passed. Three native cleanup tests passed, including protected entries, changed keepers, expired plans and replay. Three disk usage integration tests passed. The recursive search watcher missed a notification inside the command sandbox. All three monitoring tests passed on a serial rerun outside it. The cause was not isolated.
- The macOS cleanup fixture passed on Chromium and WebKit. Reviewed the 1280 × 800 light list, 420 × 420 dark compact dialog and 800 × 600 dark review. The protected keeper was distinguishable, and the compact dialog kept acknowledgment and action buttons visible while details scrolled. Recheck the truncated Forgotten Downloads sidebar label. Browser images are under `artifacts/phase28/renderer/`.
- Vite and the locked release desktop binary built successfully. The isolated macOS smoke run exited 0 after 5.58 seconds. Storage and renderer startup succeeded, two windows restored, and search used the direct fallback. See local `artifacts/phase28/native-smoke.json`.
- One release run of `pnpm cleanup:bench` on 1,024 generated files (128 MiB, 256 duplicate pairs) took 1.003 s through the first page and 21.56 ms for 17 previews. Peak process RSS was 25,559,040 bytes. This measures the existing scanner on newly written files. It establishes no large-volume or cold-cache performance guarantee.

The audit did not exercise real Trash, Windows runtime, physical disconnects or the full Rust regression suite. The two helper failures recorded in Phase 27 remain unverified here. No user files were selected for cleanup. The following implementation record supersedes the original 28.1 proposal where indicated.

## 28.1 · Shared storage index

**Implemented for Disk Analyzer and Cleanup Review.** Start a folder analysis, wait for completion, then scan the same folder in Cleanup Review. The existing folder selector still determines cleanup scope. The app reuses listings automatically when available. No new UI, permission, dependency, IPC command or persistent database migration is required.

- [UsageScan](../crates/application/src/disk_usage/scan.rs) hands off batches of at most 256 observations outside its result lock. The existing job supplies cancellation, pause and backpressure. There is no separate producer queue.
- The [SQLite adapter](../crates/infrastructure/src/usage_index.rs) records native names, volume and file identity, logical bytes and optional allocation before top-file ranking. It preserves separate names for hard links. It limits each database to 4,096 pages of 4 KiB. This limit excludes SQLite overhead, the old generation and active readers.
- The [desktop host](../apps/desktop/src-tauri/src/usage_index.rs) builds privately and publishes only after a complete scan and successful history write. Cancellation leaves the previous generation available. A newer published snapshot supersedes the old one. Each generation expires five minutes after creation. Existing readers may finish, and restarting the app clears all listings.
- [Notification tracking](../crates/platform/src/monitoring.rs) invalidates changed paths and their parents. Ambiguous events, errors and overflow retire reuse. Without a watcher, after capacity exhaustion or after expiry, cleanup uses normal enumeration. Changes do not trigger background content reads.
- [Cleanup traversal](../crates/platform/src/search.rs) opens each directory for current list permission. A compatible nonempty listing supplies names without iterating the live directory stream. The path, directory identity and modification timestamp must match. Every candidate still passes live no-follow metadata checks, including cleanup exclusions and residency. Empty directories always require direct inspection. Content comparison, keeper protection and Trash verification remain live.

### Verification and remaining work

A two-directory fixture crossed the 256-entry boundary and reused both SQLite listings while filtering an excluded file. It rejected a changed high bit of the 128-bit object ID and checked cancellation before publication. A later cleanup found a new file and changed length. One native run invalidated one of the two listings before reuse. The test now checks deterministic snapshot coverage separately from native event delivery and live cleanup. The native watcher test checks invalidation after writes.

The debug fixture took 47 ms for one cleanup of 261 files with the index available. This is a functional measurement, with no speedup claim. Native checks still scale with the number of candidates. This version invalidates affected listings and enumerates them live until the next analysis. It does not persist an event cursor, incrementally rewrite dirty directories or accelerate another explicit disk analysis. Large or long scans can exceed the cache limits. Delayed or missing events combined with unchanged directory timestamps can omit new names until expiry. Cached names never authorize a move.

Rust formatting, workspace Clippy with warnings denied, TypeScript, contracts and dependency boundaries passed. ESLint retained the unrelated Fast Refresh warning. All 168 renderer tests and six cleanup scenarios across Chromium and WebKit passed. The compact WebKit screenshot retained the caution checkbox and disabled Trash action. Native checks included four cleanup tests, two usage tests, three disk usage integration tests and four watcher tests. Windows runtime, physical disconnects, million-file measurements and the full desktop regression suite remain open.

The application and infrastructure library suites passed. The locked macOS ARM64 release build succeeded. The isolated smoke run exited 0 in 4.97 seconds with storage ready, two windows restored and Spotlight fixture search working. Local evidence is in `artifacts/phase28/native-smoke-281.json`.

## 28.2 · Central safety checks for cleanup

**Scope.** This policy covers both recommendation-driven Trash paths, Cleanup Review and Duplicate Files. Ordinary Explorer moves, Trash and permanent deletion retain their existing operation plans. No new removal method, permission, background action or IPC command was added.

**User impact.** Protected resources remain available for comparison. Cleanup Review marks them with a lock and gives a reason. Duplicate Files withholds the Trash proposal for a protected target even when streams match. If the app cannot verify activity, ownership, storage or access at plan time, close any application using the file and scan again. A changed batch can stop after some earlier moves. Check Cleanup History before retrying.

| Point of enforcement                                          | Behavior                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Classification](../crates/application/src/cleanup_safety.rs) | Recognized database files and companions, credentials, backups, cache folders, original media, projects, sidecars, presets and source files are review-only. Read-only files, ambiguous paths, unknown link counts and hard links are ineligible.                                                                                                         |
| [Scope](../crates/platform/src/search.rs)                     | Rebuild the cleanup scope from its originally observed root identity and exclusions, including for duplicate comparisons. Recheck ancestors, native path, volume, parent, file identity, size, timestamps, links and residency.                                                                                                                           |
| [Native checks](../crates/platform/src/cleanup_safety.rs)     | Require a known writable volume, local access, recoverable Trash capability and no recognized provider-managed location. macOS checks the effective UID, file and parent access and open references via libproc. Windows compares the security descriptor owner to the process token SID and probes DELETE access without sharing or requesting deletion. |
| [Execution](../apps/desktop/src-tauri/src/operations.rs)      | Require a scope and file snapshot. Check before journal admission and again after content verification, before the operation engine's final stamp and native target checks. Cleanup also preflights every selected item before the first move. Confirmation, expiry, keeper checks and single-use authorization still apply.                              |

### Validation on macOS ARM64

- All 58 application tests and 37 desktop binary tests passed. The two opt-in desktop benchmarks were excluded from the normal suite. New tests cover protected classifications, visible but disabled rows, opening a file after review, closing it before preparing a new plan and a direct executor call with a protected target. The blocked attempts preserved the fixtures without creating an operation journal.
- The decoded bitmap test failed in the command sandbox. The full native desktop binary suite passed outside it, including both the decoded bitmap and camera/tag helper regressions previously reported in Phase 27. No helper restrictions changed.
- Formatting, workspace Clippy, TypeScript, contract and boundary checks passed. The existing FileContextMenu Fast Refresh warning remains. All 168 renderer tests and 12 Chromium/WebKit cleanup and duplicate scenarios passed. The narrow WebKit confirmation showed the retained file, proposed Trash target, keeper warning and focused Cancel action.
- Windows x64 application and platform library Clippy passed with the pure Rust BLAKE3 feature. The default cross-build needs the MSVC assembler. This check does not exercise a Windows desktop.
- The macOS ARM64 release build and isolated launch passed. The app reported storage ready, restored two windows and exited 0 after 5.36 seconds. See local `artifacts/phase28/native-smoke-282.json`.

### Plan preparation cost

The release benchmark used 1,024 disposable files totaling 128 MiB. Scan through first page took 362 ms, preparing 17 previews took 1.420 s, and peak process RSS reached 22,118,400 bytes. The earlier release baseline prepared 17 previews in 21.56 ms. These single runs used different execution environments, so they cannot isolate the cost of each check. Plan preparation is now noticeably slower. Profile the per-file activity probes before expanding the 32-item batch limit. Keep final checks live even if preparation is optimized.

### Limitations

Resource names and suffixes are conservative hints. They can block ordinary files and miss renamed or unfamiliar formats. Open-reference and sharing checks are point-in-time observations. A file can be reopened or changed after a check, and app-specific unsaved work may have no open handle. Verify native Windows token and sharing behavior, cloud-provider aliases, external volumes, ownership changes and actual Trash recovery before release. No real user files were moved during validation.

## 28.3 · Platform adapters

Cleanup Review checks the selected folder before enabling selection. If recoverable removal is unavailable, results remain visible with a protection reason. The native executor still rechecks each target. A provider that supports permanent deletion alone cannot enable Trash.

| Platform | Change tracking                                                                                                                                                                                                                                                                                                                                               | Recoverable removal                                                                                                                                                                                                                                                              |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| macOS    | The existing notify backend uses [FSEvents](https://developer.apple.com/library/archive/documentation/Darwin/Conceptual/FSEvents_ProgGuide/UsingtheFSEventsFramework/UsingtheFSEventsFramework.html). Changed subtrees and their parent listings are invalidated. A root change, mount event or rescan request retires the snapshot.                          | [Foundation](../crates/platform/src/macos.rs) must report a local writable volume with persistent identifiers and a resolvable file reference. Both native Trash paths now pass through the parent and target identity checks.                                                   |
| Windows  | ReadDirectoryChangesW supplies path notifications. When available, a read-only [USN checkpoint](https://learn.microsoft.com/en-us/windows/win32/api/winioctl/ns-winioctl-usn_journal_data_v0) records journal identity and the next sequence number at scan start. Before reuse, a reset, lost range, backward cursor or failed recheck retires the snapshot. | The [Win32 adapter](../crates/platform/src/windows/mod.rs) recognizes known fixed storage buses including NVMe and SATA. The existing Shell path requires a fixed drive, successful Recycle Bin query and [per-item recycle receipt](../crates/platform/src/windows/recycle.rs). |

If the journal is unavailable at startup, Windows relies on its directory watcher and live metadata. No journal is created or modified. The checkpoint detects gaps and does not replay changes. Loss of coverage triggers normal enumeration on demand. The app never substitutes permanent deletion for failed recycling.

### Verification

- The isolated macOS Trash test moved a generated file, used its native restoration receipt and checked the restored bytes. The hard-link test confirmed both names survived a refused operation. No user file was used.
- Native macOS notification, provider and operation tests passed. Additional tests cover a journal reset, wrap, lost checkpoint, changed subtree, root replacement, mount notification and permanent-delete-only storage. All 37 regular desktop tests and 42 regular platform library tests passed.
- Windows x64 and ARM64 application and platform library Clippy checks passed using the pure Rust BLAKE3 feature. Run the [native Windows CI job](../.github/workflows/validate.yml) and verify a disposable NTFS volume with and without a readable journal, a disabled Recycle Bin and a network share before claiming runtime support.
- Rust formatting, workspace Clippy, TypeScript, contracts, boundaries, 168 renderer tests and 16 Chromium/WebKit storage scenarios passed. ESLint still reports the existing FileContextMenu Fast Refresh warning. Reviewed the narrow WebKit storage overview and compact Chromium confirmation under `artifacts/phase28/renderer-283/`.
- Real device disconnection, physical removable media, cloud account behavior and native Windows execution remain unverified. The Phase 28.2 plan preparation cost remains open.
- The locked macOS ARM64 release build passed. The isolated launch exited 0 in 5.32 seconds, registered volume notifications, restored two windows and found the Spotlight fixture. Local evidence is in `artifacts/phase28/native-smoke-283.json`.

## 28.4 · Versioned cleanup rule registry

The [catalog](../config/cleanup-rules.toml) describes all 13 existing categories. Each rule specifies its version, approved classifier, risk, evidence, impact and recovery limits. Rules inherit the macOS and Windows scope, File Explorer version, exclusions and manual review policy. Age and size thresholds apply only to their respective classifiers. No additional files become eligible for removal.

The [validator](../crates/infrastructure/src/cleanup_rules.rs) checks the entire embedded catalog against the [application rules](../crates/application/src/cleanup/rules.rs) before scanning, listing, planning or executing. Unknown fields, commands, duplicate or missing entries, unsupported versions, changed thresholds and damaged guidance disable cleanup. The app accepts no external rule files. Live safety checks still apply independently.

### Maintaining the catalog

When changing the app version, update the exact catalog version and its test fixtures together. Review changes against the approved classifiers, then update the validator’s SHA-256 constant using `shasum -a 256 config/cleanup-rules.toml` with LF line endings. The checksum detects accidental edits. Release signing remains separate.

### Verification

- Passed 60 application, 17 infrastructure, 37 regular desktop and 168 renderer tests. All 12 targeted Chromium and WebKit scenarios passed. Reviewed the WebKit Cleanup Review screenshot under `artifacts/phase28/renderer-284/`.
- Rust formatting, Clippy, TypeScript, generated contracts and dependency boundaries passed. ESLint reported the existing FileContextMenu Fast Refresh warning. Windows x64 application and platform library Clippy checks passed. Native Windows execution remains unverified.
- The macOS ARM64 release build launched in isolation, restored two windows, registered volume notifications and found the Spotlight fixture. The smoke run exited 0 after 4.785 seconds. See `artifacts/phase28/native-smoke-284.json`.
- The debug benchmark scanned 1,024 generated files (128 MiB) and returned the first page in 1.73 seconds. Preparing 17 previews took 1.49 seconds. The Phase 28.2 preview cost remains open.

## 28.5 · Smart Scan

In Storage → Cleanup Review, choose a folder and a scan mode. The handoff specifies the four names. The following behaviors preserve the existing scan as the default and keep selection separate from scanning.

| Mode   | Scope and review behavior                                                                                                    |
| ------ | ---------------------------------------------------------------------------------------------------------------------------- |
| Quick  | Inventory metadata and empty directories. Skip content matching and disable selection.                                       |
| Deep   | Use the existing duplicate verification and review rules. This remains the default for older clients.                        |
| Custom | Choose a minimum file size from 1 to 1,048,576 MiB. Check duplicates only among qualifying files and omit empty directories. |
| Safe   | Run Deep checks and restrict selection to verified copies with a retained keeper and no caution flags.                       |

The scan worker emits the first file count, then updates at most once per 150 ms during enumeration. The three most frequent metadata categories are provisional and can overlap. Verification stages report scanned files and skipped checks. The final page includes recoverable failures. A changed root, invalid rules or cancellation discards the review. Changing scope or mode clears prior selections.

Pause and resume require the active window, snapshot and request ID. A paused worker checks cancellation and snapshot lifetime every 40 ms. Control is cooperative, so a pending filesystem call can delay it. Elapsed time includes pauses. The existing shared worker stays reserved during a pause. Scans never create a Trash plan or change scanned files.

### Verification

- Passed 60 application, 2 contract, 17 infrastructure, 39 regular desktop and 169 renderer tests. Native fixtures covered read-only inventory, size boundaries, Safe eligibility, foreign control requests and cancellation while paused.
- All 14 targeted Chromium and WebKit scenarios passed. Reviewed the 900 × 600 WebKit Custom controls in `artifacts/phase28/renderer-285/`. Browser scenarios use fixture data. The component test exercises progressive counts, pause, resume and cancellation.
- Formatting, workspace Clippy, TypeScript, generated contracts and dependency boundaries passed. Windows x64 application and platform library Clippy passed. ESLint reported the existing FileContextMenu Fast Refresh warning. Vite warned about the main bundle size.
- The debug benchmark returned the first Deep page for 1,024 generated files (128 MiB) in 1.78 seconds. Preparing 17 previews took 1.72 seconds. Preview cost, native Windows execution and the 100 ms interaction target during heavy I/O remain open.
- The macOS ARM64 release built and exited 0 after 5.044 seconds in the disposable smoke profile. Storage initialized, two windows restored and the shell probe recorded a maximum frame time of 30 ms across 120 frames. Search found its fixture through the direct fallback. See `artifacts/phase28/native-smoke-285.json`.

## 28.6 · Cleanup dashboard

**Disk capacity** shares the selected mount with disk analysis. With no prior selection, the dashboard shows the first identified mount. A missing selection or invalid capacity produces an unavailable state. The disk may differ from the scan folder. Changing disks never expands the cleanup scope or starts a scan.

**Categories** opens a table of counts and rule guidance. Choose a row to see its matches. Counts reflect age, risk, minimum size and text filters. The app or path field searches for literal text in relative paths, ignoring case. It cannot establish application ownership. The host sorts the complete matching set by size, relative path or modification date before returning a bounded 32-row page. The dashboard keeps the existing paging model.

**File details** opens from the file name without opening file contents. It shows the scan folder, relative path, logical and allocated size, modification time, eligibility, keeper and matching rules. Missing allocation stays unknown. Preview and selection remain independent. The sticky footer preserves up to 32 selected indices across filters and pages. The existing review dialog and native preflight still apply.

### Verification

- Passed 60 application, 2 contract, 17 infrastructure, 40 regular desktop and 169 renderer tests. A 42-row fixture exercised filtering and second-page ordering, category totals, stable indices, protected directories and invalid text length. Changing the capacity disk left the cleanup folder unchanged.
- All 16 targeted Chromium and WebKit scenarios passed. Reviewed the Chromium dashboard and WebKit inspector in `artifacts/phase28/renderer-286/`. Browser coverage includes inspector focus restoration, category drill-down, filter requests, independent selection, narrow footer visibility and confirmation.
- Rust formatting, workspace Clippy, TypeScript, generated contracts, dependency boundaries and Windows x64 application and platform library Clippy passed. The existing FileContextMenu Fast Refresh and Vite bundle size warnings remain.
- The debug benchmark returned the first page for 1,024 generated files (128 MiB) in 1.72 seconds. Preparing 17 previews took 1.73 seconds. Native Windows behavior and the earlier preview cost remain open.
- The macOS ARM64 release built and passed its isolated smoke run in 5.848 seconds. Storage initialized, two windows restored and Spotlight found the fixture. The shell probe recorded 34 ms maximum frame time over 120 frames. See `artifacts/phase28/native-smoke-286.json`.

## 28.7 · Executor and recovery

Cleanup Review consumes a single-use, window-bound proposal with a ten-minute lifetime. The host retains the reviewed order, scope, file identities and content evidence. It checks the batch before moving anything, acquires one writer and records every source before the first Trash request. Each handoff rechecks the file, duplicate keeper or fingerprint, safety policy, parent and target identity. The cleanup executor refuses permanent deletion.

A confirmed move requires native success and an absent original path. A pre-dispatch rejection is blocked. A failed or ambiguous handoff is uncertain. Either stops the batch and leaves later items unattempted. If a journal write fails after a successful move, the live result preserves that move and warns about incomplete history. After a crash, inspect the original folder and system Trash for any unresolved handoff. Nothing is automatically retried. Moving files to Trash does not establish reclaimed space.

In **Cleanup History**, choose **Review latest restore**, check the destination and choose **Restore file**. The latest batch’s verified receipts are offered in reverse order in the originating window. A changed receipt, changed original parent or occupied destination blocks restoration. Receipts share the existing in-memory undo stack. Closing the window, restarting or replacing that stack can end in-app recovery. Use system Trash or Recycle Bin when no receipt is available. Windows currently returns no restorable path.

### Verification

- Passed 60 application, 2 contract, 18 infrastructure, 18 platform operation, 40 regular desktop and 169 renderer tests. The operation fixtures cover changed files, unexpected native results, journal failures before and after dispatch, collision refusal and retained receipts. A reopened SQLite journal preserves distinct batch positions and recovery entries.
- The opt-in macOS desktop test moved two disposable files through native Trash and restored both in reverse order. It verified the restored bytes and four journal entries, rejected another window’s request and refused replay. No user files were involved.
- All 18 targeted Chromium and WebKit scenarios passed. Reviewed the WebKit partial outcome and Chromium restore review screenshots in `artifacts/phase28/renderer-287/`. The browser fixtures cover cancellation before restore, confirmation, mixed outcomes and incomplete history.
- Rust formatting, workspace Clippy, TypeScript, generated contracts, dependency boundaries and Windows x64 application and platform library Clippy passed. Native Windows execution remains unverified. Existing FileContextMenu Fast Refresh and Vite bundle size warnings remain.
- With the release build running, the debug benchmark took 4.77 seconds for 1,024 files (128 MiB) and 2.25 seconds for 17 previews. After compilation, the same benchmark took 1.76 seconds and 1.71 seconds respectively. Preview performance remains open.
- The macOS ARM64 release passed the isolated launch check in 5.373 seconds. Storage initialized, both windows restored and Spotlight found the fixture. The shell probe recorded 27 ms maximum frame time over 120 frames. See `artifacts/phase28/native-smoke-287.json`.

## 28.8 · General and browser cleanup

Open **Storage → Cleanup Review**, scan a folder and expand **General and browser cleanup**. The [catalog](../config/cleanup-rules.toml) now holds 16 rules. Shortcuts respect the active filters. An item can belong to several categories.

| Category                 | Review policy                                                                                                                                                        |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Aged temporary files     | A .tmp or .temp suffix and at least 30 days since modification. Age alone cannot prove expiration.                                                                   |
| Archived logs            | Recognized numbered .log rotations or compressed log archives at least 30 days old. Current .log and .etl files remain protected.                                    |
| Installers and downloads | Installer extensions and Downloads folder names are hints. Review replacement availability and backups. Partial transfers and recognized documents remain protected. |
| Browser cache entries    | Metadata only. A nonempty index and a matching entry must appear in the corresponding cache layout in the same scan. Use the browser to clear cached files.          |

The handoff specifies no retention interval. The implementation uses a conservative 30-day minimum and repeats the age check at the native removal boundary. Eligibility still requires all shared checks, manual selection, review and confirmation. The category counts include protected items.

The [layout checks](../crates/application/src/cleanup/general.rs) recognize a Cache/Cache_Data index with a matching hexadecimal stream filename or a cache2 index with a matching entries filename. The check establishes only a layout match. It cannot prove the browser version, whether data can be regenerated or whether an entry is currently in use. Protection applies even when the index is absent. No browser profile is automatically discovered, opened outside the selected scope or modified.

Recognized privacy stores are skipped. Cache, browser profile, credential, database, partial download and ambiguous link observations are excluded from cleanup hashing and content previews. Known protected extensions under temporary suffixes remain protected. Names cannot identify all possible private data. Browser settings remain responsible for cookies, history, passwords and site data. No new IPC command, deletion permission or permanent fallback was added.

### Verification

- Passed 61 application, 2 contract, 18 infrastructure, 42 regular desktop and 169 renderer tests. Fixtures cover the age boundary, incomplete downloads, wrapped document names, indexed and unindexed caches, excluded privacy stores and protected content previews. The browser fixture produced zero sampled files and zero full hashes. The opt-in macOS recovery test restored two disposable files.
- All 20 targeted Chromium and WebKit scenarios passed. Reviewed the narrow WebKit guidance and disabled selection in `artifacts/phase28/renderer-288/`. Rust formatting, workspace Clippy, TypeScript, generated contracts, dependency boundaries and Windows x64 application and platform library Clippy passed.
- The debug benchmark returned the first page for 1,024 files (128 MiB) in 1.81 seconds. Preparing 17 previews took 1.77 seconds. The preview cost remains open. The existing FileContextMenu Fast Refresh and Vite bundle size warnings remain.
- Browser tests used generated fixtures. Live browser profiles, native Windows behavior and the full physical storage matrix remain unverified.
- The macOS ARM64 release passed its isolated launch check in 5.105 seconds. Storage initialized, two windows restored and Spotlight found the fixture. The shell probe recorded 24 ms maximum frame time across 120 frames. See `artifacts/phase28/native-smoke-288.json`.

## 28.9 · Duplicates

The [existing matcher](../crates/application/src/duplicates/mod.rs) groups paths by native identity and compares independent objects of equal size. It samples file ends, calculates full BLAKE3 digests for remaining candidates and compares the streams byte for byte. Before Trash, it now requires matching stored digests for both members and verifies the current bytes against the scanned digest. Hard-link groups, matching names and perceptually similar photos remain advisory.

The [shared policy](../crates/application/src/cleanup_safety.rs) recognizes backup and snapshot names, package manifests, dependency directories and common library extensions. These files cannot be removed or used to justify removing a working copy. Keeper preferences apply after eligibility. Temporary files, logs and cache entries cannot serve as the only retained copy. The host checks selected root components as well as relative paths. These are conservative name-based safeguards. They can miss unconventional resource names and can protect unrelated files with matching names.

Duplicate Files explains blocked comparisons and shows both sides without a Trash action. A swap invalidates the prior proposal. Cleanup Review reserves an eligible keeper, excludes protected items from savings and blocks the group if no working copy qualifies. The existing native Trash and recovery workflow remains unchanged.

### Verification

- Passed 63 application, 2 contract, 18 infrastructure, 45 regular desktop and 169 renderer tests. New cases cover keeper preference overrides, a missing keeper digest, side swaps, nested protected roots, temporary-only groups and a mixture of working copies, backups and dependencies.
- All 22 targeted Chromium and WebKit scenarios passed. Reviewed the protected pair after swapping in WebKit under `artifacts/phase28/renderer-289/`. The eligible comparison still identifies the only file that can be moved to Trash.
- The debug benchmark scanned 1,024 generated files (128 MiB) in 1.60 seconds. It sampled 1,024 files, fully hashed 512 and found 256 exact pairs. Peak process RSS was 23,855,104 bytes. This fixture does not measure large or cold storage.
- Rust formatting, workspace Clippy, TypeScript, generated contracts and Windows x64 application and platform library Clippy passed. Native Windows execution remains unverified. The existing FileContextMenu Fast Refresh and Vite bundle size warnings remain.
- Dependency boundaries passed. The macOS ARM64 release built and passed the isolated launch check in 5.276 seconds. Storage initialized, both windows restored and Spotlight found its fixture. The shell probe recorded 30 ms maximum frame time across 120 frames. See `artifacts/phase28/native-smoke-289.json`.

## 28.10 · Uninstaller and leftovers

Storage → Uninstaller filters the existing macOS inventory. Selection checks only same-name directories in the current user's Library under Application Support, Caches and Logs. It opens directory metadata with no symlink traversal and never lists the contents. A name match cannot establish ownership. Bundle identifier folders and orphaned folders for apps already removed may be missed. User documents are outside this check. No support files, shared dependencies or app bundles enter the cleanup queue or savings totals.

Show in Finder resolves the key again against standard roots and checks the path, device, inode and change timestamp. System scope, the running explorer bundle, stale keys and linked paths are refused. Finder selection is a request. The user must verify the selected app, use its vendor uninstaller when provided or move a standalone app to Trash in Finder. Windows uses the OS inventory through a fixed Installed apps URI with no supplied target or registry commands. No handoff claims that removal succeeded.

### Verification

- Temporary macOS fixtures covered bundle replacement, system scope, links, ambiguous names and separate personal folders. Local discovery returned 108 apps in 3.65 ms in one run. This measures native discovery only.
- Passed 63 application, 2 contract, 18 infrastructure, 44 platform, 45 desktop and 169 renderer tests. The CPU sampling test failed during a parallel run and passed in the serial platform suite. Rust formatting, workspace Clippy, TypeScript, generated contracts, dependency boundaries and Windows x64 application and platform Clippy passed. ESLint retained the existing FileContextMenu Fast Refresh warning.
- Native Windows remains unverified. Use [.github/workflows/validate.yml](../.github/workflows/validate.yml) and check on Windows 11 that the explicit button opens Installed apps without launching an uninstaller. No real application was removed. Finder dispatch and Settings interaction were simulated in browser tests.
- All 20 targeted Chromium and WebKit checks passed, including stale handoff refusal and refresh. Inspected Chromium screenshots of the macOS review at 1280 × 720 and Windows guidance at 900 × 600 in `artifacts/phase28/renderer-2810/`. Final rerun evidence is in `artifacts/phase28/renderer-2810-final/`.
- The Apple Silicon release built and launched under the isolated smoke profile. The probe finished in 5.036 seconds with storage ready, both windows restored, one Spotlight fixture hit and a maximum frame time of 38 ms across 120 frames. See `artifacts/phase28/native-smoke-2810.json`.

## 28.11 · Developer cleanup

Scan a project’s parent folder in Storage → Cleanup Review and open Developer cleanup. Seven protected categories cover Cargo, Xcode, Node, Python, Docker, Gradle and Homebrew. The bundled catalog now has 23 rules. Each developer rule matches specific directory names and describes likely contents, rebuild cost and checks to make in the owning tool.

The walker checks directory metadata and stops before listing contents, including when the parent listing comes from the shared index. Exclusions, hidden locations, protected system roots, links and volume boundaries still apply. Developer folders cannot be selected as cleanup roots. File counts, logical size and savings exclude their contents. Filters that require a minimum file size omit these folders. Active build detection is conservative. A directory changed within 24 hours gets a warning. Older timestamps cannot establish inactivity, and file edits may leave directory timestamps unchanged.

These are local name hints. Custom output paths and hidden caches can be missed, and an unrelated folder with the same name may be protected. No process control, dependency pruning, credential inspection, Docker daemon access or volume removal is available. The user reviews generated data with its owning tool.

### Verification

- Passed 64 application, 2 contract, 18 infrastructure, 44 platform, 47 desktop and 169 renderer tests. Temporary fixtures exercised all seven categories, symlinks, explicit exclusions, protected inputs, direct plan and preview rejection, fresh and indexed listings, and the 24-hour boundary.
- All 22 targeted Chromium and WebKit scenarios passed. Reviewed the developer panel and folder inspector at 1050 × 780 and checked horizontal overflow at 810 × 600. Final browser evidence is in `artifacts/phase28/renderer-2811-verified/`.
- Rust formatting, workspace Clippy, Windows x64 application and platform Clippy, TypeScript and dependency boundaries passed. Native Windows behavior remains unverified. Use [.github/workflows/validate.yml](../.github/workflows/validate.yml) on Windows. The existing FileContextMenu Fast Refresh and Vite bundle size warnings remain.
- Generated contracts matched Rust. The debug cleanup benchmark processed 1,024 generated files totaling 128 MiB. Scan and first page took 1.846 seconds, 17 previews took 1.835 seconds and peak process RSS was 30,720,000 bytes.
- The macOS ARM64 release built and completed the isolated smoke probe in 4.986 seconds. Storage initialized, both windows restored and the maximum frame time was 27 ms over 120 frames. Direct fallback found the search fixture. This run did not verify Spotlight. See `artifacts/phase28/native-smoke-2811.json`.

## 28.12 · Photography and video

Scan an authorized parent folder and expand Photography and video in Storage → Cleanup Review. The 31-rule catalog includes eight new protected categories for Lightroom, Photoshop and Camera Raw, Luminar, Capture One, ON1, Premiere, Resolve and Final Cut. Review guidance calls out offline editing, render time and shared caches.

These are folder name hints. A generic Cache folder requires a recognized parent. Matching directories stay closed and cannot be cleanup roots, previews or Trash targets. Their size is unmeasured and contributes nothing to savings. Existing hidden, excluded and package boundaries still apply. Minimum size filters omit unmeasured folders. Custom and version-specific layouts may be missed, and unrelated matching names may be protected. The app never launches an editor or modifies its catalog.

[Adobe’s Smart Previews guidance](https://helpx.adobe.com/lightroom-classic/desktop/viewing-photos/lightroom-smart-previews.html) explains why offline working copies matter. [Capture One session storage](https://support.captureone.com/hc/en-us/articles/360002862137-Session-sidecar-files-explained-What-s-inside-the-CaptureOne-folder) and [Luminar catalog storage](https://support.skylum.com/why-does-my-catalog-take-so-much-space) informed the protections for adjustments and history. [Premiere media cache settings](https://helpx.adobe.com/premiere/desktop/troubleshooting/media-issues/manage-media-cache.html) and the [Resolve manual](https://documents.blackmagicdesign.com/UserManuals/DaVinci_Resolve_19_Reference_Manual.pdf#page=142) informed editor-specific review guidance.

### Verification

- Passed 65 application, 2 contract, 18 infrastructure, 44 platform, 49 desktop and 169 renderer tests. Generated fixtures covered all eight editor families, nested roots, symlinks, exclusions, stale temporary sidecar names, protected originals, projects, presets, direct plan and preview refusal and zero savings.
- All 24 targeted Chromium and WebKit tests passed. Inspected the Chromium panel at 1110 × 830 and WebKit inspector at 810 × 600 in `artifacts/phase28/renderer-2812-reviewed/`.
- Rust formatting, workspace Clippy, TypeScript, generated contracts, dependency boundaries and Windows x64 application and platform Clippy passed. Windows runtime behavior and real editor installations remain unverified. Use [.github/workflows/validate.yml](../.github/workflows/validate.yml) for Windows CI. Existing FileContextMenu Fast Refresh and bundle size warnings remain.
- The debug cleanup benchmark scanned 1,024 generated files (128 MiB) and displayed the first page in 3.721 seconds during concurrent validation. Repeating after the release build took 1.832 seconds for scan and first page, 1.763 seconds for 17 previews and 30,867,456 bytes peak process RSS.
- The Apple Silicon release completed the isolated launch check in 5.501 seconds. Storage initialized, both windows restored and the maximum frame time was 27 ms across 120 frames. Direct fallback found the fixture. Spotlight was not verified. See `artifacts/phase28/native-smoke-2812.json`.

## 28.13 · Gaming and communication

Scan an authorized parent folder, then expand Gaming and communication in Storage → Cleanup Review. Four protected categories bring the bundled catalog to 35 rules. The review provides guidance only. None of these results contribute to estimated savings or accept a Trash plan.

- Steam shader caches require a canonical positive numeric ID under `steamapps/shadercache` and a nonempty single-link `appmanifest_<id>.acf` in the same library. An ID observed only in another library cannot establish a match. This checks [Steam library layout](https://steammanifestgen.com/guides/where-steam-stores-game-files) using observed metadata. It never parses manifests or infers authenticity, game activity or cloud sync.
- Launcher installer names are hints. File size may be available, but the app neither executes nor previews the installer. Keep offline copies until a publisher and replacement are verified.
- Meeting recording folders include [Zoom’s local recording location](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0083769). Thumbnail names require a recognized messaging parent. The walker does not descend into matched folders. Other entries in those messaging parents are excluded. Recognized save, mod, Workshop, message, transcript and attachment stores are protected.
- Custom names and hidden or excluded locations can be missed. Common names can generate false positives. Minimum file size filters omit unmeasured folders. No live game library or conversation was used for testing.

### Verification

- Passed 66 application, 2 contract, 18 infrastructure, 44 platform and 51 desktop tests. Native fixtures covered isolated, mismatched, missing, linked and empty manifests, invalid IDs, blocked roots, protected local data, plan rejection and zero estimated savings.
- The debug benchmark scanned 1,024 generated files (128 MiB) and returned the first page in 1.860 seconds. Seventeen previews took 1.849 seconds. Peak process RSS was 31,457,280 bytes.
- Workspace Clippy, Rust formatting, Windows x64 application and platform Clippy, TypeScript, generated contracts and dependency boundaries passed. Native Windows remains unverified. See [.github/workflows/validate.yml](../.github/workflows/validate.yml). The existing FileContextMenu Fast Refresh and Vite bundle size warnings remain.
- The Steam fixture also passed with a hard-linked manifest and explicit exclusions for the shader folder, numeric ID and manifest name. None of these cases yielded a cache match.
- Passed 169 renderer tests and all 26 targeted Chromium and WebKit scenarios. Reviewed the panel at 1130 × 850 and the thumbnail inspector at 810 × 600. The mixed results filter now says All items and the summary distinguishes one measured file from three unmeasured folders. Screenshots are under `artifacts/phase28/renderer-2813-final/`.
- The macOS ARM64 release built and passed the isolated smoke check in 5.516 seconds. Storage initialized, both windows restored and the maximum frame time was 29 ms across 120 frames. Direct fallback found the search fixture. Spotlight remains unverified in this run. See `artifacts/phase28/native-smoke-2813.json`.
