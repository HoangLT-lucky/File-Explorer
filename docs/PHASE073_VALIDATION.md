# Phase 07.3 — implementation and acceptance status

Date: 2026-12-10. **Phase incomplete; do not advance to the next phase.**

This change connects the existing desktop foundations to real directory browsing and bounded storage analysis. It is not completion of the full professional media/file-management specification. Native visual acceptance is blocked, and the feature gaps below remain open.

## Existing functionality inventory

| Area           | Before this change                                                                                                                                          | Preserved / integrated                                                                                                                         |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Platform       | macOS and Windows adapters for native paths, directories, volumes, shell actions, clipboard, metadata and appearance; several native qualification limits   | No adapters removed. Native code units are preserved in browsing transport.                                                                    |
| Filesystem     | Bounded enumeration, filtering/sorting, immutable observed snapshots, paging, cancellation, partial results, central job integration                        | Native Explorer now reads this engine through typed IPC.                                                                                       |
| Jobs           | Bounded admission, priorities, cancellation, pause for cooperative producers, progress, retries, dependency handling                                        | Directory work remains interactive; disk usage runs at background priority and yields every 256 observations.                                  |
| Persistence    | SQLite migrations, typed collection storage, backups, workspace persistence, bounded cache infrastructure                                                   | Existing shell save/restore retained. Review references and workspace panel arrangements additionally use validated local webview preferences. |
| Desktop        | Native decorations, tabs/reordering, history, address input, panel resizing, appearance/density, volume-label discovery, native menu, errors, task controls | Retained in one six-workspace shell.                                                                                                           |
| Design preview | Synthetic Explorer variants, media comparison/filmstrip, illustrative metadata/storage, component specimens                                                 | Retained explicitly under Settings → Developer tools. Not promoted into native functionality.                                                  |
| Performance    | Recorded native/filesystem/job/cache benchmarks and synthetic 100k-item rendering checks                                                                    | Existing probes remain; this report separates their scope from new native workflows.                                                           |

The previous richer screens were a synthetic preview, separate from the native shell. Working thumbnail decoders, photo metadata services, content/search indexing, archive browsing and a transaction-safe file-operation engine were not present to reuse. Platform open/trash primitives are not a complete file-operation service.

## Updated architecture and navigation

Six primary workspaces: **Explorer, Gallery, Storage, Search, Activity, Settings**. Native window decorations remain enabled. Shared shell owns tabs, address/search controls, sidebar, inspector, status/activity, connection state and notifications. Settings now shows controls that affect the native workspace; old specimen controls remain labeled in the design preview.

- `NativeDirectory` consumes `browse_directory`; `NativeStorage` consumes `storage_usage`.
- `browse_directory` delegates to `FilesystemEngine`, using the existing job manager and native filesystem provider. Requests and responses are Rust schemas, generated TypeScript and CSP-safe validators.
- `UsageScan` lives in the application layer, depends on the filesystem port, and executes in the existing scheduler. Tauri handles admission/serialization; React renders results.
- Storage modes share the same retained `UsageResult`. Switching chart modes or drilling into a directory does not rescan the filesystem.
- Existing domain → application → adapters dependency rules are retained; the dependency boundary check passes.

Storage contains the nine requested subsection destinations. Unimplemented subsections explicitly explain their unavailable state; they do not show fabricated recommendations or statistics.

## Implemented scope

- Real local directory navigation and metadata, native path transport, list/details/grid, keyboard selection, sorting, filename filtering and bounded page navigation.
- Dual independent browser panes, with unique grid IDs for accessible active-descendant references.
- Gallery filters media filenames from the current bounded page; it explicitly states that native thumbnails and camera metadata are unavailable.
- Search filters the current directory through Rust. It does not claim indexed global search.
- Per-workspace panel sizes/visibility saved locally when changing workspaces; current shell geometry also retains the existing durable save behavior. Themes and density remain persistent.
- Read-only review queue accepts Explorer/Gallery/Search entries and Storage directories, deduplicates native paths and persists up to 500 references locally. No deletion command is exposed.
- Storage scan aggregates logical bytes into a bounded directory hierarchy. Sunburst shows two descendant levels, keyboard drill-down, parent navigation and a textual directory legend. A one-level strip treemap provides an alternative view of the same directory children.
- Storage can reveal a selected directory in Explorer. Explorer supplies its current folder as the scan root. Activity shows scheduler jobs and cancellation.
- Volume discovery retains refresh, partial availability and failure/retry behavior. Capacity and filesystem type remain unavailable rather than guessed.

## Bounds, accounting and safety

Directory responses contain at most 256 entries. Two browsing requests can execute concurrently. Four completed snapshot roots are retained by the bridge; engine expiration remains five minutes. A browsing request stops waiting and requests cancellation after 30 seconds; blocked native OS calls are still subject to existing platform limits.

Storage traversal is metadata-only, no-follow for discovered children, skips cross-volume descendants when volume identity is known, and excludes conservative system/application/cache/dependency names. It yields every 256 entries, retains at most 2,048 directory nodes, rejects oversized roots, and skips descendant paths exceeding 4,096 display bytes. It stops at approximately 100,000 observations (at the next batch boundary), with an explicit partial flag. Permission/enumeration failures also mark results partial. The declared job memory budget is 16 MiB; it is not an allocator guarantee.

Charts render at most 160 ring segments or 64 rectangles; the legend shows 64 children. Remaining chart detail is available by drilling down only where a parent is represented. This is a bounded initial visualization, not full million-file LOD support.

