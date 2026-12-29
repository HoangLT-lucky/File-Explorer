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

## 28.14 · Native maintenance

Open Storage → Maintenance. Each of the three actions requires a click or keyboard activation. The user reviews and confirms changes in the operating system. File Explorer never requests elevation, runs a cleanup command, lists protected snapshots, reconfigures backups or estimates recovered bytes. Recovery and hibernation have no controls.

- macOS opens System Settings for storage, update and Time Machine guidance. The user chooses the pane under General. Disk Utility opens for [APFS snapshot inspection](https://support.apple.com/en-ca/guide/disk-utility/dskuf82354dc/mac). [Time Machine local snapshots](https://support.apple.com/en-ie/guide/mac-help/mh35933/27/mac/27) can expire as storage is needed.
- Windows opens [documented Settings destinations](https://learn.microsoft.com/en-us/windows/apps/develop/launch/launch-settings) for Storage, About and account sync. The page explains how to find [System Protection](https://support.microsoft.com/en-us/windows/experience/backup-recovery/system-protection) and warns about [losing rollback after removing a previous Windows installation](https://support.microsoft.com/en-us/windows/deployment/install-upgrade/delete-your-previous-version-of-windows). The backup destination uses Sync because the legacy backup page was removed on Windows 11. File History remains separate.
- The native command accepts a fixed action only. The response acknowledges a launch request. No OS task completion is inferred. Recognized update, recovery, backup, sleep and paging resources are blocked during traversal and by the shared cleanup component policy, even when chosen as roots or disguised with temporary suffixes.

### Verification

- Generated fixtures exercised blocked system roots, nested files and temporary names. Native tests checked the two macOS system bundle paths and refused arbitrary targets, snapshot deletion and hibernation operations. No system settings or real backups were changed.
- All 30 targeted Chromium and WebKit scenarios passed. Reviewed the 1240 × 810 macOS view and the 900 × 600 Windows view in `artifacts/phase28/renderer-2814-final/`. Tests cover keyboard activation, no automatic dispatch, failure and retry, and advisory-only guidance.
- Workspace formatting, Clippy, generated IPC contracts, TypeScript, dependency boundaries and Windows x64 application and platform Clippy passed. The FileContextMenu Fast Refresh and bundle size warnings remain. Browser tests simulated OS dispatch. Live settings UI and Windows execution remain unverified. Use [.github/workflows/validate.yml](../.github/workflows/validate.yml) for Windows CI.
- The debug cleanup benchmark scanned 1,024 generated files totaling 128 MiB and returned the first page in 1.864 seconds. Seventeen previews took 1.766 seconds. Peak process RSS was 31,604,736 bytes.
- Passed 66 application, 2 contract, 18 infrastructure, 45 platform, 53 desktop and 169 renderer tests, plus 3 integration cases for cleanup receipts, changes during execution and refusal of permanent deletion.
- The macOS ARM64 release built and passed the isolated smoke check in 5.033 seconds. Storage initialized, Spotlight found the fixture and both windows restored. The maximum frame time was 49 ms over 120 frames. See `artifacts/phase28/native-smoke-2814.json`.

## 28.15 · Storage growth

Storage → Storage Growth uses the last observed scan in each UTC day, Monday-based week or calendar month. It skips periods without scans. The shared 100-scan history limit applies across all folders. Scans are user initiated. Older records without verified identity remain available in Storage History.

Comparisons use consecutive complete scans with the same native path, folder identity, scan policy and exclusion count. The last two visible periods determine logical folder change. Signed category changes require complete breakdowns that reconcile to both totals. A missing breakdown leaves the change by category unknown.

### Forecast limits

The estimate uses the containing volume's measured available space. Changes anywhere on that volume can affect it. At least five daily readings must span 14 days within a 90-day window ending at the latest scan. The last reading must be at most seven days old. Missing measurements and changes in total capacity break the series. Gaps over 21 days, flat or increasing space, and interval rates outside 50–150% of the overall rate suppress the estimate. The estimate starts at the last reading, rounds up to whole days and stops at 365 days.

### Verification

- Passed 68 application, 2 contract, 18 infrastructure, 45 platform, 55 desktop and 171 renderer tests. macOS tests checked native volume measurements and folder replacement. Forecast tests used generated multiweek observations. Longitudinal accuracy on live volumes remains unverified.
- All 36 targeted Chromium and WebKit cases passed. Reviewed daily and monthly screenshots at 1240 × 810 and 900 × 600 in `artifacts/phase28/renderer-2815/`. Fixtures include both a steady decline and a single observation.
- In Node, 1,000 iterations of grouping 100 scans and comparing ten categories across all three periods took 1.132 seconds total. This excludes IPC and rendering.
- Rust formatting, workspace Clippy, Windows x64 application and platform Clippy, contract generation checks, TypeScript and dependency boundaries passed. The existing FileContextMenu Fast Refresh and Vite bundle size warnings remain. Windows runtime verification is pending on a Windows host.
- The macOS ARM64 release passed the isolated smoke test in 5.493 seconds. Storage initialized, Spotlight found the fixture and both windows restored. Peak frame time was 27 ms across 120 frames. See `artifacts/phase28/native-smoke-2815.json`.

## 28.16 · Application advisor

Storage → App Advisor starts in Balanced. Performance-first and Storage-saving change the suggestions in memory. Refresh settings reads saved scan mode, search exclusion count and photo tile size. Missing values show the workspace defaults. Invalid or unavailable settings stay unknown. The thumbnail advice uses the same display scaling and size tiers as the contact sheet. Profile choices are suggestions, with no measured speedup or space guarantee.

### Scope and security

The optional [VS Code Local History](https://code.visualstudio.com/updates/v1_66#_local-history) panel reads selected settings lines on paste. It accepts only `workbench.localHistory.enabled`, `workbench.localHistory.maxFileEntries` and `workbench.localHistory.maxFileSize`. The parser rejects duplicate keys, unsupported content and input over 1,024 UTF-16 code units. It retains only a boolean and positive integer limits. Forget selection, invalid input or leaving the advisor clears the parsed values.

This is a snapshot of the supplied lines. The advisor cannot determine effective workspace overrides, installation status or actual disk usage. It never reads a configuration file or writes a setting. Add further integrations only with documented semantics and explicit scope. The shared scan preference hook now persists only deliberate edits.

### Verification

- Passed 174 renderer tests and 44 Chromium and WebKit scenarios. Checked keyboard profile selection, refresh, unchanged preferences, missing values, synthetic paste, invalid input and forgetting values. Reviewed 1240 × 810 and 900 × 600 screenshots in `artifacts/phase28/renderer-2816/`.
- A Node microbenchmark took 21.4 ms for 10,000 iterations of reading three in-memory preferences, computing all three profiles and parsing three supported settings. This excludes browser storage and rendering.
- Rust formatting and workspace Clippy passed. TypeScript and lint completed with the existing FileContextMenu Fast Refresh warning. The Vite bundle size warning remains. Native Windows execution and live third-party configurations were not tested.
- Generated contracts and dependency boundaries passed. The macOS ARM64 release passed the isolated smoke test in 5.008 seconds. Storage initialized, direct fallback search found the fixture and both windows restored. Peak frame time was 26 ms over 120 frames. See `artifacts/phase28/native-smoke-2816.json`.

## 28.17 · Migration and archive

In Explorer, select one file or folder and choose Copy. Open a different destination folder in the same window. Choose Storage → Migration → Review destination, check both paths and available space, then choose Copy and verify. Keep original finishes an uncompressed archive. Eligible originals also have a separate Trash option with an unchecked acknowledgment and native confirmation.

### Integrity and recovery

- Native planning uses a window-owned destination snapshot and the app's Copy selection. Cut, multiple items, existing destinations, nested mounts, symbolic links, managed folders, unsupported storage and insufficient reported space block the operation. Available bytes are checked against logical size again before copying. Free space can change during the operation.
- The transaction engine stages a copy, applies platform metadata, compares contents byte for byte and publishes without replacement. A separate pass checks the published tree, modification times, permissions and BLAKE3 digests of regular file data. The journal stays unfinished through this pass. No checksum or proof is saved in the database.
- The source stays in place on copy failure or cancellation. Inspect the journal before retrying because staged or unverified files may remain. Verification does not establish equivalence of every extended attribute, ACL, resource fork or alternate stream. Keep the original when those details matter.
- For ten minutes after verification, the same window can request Trash with a separate token. Keeping the original discards that token. After native approval, the host compares both trees and hashes again, checks eligibility and calls the identity-checked Trash adapter. Protected, busy or uncertain sources can remain copy-only. No permanent deletion is attempted. Once the OS accepts a Trash handoff, inspect the journal and Trash for recovery. Restore depends on a valid receipt and an unused original path.

### Verification

- Reviewed WebKit at 1240 × 810 and Chromium at 900 × 600 in `artifacts/phase28/renderer-2817/`. All 58 targeted browser checks passed, including review, disabled removal until acknowledgment, cancellation, archive retention and insufficient capacity.
- A temporary 8 MiB tree with a second, empty file took 338 ms to copy and verify in a debug build. Changing the destination contents while preserving file size and modification time blocked removal. Other tests cover cancellation after publication, interrupted copying, denied access, disconnection, corruption, conflicts and a simulated Trash and restore.
- The renderer passed 174 tests, type checking, lint, generated contracts and dependency boundaries. Existing FileContextMenu Fast Refresh and Vite chunk size warnings remain. Native Windows execution, physical drive disconnection and live removal through the new dialog remain unverified.
- Rust formatting, workspace Clippy and Windows x64 application and platform Clippy passed. Passed 68 application, 2 contract, 18 infrastructure, 59 desktop, 45 platform and 20 transfer integration tests. Seven opt-in cases remained ignored.
- The macOS ARM64 release passed isolated smoke validation in 5.034 seconds. Storage initialized, Spotlight found the fixture and both windows restored. The maximum frame time was 22 ms over 120 frames. See `artifacts/phase28/native-smoke-2817.json`.

## 28.18 · Cloud optimization

Storage → Cloud reviews the current folder or a discovered managed root. Local, online-only, pinned, syncing, error and unknown counts cover files and failed lookups on one directory page. Filtering preserves each absolute snapshot index. Logical file sizes do not estimate bytes recoverable. Refresh status takes a new snapshot.

### Provider behavior and safety

- Review selects a verified local file in the system file manager. The provider owns the final offload. For iCloud, check Keep Downloaded and use [Finder’s Remove Download](https://support.apple.com/en-gb/guide/mac-help/mchl1a02d711/27/mac/27) when appropriate. OneDrive users can review [Free up space in Windows Explorer](https://support.microsoft.com/en-us/onedrive/save-disk-space-with-onedrive-files-on-demand-for-windows). If the command is missing, leave the file alone. Deletion can propagate to other devices.
- macOS requires affirmative iCloud upload and current download status, inactive transfers and no reported conflict or error. The adapter cannot establish the Finder pin setting. Check it in Finder. Windows requires an in-sync resident Cloud Files placeholder without a reported pin. Windows sync state may include a pending upload. Provider-specific error reporting varies.
- Both snapshot and live metadata must allow review. The native handler checks the window, ordinal, parent and file identities, kind, size, modification time, link count, current provider state and residency. File contents are never requested by the cloud view. Pinned local files remain readable in Explorer. A reported sync error blocks background content access and explicit download until resolved.
- Native dispatch only selects the item. No direct dehydration, unpin, move, Trash or remote delete is implemented. Third-party providers may omit status or use different menus. Real iCloud and OneDrive state transitions and Windows runtime behavior still require validation with disposable accounts.

### Verification

- Passed 69 application, 2 contract, 18 infrastructure, 59 desktop, 45 platform, 15 provider integration and 176 renderer tests. Five opt-in tests remained ignored. Rust formatting, workspace Clippy, Windows x64 application and platform Clippy, generated contracts, dependency boundaries, TypeScript and lint passed with existing FileContextMenu Fast Refresh and Vite bundle warnings.
- All 68 targeted Chromium and WebKit scenarios passed. Repeated all ten cloud checks after layout changes. Reviewed 1240 × 810 and 900 × 600 captures in `artifacts/phase28/renderer-2818-ui/`. Synthetic fixtures verified filtered and paged handoffs, refresh after a stale selection, and no thumbnail, preview, download or file operation requests in this view.
- A Node benchmark classified, counted and checked review eligibility for 10,000 pages of 256 synthetic entries in 660 ms. This excludes native metadata retrieval, IPC and rendering.
- The final macOS ARM64 build passed the isolated smoke test in 5.241 seconds. Storage initialized, Spotlight found the fixture and both windows restored. Peak frame time was 25 ms over 120 frames. See `artifacts/phase28/native-smoke-2818.json`.

## 28.19 · Recovery planner

Storage → Recovery Planner scans the chosen folder on request. Review all eligible files or filter to verified copies. Nothing starts selected. Inspect a path, preview a file or select up to 32 files across pages and filters for a separate cleanup plan.

### Ranking and safety

- The deep scan checks duplicate contents. Before scoring, the planner excludes protected, busy, metadata-only, zero-allocation and repeated file identities. Native removal checks and keeper checks can veto any candidate. A changed keeper blocks plan preparation. Existing confirmation, caution acknowledgement, revalidation and Trash rules still apply.
- Verified lower-risk files precede caution items. Within each group, allocated bytes are grouped in descending powers of two, with unknown allocation last. Within a band the order favors retained copies, then reinstallable files, then files requiring a backup. It favors changes at least 30 days old and shorter verification reads. Exact allocation and path break ties.
- Modification age is a proxy for workflow impact. Verification workload counts logical bytes for one fingerprint or both sides of a comparison. Elapsed time depends on storage and system load. The summary excludes caution items and preserves unknown allocation. Shared blocks, snapshots and Trash retention can reduce or delay actual savings.

### Verification

- Passed 72 application, 2 contract, 18 infrastructure, 60 desktop, 45 platform, 20 operations integration and 176 renderer tests. Eight tests were ignored in regular Rust runs, including the benchmark run separately. Rust formatting, workspace Clippy, Windows x64 application and platform Clippy, generated contracts, dependency boundaries, TypeScript and lint passed. Existing FileContextMenu Fast Refresh and Vite bundle warnings remain. Windows runtime validation remains outstanding.
- Passed 72 targeted Chromium and WebKit scenarios and repeated the four planner cases after layout changes. Reviewed 1240 × 810 and 900 × 600 captures in `artifacts/phase28/renderer-2819-ui/`. Browser fixtures covered filtering, unknown savings, empty results, explicit selection and cancellation before Trash.
- The macOS debug benchmark scanned 128 temporary files (8 MiB), ranked 64 eligible copies and returned two disjoint pages in 6.71 seconds. Peak process RSS was 31,801,344 bytes. This includes native safety checks and content reads. Large scans may be slow. The planner reports progress and supports cancellation.
- The macOS ARM64 release passed isolated smoke testing in 4.801 seconds. Storage initialized, Spotlight found the fixture, both windows restored and peak frame time was 25 ms over 120 frames. See `artifacts/phase28/native-smoke-2819.json`.

## 28.20 · Scheduled maintenance

In Storage → Schedule, choose an internal volume, a 24-hour or seven-day interval and optional low-space alerts below 5%, 10% or 20% available. The first check runs when eligible. Turn off the schedule to edit or remove it. Cancel an existing job separately in Activity. Completed scans use Storage History.

### Behavior and safeguards

- Scheduling is off by default. The desktop checks on activation and once per minute while enabled. Missed runs collapse into one check. Timers can be delayed during sleep or suspension. The interval begins at submission. Quiet hours use local time, include the start and exclude the end, and may cross midnight. They defer new scans and alerts.
- Admission waits for active jobs and optionally five minutes without input in the scheduling window. The native disk analyzer allows one active scan, runs at background priority and yields between bounded batches. This controls admission and priority. It does not impose a fixed disk throughput limit or monitor other applications.
- Web Locks coordinate windows. Without that API only the main native window schedules. Before submission, the scheduler rechecks settings, quiet hours and activity, matches the mount and identity against refreshed internal volumes and reads current exclusions. It saves the next deadline before invoking conservative analysis. Failed inventory, missing targets and invalid exclusions retry after 15 minutes. An ambiguous scan response waits for the next regular interval to avoid accidental replay.
- Alerts use available bytes at admission. Missing or invalid readings suppress alerts. Settings remain local. No system scheduler, elevation, unattended cleanup, Trash or migration action is involved.

### Verification

- Passed 186 renderer tests including two component tests run separately, 72 application, 2 contract, 18 infrastructure, 4 native usage and 3 disk usage integration tests. Rust formatting, workspace and Windows x64 application/platform Clippy, TypeScript, lint, contracts and dependency boundaries passed. The existing FileContextMenu Fast Refresh warning remains.
- Passed 74 targeted Chromium and WebKit scenarios. Repeated both scheduling scenarios with transitions disabled for screenshots. Reviewed 1240 × 810 and 900 × 600 captures in `artifacts/phase28/renderer-2820-ui/`. The low-space test used a simulated internal volume. Native Windows behavior and multi-day operation across physical sleep cycles remain unverified.
- The macOS ARM64 release passed isolated smoke testing in 5.318 seconds. Storage initialized, direct fallback search found the fixture, both windows restored and maximum frame time was 29 ms over 120 frames. See `artifacts/phase28/native-smoke-2820.json`.
- The release disk usage benchmark scanned 100,000 temporary files across 400 directories in 612.89 ms with peak process RSS of 40,615,936 bytes. This measures the native scanner alone, excluding scheduling and history writes.

## 28.21 · Process integration

Cleanup Review and Recovery Planner display activity alongside the file review. A deferred review allows inspection and selection but disables plan preview. Recheck activity refreshes the same page without rescanning the folder or authorizing a move.

### Activity policy and safety

- The native worker takes a 100 ms disk sample and checks process names within a 4,096-entry bound. The renderer receives aggregate data only. macOS uses the effective user's processes and IOKit read/write deltas across observed whole media. Windows filters local WTS entries by session and reads aggregate physical disk bytes per second via PDH.
- The policy defers on recognized build tools, renderers, encoders and editing applications. A combined rate of 64 MiB/s or more also defers cleanup. This is a conservative initial threshold, independent of disk speed. Missing or empty inventory, truncation, unreadable process names, unavailable disk rates or changed observed macOS device sets prevent approval.
- Native code checks plan preparation, confirmed cleanup and each journaled move after content verification. A late veto stops the remaining batch. Exact duplicate removal and removal of verified migration originals also check activity. Existing file-in-use, identity, keeper, permissions and explicit confirmation checks remain in force. No process control or elevation is requested.
- A recognized tool may be idle. The short sample cannot identify every tool or predict future activity. Aggregate traffic may come from other volumes. Ordinary manual file operations and read-only scheduled scans retain their existing behavior. Windows runtime behavior still needs validation.

### Verification

- Passed 74 application, 2 contract, 18 infrastructure, 63 desktop, 46 platform and 21 operation integration tests. Eight opt-in cases were ignored. Fixtures verified that unknown activity blocks planning, a build invalidates confirmation, rendering after verification stops a journaled move, and a late veto preserves both migration copies.
- Passed 187 renderer tests and all 76 targeted Chromium and WebKit scenarios after compacting the clear status row. Reviewed 1240 × 810 and 900 × 600 screenshots in `artifacts/phase28/renderer-2821-ui/`. Rust formatting, workspace and Windows x64 application/platform Clippy, TypeScript, lint, generated contracts and dependency boundaries passed. The existing FileContextMenu Fast Refresh warning remains.
- The macOS debug probe sampled 633 processes and aggregate disk traffic in 107.86 ms during a build. A separate sample outside Cargo took 110.93 ms. Each native check includes the sampling interval, so large confirmed batches incur additional latency.
- Initial launch attempts timed out at different stages, including a timeout on the earlier installed version. The isolated test now logs its stage and verifies a read-only preview without a proposal when activity defers cleanup. The final macOS ARM64 release passed in 5.789 seconds. Spotlight found the fixture, both windows restored and peak frame time was 26 ms over 120 frames. See `artifacts/phase28/native-smoke-2821.json` and the accompanying log. The cause of the earlier intermittent timeouts remains unconfirmed.

## 28.22 · Performance

### Scanner and renderer

- Disk analysis processes batches of up to 256 entries with up to four concurrent readers. Directory reads, metadata, SQLite writes and ranking stay on native workers. The renderer requests pages asynchronously. Rankings use icons. Previews remain on demand and the existing thumbnail queue bounds concurrent requests.
- Each SQLite batch reuses prepared statements. When the 16 MiB limit stops a transaction and SQLite has rolled it back, the observer stops accepting writes. Completed listings still require freshness and identity checks. Incomplete directories fall back to enumeration. Other errors discard the generation. Cache hits do not authorize cleanup.
- The scanner borrows names where possible and avoids allocating repeated category keys. The file page selects the requested range before sorting, retaining catalog order for equal sizes. The retained catalog still caps at 50,000 files. Scan totals include files outside the catalog.
- Large Files and Largest Folders measure visible rows with five extra rows on either side. The table exposes its full page count and each row's position to assistive technology. A minimum scroll height prevents WebKit from losing position when rows change. Single-cell spacers avoid phantom columns when the compact layout hides metadata.

### Release measurements on macOS ARM64

Run `cargo run --release --locked -p explorer-infrastructure --example scan-scale -- 10000000` with each file count below. Measure the built executable with `/usr/bin/time -l target/release/examples/scan-scale 10000000`. Each process streams generated metadata for 1,000 equal-sized images per directory through the job scheduler, analyzer and SQLite observer. The timer includes the first-directory lookup and excludes the subsequent ranking request. Peak RSS covers the process.

| Generated files | Before (ms) | After (ms) | Before RSS (bytes) | After RSS (bytes) |
| --------------- | ----------: | ---------: | -----------------: | ----------------: |
| 1,000,000       |         448 |        326 |         46,350,336 |        46,399,488 |
| 5,000,000       |       1,614 |      1,284 |         47,136,768 |        47,546,368 |
| 10,000,000      |       3,102 |      2,054 |         49,659,904 |        50,642,944 |

The first completed directory was unavailable at every baseline size and reusable at every final size. These are individual samples. They measure metadata processing and cache behavior without physical reads or content hashing. Peak memory increased slightly.

Run `cargo run --release --locked -p explorer-platform --example usage-bench` for a separate native filesystem test. The disposable tree grows under `target` with 249 empty files and one 4 KiB image per directory. Timing excludes fixture creation and teardown. The native scan runs without the SQLite observer. Peak RSS is cumulative within the process.

| Native files | Scan (ms) | Files/s | Peak RSS (bytes) |
| ------------ | --------: | ------: | ---------------: |
| 100,000      |  1,810.22 |  55,242 |       42,024,960 |
| 1,000,000    |  9,318.37 | 107,315 |       59,539,456 |
| 1,250,000    | 13,115.67 |  95,306 |       75,956,224 |

### Verification

- Passed 75 application, 19 infrastructure, 2 contract, 63 desktop, 46 platform, 3 disk usage, 21 operation and 2 storage recovery tests. Eight opt-in tests were ignored. Coverage includes cancellation, stale and incomplete listings, and filtered page order under ties.
- All 187 renderer tests and 62 targeted Chromium and WebKit scenarios passed. Two repeat cases lost their shared server during navigation. With a dedicated server all eight repeat cases passed. Reviewed the final page row, filename wrapping and action buttons in wide and 420 × 480 screenshots under `artifacts/phase28/renderer-2822/` and `artifacts/phase28/renderer-2822-ui/`.
- Formatting, workspace Clippy, Windows x64 application and platform Clippy, type checking, lint, generated contracts and dependency boundaries passed. The existing FileContextMenu Fast Refresh warning remains. Run the [Windows x64 CI job](../.github/workflows/validate.yml) and repeat native measurements on Windows before making runtime or throughput claims for that platform.
- The macOS ARM64 release passed the isolated launch check in 5.084 seconds with the display kept awake via `caffeinate -du node scripts/smoke.mjs`. Spotlight found the fixture, storage initialized, both windows restored and the slowest of 120 frames took 29 ms. Earlier attempts timed out at Cleanup and Frames. The cause remains unconfirmed. The timeout and assertions were unchanged. See `artifacts/phase28/native-smoke-2822.json` and its log.

## 28.23 · Functional automation

### Regression and safety checks

The shared component policy accepted `account.sqlite-wal.tmp` even though it rejected `account.sqlite-wal`. The new property test reproduced the failure before the fix. Cleanup now applies the same checks to the complete component and to the underlying name after stripping temporary extensions and trailing dots or spaces. A single path component cannot contain a separator. The change tightens eligibility and leaves the IPC schema and confirmation workflow unchanged.

| Boundary             | Evidence                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Component policy     | [Application tests](../crates/application/src/cleanup_safety.rs) enumerate 19 protected names × 2 case variants × 3 padding forms × 5 suffixes. Ordinary temporary files remain eligible for review.                                                                                                                                                                                            |
| Review and execution | [Desktop fixtures](../apps/desktop/src-tauri/src/duplicates/cleanup/tests.rs) reject a protected item in a mixed selection, check a read-only permission change after review and consume cancelled or superseded proposals without opening a journal. Existing cases cover changed content with restored timestamps, active files, duplicate keepers and unknown activity.                      |
| Trash handoff        | [Operation fixtures](../crates/platform/tests/operations.rs) inject an unsupported Trash operation at each of three positions. Earlier moves have restorable receipts, the failed handoff is uncertain and later items remain untouched. The fake bin and every source share a disposable root. Existing cases reject direct delete requests and cover journal failures and verified migration. |
| Recovery and scope   | The workspace suite covers reopening incomplete journals without replay, malformed rule catalogs, cloud and ownership checks, replaced paths, link traversal, missed events, disconnection and migration verification failure.                                                                                                                                                                  |
| Browser behavior     | [Playwright fixtures](../tests/e2e/unified-workspace.spec.ts) distinguish a native uncertain outcome from a lost response. Cancelling an acknowledged dialog clears consent. After either failure, one handoff was attempted, the old plan is unavailable and a fresh scan starts without selections. No real Trash operation runs through this transport.                                      |

### Verification

- Run `cargo test --locked --workspace -- --test-threads=1` and `pnpm exec playwright test tests/e2e/unified-workspace.spec.ts --grep 'storage|cleanup|recovery planner|duplicate|migration|cloud|uninstaller|maintenance|file operations' --workers 3`. The existing [CI workflow](../.github/workflows/validate.yml) runs workspace and browser tests. Windows runtime, junctions, NTFS, exFAT, removable volumes and real native Trash round trips still need separate platform qualification.
- All 90 targeted Chromium and WebKit scenarios passed. Reviewed the 1280 × 720 failure view under `artifacts/phase28/renderer-2823/`. It shows zero confirmed moves, identifies the uncertain item and directs the user to check Cleanup History and Trash before retrying.
- Passed 286 Rust tests with 11 opt-in cases ignored, 187 renderer tests and four release configuration tests. The first workspace run with the final tests lost the schemars dependency during the documentation step while Clippy was running. A separate `cargo test --locked --workspace --doc` passed across all five libraries. Rust formatting, workspace Clippy, Windows x64 application and platform Clippy, TypeScript, lint, generated contracts and dependency boundaries passed. The existing FileContextMenu Fast Refresh warning remains.
- Prettier passed for changed files. The repository-wide check flagged 50 pre-existing documentation and proposal files and encountered a temporary fixture during teardown. No formatter exclusions were added. Remaining checks ran individually.
- The opt-in debug cleanup benchmark ran separately with 1,024 generated files totaling 128 MiB. Scan and first page took 1.849 seconds, 17 previews took 1.965 seconds and peak process RSS was 33,505,280 bytes. Run `cargo test --locked -p explorer-desktop --bin explorer-desktop cleanup_benchmark -- --ignored --nocapture` to repeat.
- The macOS ARM64 release passed the isolated launch in 4.726 seconds with the display awake and a foreground check. Two earlier launches timed out at Frames. The cause remains unconfirmed. The successful run restored two windows, found the Spotlight fixture and recorded eight interactions and a maximum frame time of 24 ms over 120 frames. See `artifacts/phase28/native-smoke-2823.json` and its log.

## 28.24 · Visual automation

### Coverage and corrections

- [Storage visual scenarios](../tests/e2e/storage-visuals.ts) use the existing isolated transport in [unified workspace](../tests/e2e/unified-workspace.spec.ts). Chromium and WebKit each exercise six combinations with reduced motion, US English and UTC. Each case verifies the reported pixel ratio and the dimensions of the full device screenshot.

| Layout            | Theme | CSS viewport | Scale | Device pixels |
| ----------------- | ----- | ------------ | ----: | ------------- |
| macOS and Windows | Light | 900 × 600    |  100% | 900 × 600     |
| Windows           | Dark  | 1152 × 720   |  125% | 1440 × 900    |
| Windows           | Light | 1280 × 720   |  150% | 1920 × 1080   |
| macOS and Windows | Dark  | 1920 × 1080  |  200% | 3840 × 2160   |

- Shift+F10 opens the file menu, End reaches the last action and Escape returns to the grid. The initial Windows layout left the chart caption on the total after focus moved to Travel. The chart now displays Travel and 300 KB and highlights its parent in the directory list.
- The Windows layout previously hid the lock and review heading icons. Both layouts show these icons and retain accessible control names. The protected original remains disabled. The review dialog focuses Cancel and restores focus to its opener when dismissed. Keyboard checks verify visible focus, the acknowledgement checkbox, disabled and enabled Trash states, viewport fit and cancellation without dispatching a move.
- The contrast calculation checks opaque foreground and background colors on the enabled scan and Trash buttons against a minimum ratio of 4.5 to 1. This is a targeted check. Screen reader testing with VoiceOver and NVDA and native Windows display scaling still require separate validation.

### Reference images and verification

Reviewed [14 macOS-host reference images](../tests/e2e/unified-workspace.spec.ts-snapshots), seven per browser. They cover the focused menu, disk chart, protected file row and light and dark confirmation dialogs in both layouts. Component comparisons use CSS pixels with a maximum differing pixel ratio of 0.002. Full device captures are separate review artifacts. Windows layout images use a browser platform override on macOS. Other hosts run the behavioral checks and capture images without comparing them against macOS font rendering.

Run `pnpm exec playwright test tests/e2e/unified-workspace.spec.ts --grep "storage visuals" --update-snapshots=none` to verify the references. Inspect the expected, actual and diff images before updating only an intended change. CI runs the scenarios in the [renderer job](../.github/workflows/validate.yml).

- All 112 targeted browser tests passed with snapshot updates disabled, including the 12 visual cases. Full captures are in `artifacts/phase28/renderer-2824-final/`. The separate 100,000-entry grid fixture mounted at most 23 rows in both engines. During this concurrent run, navigation p95 was 85.8 ms in Chromium and 46 ms in WebKit. Scroll frame p95 was 33.3 ms and 27 ms respectively.
- Passed 187 renderer, 66 native desktop, 3 disk usage, 22 file operation and 4 release configuration tests. Seven opt-in native cases were ignored. Rust formatting, workspace Clippy, TypeScript, lint, contract generation checks, dependency boundaries and formatting for changed files passed. The pre-existing FileContextMenu Fast Refresh warning remains.
- The macOS ARM64 release passed the isolated launch check in 4.947 seconds after one timeout during Frames. The unchanged retry restored both windows, found the search fixture via direct fallback and completed eight interactions over 120 frames with a maximum frame time of 28 ms. See `artifacts/phase28/native-smoke-2824.json` and the accompanying log.

## 28.25 · Cleanup security audit

### Release decision

The [mandatory checks](../scripts/cleanup-audit.mjs) require an explicit pass from each of 22 named Rust tests. [Packaging](../scripts/package-release.mjs) runs the checks before creating a staging directory for signed or unsigned candidates. Native [CI](../.github/workflows/validate.yml) runs them on the macOS and Windows jobs. Any unauthorized destructive action blocks release even if the automated checks pass.

Run `pnpm cleanup:audit` on the native host. A failed Cargo command stops the run. A successful command with empty, missing, duplicated, ignored or unexpected test results also stops packaging. The audit removes signing and notarization variables from the test process environment. Run `pnpm release:check` to exercise result handling without producing a package.

### Safety coverage

| Boundary                 | Verification                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scope and disconnection  | [Storage fixtures](../crates/platform/tests/storage_recovery.rs) first verify an ordinary reviewed file. They replace its containing directory with a symlink on macOS or a junction on Windows, then simulate an offline root and a new occupant. The previous scope must reject each transition. The original, outside file and new occupant retain their bytes. Both trees reside inside one temporary directory.  |
| Approval and handoff     | [Desktop tests](../apps/desktop/src-tauri/src/duplicates/cleanup/tests.rs) cover expired, cancelled and superseded approvals, permission changes, open files, changed content, duplicate keepers and a late activity veto. [Operation tests](../crates/platform/tests/operations.rs) check identity after a journal wait, a replaced entry or parent, direct delete refusal, unavailable Trash and migration failure. |
| Rules and protected data | [Rule validation](../crates/infrastructure/src/cleanup_rules.rs) checks the compiled catalog and rejects changed resolvers, automatic retention, weakened exclusions, unsupported fields and malformed data. Other required tests cover temporary copies, protected duplicates, cloud residency and storage capabilities.                                                                                             |
| Interrupted cleanup      | An [isolated child process](../crates/infrastructure/tests/cleanup_recovery.rs) commits synthetic journal records and exits without running destructors. Two successive reopens distinguish planned, pending, received and completed handoffs. Three interrupted items remain visible and all four fixture files survive. No real Trash operation or power loss is simulated by the journal writer.                   |

### Results and limits

- The macOS ARM64 host passed all 22 required checks and five release configuration tests. No unauthorized move or deletion was observed in the exercised cases. The fixture verifies recovery after process exit. Hardware failure, actual volume ejection, native Windows junction behavior, NTFS and exFAT still require platform qualification. A host check cannot certify a different target architecture.
- Passed all 76 targeted Chromium and WebKit scenarios, including screenshot comparisons with updates disabled. Reviewed the uncertain handoff view under `artifacts/phase28/renderer-2825/`. It showed zero confirmed moves, identified the uncertain item and required a new scan. Navigation p95 in the 100,000-entry fixture measured 85.5 ms in Chromium and 51 ms in WebKit. Each engine mounted at most 23 rows.
- All 288 workspace unit and integration tests passed. Eleven opt-in cases were ignored. The documentation step initially reported a missing schemars dependency during concurrent builds. A separate `cargo test --locked --workspace --doc` passed. Rust formatting, workspace Clippy, 187 renderer tests, type checking, lint, generated contracts, dependency boundaries and formatting for changed files passed. The existing FileContextMenu Fast Refresh warning remains.
- The opt-in debug benchmark scanned 1,024 files totaling 128 MiB and returned its first page in 1.909 seconds. It prepared 17 previews in 1.831 seconds. Peak process RSS was 33,357,824 bytes.
- The isolated macOS ARM64 release launched and completed the smoke check in 5.669 seconds. Both windows restored, search found the fixture through direct fallback and the slowest of 120 frames took 30 ms. See `artifacts/phase28/native-smoke-2825.json` and its log. No installer was created or distributed.
- The Windows x64 and ARM64 fixture passed cross-target Clippy with warnings denied. The normal integration target pulled in Criterion's alloca dependency, which required a Windows C header unavailable on this Mac. A temporary Cargo manifest used the same storage recovery source, workspace application and platform libraries, tempfile and pure Rust BLAKE3 without the benchmark dependency. These were compile checks only. Native CI must run the junction test on Windows.

## 28.26 · Release validation

**Keep 0.3.0 internal.** Both ad-hoc signed Mac packages passed a launch test on the same Apple silicon Mac running macOS 27.2.1. Launch timing was inconsistent across attempts. Public distribution remains on hold.

| DMG copy        | Successful smoke duration | Slowest frame | Report                                         |
| --------------- | ------------------------: | ------------: | ---------------------------------------------- |
| ARM64, native   |                   5.267 s |         26 ms | [ARM64](benchmarks/phase28-arm-install.json)   |
| x86_64, Rosetta |                   8.339 s |         26 ms | [Intel](benchmarks/phase28-intel-install.json) |

These durations cover the entire smoke test through shutdown. Each run restored two windows, exercised eight interactions over 120 frames, registered for volume notifications and found one search result through direct fallback. Both apps recorded the final storage checkpoint.

### Package checks

- Built application revision `1c56367` using Node 24.24.0, pnpm 11.25.0 and Rust 1.100.1. Ran `pnpm release:package` for `aarch64-apple-darwin` and `x86_64-apple-darwin`. Each build passed all 22 required host checks. The notices covered 595 packages with 303 license texts and no missing entries.
- Verified the [four archive hashes](benchmarks/phase28-SHA256SUMS), disk images, signatures, CPU architectures, bundle identifiers, versions and bundled icons. For each target, `pnpm release:dmg` copied the app from a read-only mount, detached the image and compared the copy with the ZIP contents and notices before launch.
- Several direct executable runs timed out during frame sampling. A separate run recorded a 300 ms frame against a 250 ms limit. Launch Services exercises the Finder launch path. One ARM64 attempt still timed out on this path. The table records successful retries with unchanged thresholds. Investigate the stalls before release.

### Regression and platform coverage

- A clean source export passed `pnpm check`, including 187 renderer tests. The working directory's formatting check also included 44 untracked planning files for phases 29–32 and failed on those files. The existing FileContextMenu Fast Refresh warning remains. Six release configuration tests passed.
- Rust formatting, workspace Clippy with warnings denied, 288 workspace tests and documentation tests passed. Eleven opt-in cases were skipped in the workspace run. A separate ARM64 mount test detected attachment and removal and verified that a failed move to a full disposable disk image preserved the source.
- All 286 Chromium and WebKit tests passed with snapshot updates disabled. In the 100,000-entry fixture, navigation p95 was 88.3 ms and 48 ms respectively. Scroll frame p95 was 33.3 ms and 27 ms. Each engine mounted at most 23 rows. Reviewed the compact dark confirmation and light partial-result screenshots in `artifacts/phase28/renderer-2826`. These are browser fixtures.
- Windows x64 and ARM64 application and platform libraries passed cross-target Clippy using pure Rust BLAKE3. Native Windows execution, junction behavior, screenshots and packaging remain pending in [validation CI](../.github/workflows/validate.yml) and [package CI](../.github/workflows/packages.yml). Physical Intel hardware, removable media and filesystem qualification remain outstanding.
- Retain the [Phase 25 distribution hold](PHASE25_VALIDATION.md). Developer ID signing, notarization, clean-machine Gatekeeper checks, production update verification and a fresh dependency advisory review remain outstanding.
