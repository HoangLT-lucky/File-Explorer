# Extend Phase 7 storage analysis with file evidence and durable history

## Branch and scope

- Feature branch: `feature/phase-7-storage-analysis`
- Base branch: `main`
- Implementation commit: `fe72b34`
- Phase: 07.3, still incomplete; this change does not advance Phase 08.

## Problem and resulting behavior

Storage previously exposed directory totals but lacked file-level investigation, native volume capacity, and durable scan history. Users can now analyze a folder, inspect its largest files, filter observations by inferred inactivity, review Downloads candidates, compare completed scan summaries for the same root, and inspect volume capacity separately from scan coverage.

For example, choosing a 180-day inactivity threshold returns files whose available native timestamps support that inference. A recent access, modification, or creation date prevents that suggestion. Missing evidence does not become a claim that a file was never opened. Adding an item to review does not move or delete it.

## Changes

### Storage investigation

- Bounded Rust file catalog, descending-size file pages, large-file heatmap, and largest-directory table.
- Unused Files and Forgotten Downloads filters with 30/90/180/365/730-day presets and a custom threshold of 1–36,500 days.
- Evidence panel showing access, modification and creation dates, with intentional use explicitly unrecorded.
- Extension-based file categories, proportional binary treemap with a labeled remainder, and paginated directory legends.
- Open-folder and non-destructive review actions using native paths.

### Volumes and history

- macOS and Windows adapters provide filesystem type, mount path, and total/free/available capacity; unavailable capacity stays explicit.
- Volume overview separates native capacity from the latest matching whole-volume scan.
- SQLite retains the latest 100 completed scan summaries atomically, with per-root history timelines.
- History persists independently of the active workspace. Failed persistence surfaces as a failed job; cancelled scans are not saved.
- Weak storage-worker handles allow the owning worker to shut down cleanly.

### Architecture and safety

- Filesystem work and classification remain in Rust; React consumes bounded typed IPC responses.
- Generated Rust schemas, TypeScript declarations and validators cover file pages, history and expanded volume/scan responses.
- File queries execute on a blocking worker and validate the active scan identifier, mode, threshold and offset.
- Protected-root selection no longer bypasses exclusions. Native cloud-placeholder flags, links, special files and known cross-volume descendants are excluded.
- Exclusion counts and observed excluded-file bytes remain distinct from unknown skipped-subtree sizes.
- No content hashing, hydration, cleanup, Trash transaction or source-file mutation is introduced.

## Bounds and accounting

| Resource                     | Limit or interpretation                                      |
| ---------------------------- | ------------------------------------------------------------ |
| Retained file catalog        | 50,000 files and 32 MiB of accounted records                 |
| Directory hierarchy          | 2,048 nodes                                                  |
| Scan observations            | Approximately 100,000, stopped at a 256-entry batch boundary |
| File response                | At most 128 observations per page                            |
| Completed history            | Latest 100 summaries                                         |
| Scheduler memory reservation | 64 MiB; not a measured allocator ceiling                     |
| Size accounting              | Logical bytes, not exclusive reclaimable space               |

Catalog overflow preserves aggregate accounting and reports partial file coverage. History stores summaries, not historical file catalogs. Traversal is not an atomic filesystem snapshot; hard-link entries may contribute more than once.

## Validation

The implementation validation recorded in [Phase 07.3 evidence](../PHASE073_VALIDATION.md) includes:

- **80 Rust tests passed:** aggregation, native capacity, catalog bounds, protected roots, exclusions, evidence classification, sorting, atomic history retention, restart durability and worker shutdown.
- **17 frontend tests passed:** component behavior and treemap area/remainder accounting.
- **52 Chromium/WebKit tests passed:** paging, thresholds, Downloads scope, evidence, history, capacity and existing regressions.
- `pnpm check`: type checking, lint, formatting, frontend tests, generated-contract parity and architecture boundaries passed.
- Workspace Clippy with warnings denied, Rust formatting and production frontend build passed.
- Windows platform cross-compilation passed for `x86_64-pc-windows-msvc`.
- Native macOS app startup logged database readiness and the React/IPC handshake.

Browser tests use test-only IPC fixtures. They do not establish native end-to-end acceptance. No new native throughput, p95 latency or memory-soak benchmark is claimed.

## Screenshots

The README screenshots were refreshed. These show the shared application UI with browser test fixtures, not native Tauri captures.

![Explorer in light appearance with test data](../design/phase073/browser-fixture-explorer-light.png)

![Storage analyzer in dark appearance with test data](../design/phase073/browser-fixture-storage-dark.png)

## Limitations and remaining Phase 7 work

- Native visual inspection could not complete because the desktop-control tool stalled and returned an expired continuation. Native screenshots, screen-reader qualification and Windows runtime validation remain open.
- Timestamp evidence supports inference only. Intentional-use capture and sufficient observation coverage for never-observed claims are not implemented.
- Protection rules are conservative and not yet customizable. Logical size is not a promise of reclaimable space.
- Million-file disk-backed aggregation, memory-soak and native concurrent browse/scan qualification remain open.
- Media decoding, camera metadata, fullscreen comparison, transaction-safe file operations, duplicate verification and indexed global search remain open.
- Review needs richer evidence, identity revalidation and explicit confirmed native Trash transactions before destructive actions can be added.

## Review focus

Verify protected-root/placeholder exclusions, bounded catalog and IPC behavior, conservative timestamp classification, atomic history retention, worker shutdown, and partial-result wording. Treat the browser screenshots and Windows cross-compile as scoped evidence, not completion of native platform acceptance.

## Documentation

README, the Phase 07.3 validation report, roadmap and IPC documentation describe this implementation and its limits. This file is the PR-ready description for this feature branch.