Logical sizes may count hard-link entries more than once. Shared extents, sparse allocation, snapshots and exclusive reclaimability are not inferred. Excluded-entry counts are not excluded-byte totals. Files directly under a selected directory are reported separately from child-directory segments. Changes during traversal are not an atomic filesystem snapshot.

Usage history is unknown. No claim of “never opened” is made. No content reads, hashing, thumbnail generation or scans are recorded as intentional usage. No automatic cleanup or Trash operation exists in this integration; therefore no destructive test touches user files. Review references are not authorizations for future deletion.

## Functional test evidence

- Final Rust workspace run: **71 tests passed**, including the new native storage fixture. The storage fixture verifies parent aggregation, dependency exclusion and logical byte totals on disposable native files.
- TypeScript checking, frontend lint, generated contract parity, formatting and dependency boundary checks passed through `pnpm check` (15 frontend unit/component tests, generated contracts, lint, type checking, formatting and architecture boundaries).
- Chromium and WebKit: **48/48 Playwright tests passed**. Includes existing preview regressions and new test-only transport fixtures for native shell paging, bounded rendering, dual-pane unique IDs, review queue and keyboard storage drill-down.
- Existing shell component checks include volume partial/failure retry, startup recovery, keyboard commands, panel resizing, tabs/history, menu focus restoration and save-before-quit behavior.
- Production frontend build passed. A concurrent build/test attempt initially raced while Vite replaced embedded assets; rerunning Rust tests after the frontend build completed passed.
- Native macOS ARM64 app launched: database initialization and React/IPC handshake recorded.
- Native smoke: 120 frames, 8 interactions, one active background job, state restoration true, maximum observed frame 20 ms, total process duration 2,676 ms, exit 0.

Transport-fixture tests verify presentation behavior, not the native IPC implementation. Native filesystem and storage integration tests verify backend behavior; neither is a substitute for the full requested end-to-end native workflow matrix.

## Visual review and accessibility

Browser fixture captures under `docs/design/phase073/` show the actual shared shell components with explicitly synthetic **test-only IPC data**. Explorer light and Storage dark captures were visually inspected: neutral layered surfaces, compact rows, clear selection, aligned metadata, readable chart/legend and consistent navigation. Byte formatting was refined after review. These are not native screenshots and do not satisfy the requested native visual acceptance gate.

The Tauri process launched successfully. Native screenshot collection failed: the native UI tool returned an expired continuation after stalling, and `screencapture` reported “could not create image from display”, including outside the sandbox. No native screenshots are claimed.

Keyboard tests cover panels, file selection, tabs, menus and chart drill-down. Dual-pane duplicate IDs were corrected. Existing light/dark, reduced-motion and 1024/1280/1440/1920/2560 browser viewport checks pass; the prior design preview retains 1×/2× screenshot coverage. Native screen-reader behavior, mixed DPI, contrast audit and Windows 11 visual/runtime qualification remain unverified. Storage legend truncation and narrow dual-pane ergonomics need further work.

## Performance comparison

| Probe                            | Existing Phase 06 sample | This change |
| -------------------------------- | ------------------------ | ----------- |
| Native smoke process duration    | 2,954 ms                 | 2,676 ms    |
| Maximum frame in 120-frame smoke | 33 ms                    | 20 ms       |
| Interactions / active jobs       | 8 / 1                    | 8 / 1       |

These are single smoke samples with different build/environment conditions; they do **not** establish a speed improvement or p95 regression budget. See `docs/benchmarks/phase073-native-smoke.json`.

The retained synthetic 100k-item check mounted 35 cells in both engines. Its two-frame jump sample was 16.5 ms in Chromium and 61 ms in WebKit; these browser samples are not native directory/scan benchmarks. No million-file traversal, eight-hour memory soak, real media decoder or concurrent browse/scan performance qualification is claimed.

## Missing functionality and roadmap within Phase 07.3

1. Native visual review in both themes for the full requested 15-view set; Windows 11, multiple sizes/scales and screen-reader qualification. Keep the phase acceptance gate open.
2. Scoped thumbnail/preview delivery and decoder isolation; original-aspect image grid, fullscreen viewer, RAW/video coverage, native icons, synchronized comparison and filmstrip.
3. Media services for EXIF/IPTC/XMP, camera/lens/exposure, histograms, non-destructive ratings/labels/flags, collections, filtering and batch metadata operations.
4. Transactional file operations, archive browsing, multiple windows, file drag/drop, grouping, custom column persistence, full column/gallery native browsing modes and complete context actions.
5. Volume capacity/filesystem/mount details; scalable disk-backed aggregation, file-level heatmap, largest-file/directory tables, categories, history, better treemap and complete navigation/context/preview semantics.
6. Usage evidence storage, observed user opens/previews, native access metadata, configurable thresholds and honest confirmed/inferred/never-observed/unknown classifications. Cloud-placeholder and customizable protected-file classification must precede personal cleanup recommendations.
7. Duplicate hashing/byte verification, forgotten-download and inactivity queries, indexed global search, search previews and cross-workspace duplicate comparison.
8. Review queue previews, usage/protection evidence, identity revalidation, estimated exclusive reclaimability and an explicit confirmed native Trash transaction. Queue persistence currently uses webview local storage; migrate to the shared database with identity records before adding destructive actions.
9. Complete per-tab lossless navigation restoration, saved named layouts, filmstrip sizing, layout presets, per-workspace view preferences and content-maximize action. Current panel layout storage is webview-local, not multiwindow synchronized.

No next phase was started. Remaining missing features are implementation work, not completed controls or deferred acceptance passes.
