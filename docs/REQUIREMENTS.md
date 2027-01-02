# Product requirements

> [Phase 29 · SA-34](PHASE29_VALIDATION.md#sa-34--safety-testing) Only one competing request can consume a force review. A dropped request must cancel pending work and leave admission with its worker. A late response must not restore an offer across a hidden window. Force quit requires fresh idle evidence immediately before dispatch.

> [Phase 29 · SA-33](PHASE29_VALIDATION.md#sa-33--functional-testing) Verify navigation across all seven views, focus return from inspectors, visible provider limitations, capture history, task refresh and recovery from denied requests. Keep the settings handoff and external process controls out of the native walkthrough.

> [Phase 29 · SA-32](PHASE29_VALIDATION.md#sa-32--performance-optimization) Measure native idle and active resource use separately. Benchmark full-size process samples and incremental scrolling. Preserve tie ordering, unknown metrics, partial coverage, process identity and keyboard navigation.

> [Phase 29 · SA-31](PHASE29_VALIDATION.md#sa-31--empty-loading-and-error-states) Distinguish loading, no matches, empty or incomplete inventories, unavailable providers and denied requests. Preserve valid zero readings and allow manual process recovery while paused.

> [Phase 29 · SA-30](PHASE29_VALIDATION.md#sa-30--keyboard-shortcuts-and-accessibility) Support keyboard entry into the last activity tab, preserve Control+Option navigation, describe process identity and safety, and return focus to the selected row or its filter on dismissal.

> [Phase 29 · SA-29](PHASE29_VALIDATION.md#sa-29--system-activity-settings) Share the 3, 5 or 10 second interval between Settings and the monitor. Default to 3 seconds, 500 events, no hidden sampling and no optional task notices. Confirm smaller limits and keep mandatory protections read-only.

> [Phase 29 · SA-28](PHASE29_VALIDATION.md#sa-28--history-and-audit-log) History must show the newest 500 recorded events across launches. Users can search, filter by action or result and export all matching pages to JSON or CSV. A failed refresh must remove the previous snapshot and export.

> [Phase 29 · SA-27](PHASE29_VALIDATION.md#sa-27--rule-based-recommendations) Recommendations require sustained evidence and a read-only link to relevant measurements. Gaps and unsupported metrics cannot stand in for measured pressure. A cached drive inventory cannot count as multiple observations.

> [Phase 29 · SA-26](PHASE29_VALIDATION.md#sa-26--diagnostics-center) Diagnostics must capture on request, show unavailable or incomplete samples, restrict file inspection to eligible instances, clear stale results and preview redacted data before copying.

> [Phase 29 · SA-25](PHASE29_VALIDATION.md#sa-25--startup-and-background-items) Startup and background items are read-only in File Explorer. Display scope and incomplete results without claiming a definition is enabled or running. Use the operating system settings interface for changes.

> [Phase 29 · SA-24](PHASE29_VALIDATION.md#sa-24--photographer-specific-monitoring) Distinguish the observed disk write rate from possible catalog, scratch, RAW, export and render work. A profile must never grant process control. Unknown or zero writes must never be presented as evidence that an editor can be safely closed.

> [Phase 29 · SA-23](PHASE29_VALIDATION.md#sa-23--shutdown-protection) Offer wait, safe cancellation or continue when quitting with active work. Save every workspace before cancellation. A timeout must leave work running. On restart, show the count of interrupted operations and direct users to journal review.

> [Phase 29 · SA-22](PHASE29_VALIDATION.md#sa-22--file-operation-integrity) Record each planned item before starting a batch. Verify staged and published data, recheck both copies before cross-volume removal, and refuse to overwrite a replacement during rollback. Interrupted operations must stay visible across journal reopens without automatic replay or deletion.

> [Phase 29 · SA-21](PHASE29_VALIDATION.md#sa-21--task-lifecycle-and-scheduling) Managed folder and storage scans, thumbnails and previews must share a per-volume limit. Contention must release the worker. Running jobs keep permits through cancellation until the step returns. Paused work must respect remaining retry delays and dependency waits on resume. Active jobs and needed prerequisites must survive history pressure.

> [Phase 29 · SA-20](PHASE29_VALIDATION.md#sa-20--task-manager-interface) Task Activity shows session jobs with identity, state, progress and available source and destination names. Only supported actions are available. Unknown totals do not imply zero progress. Failed status reads preserve the last rows and disable controls until a fresh snapshot arrives.

> [Phase 29 · SA-19](PHASE29_VALIDATION.md#sa-19--advanced-process-actions) Controlled restart requires separate confirmation, a graceful quit, verified exit and one reopen of the same signed installation. A new owned process must be verified before reporting success. There is no force fallback, suspend or process-tree termination.

> [Phase 29 · SA-18](PHASE29_VALIDATION.md#sa-18--protected-system-processes) Critical processes, security services and privileged or system processes remain monitor-only. A verified app signature cannot clear a protective signal. No override is available. Unknown ownership or identity blocks both quit actions.

> [Phase 29 · SA-17](PHASE29_VALIDATION.md#sa-17--restricted-force-quit) Force quit requires an accepted normal quit request, a five-second wait, a matching stalled instance, verified write counters, separate native confirmation and an explicit acknowledgement of possible data loss. No automated retry, bulk action or override is available.

> [Phase 29 · SA-16](PHASE29_VALIDATION.md#sa-16--graceful-termination) Accept only a normal quit request for one verified current-user application, after native confirmation. Recheck identity and protection, bound the wait and distinguish acceptance from verified exit. Never retry, escalate or act on an arbitrary PID.

> [Phase 23](PHASE23_VALIDATION.md) · Preserve original state on corruption, refuse incompatible backups, recover valid windows independently, and leave interrupted file changes for explicit review. Require native consent for permanent deletion and replacement. Release gates remain open.

> [Phase 22](PHASE22_VALIDATION.md) requires selection-scoped OS handoff, explicit launch consent, native keyboard conventions, recoverable deletion, permission-aware browsing, indexed search fallback and drive reconciliation. Preserve OS ownership of associations and shell defaults.

> [Phase 21](PHASE21_VALIDATION.md) covers native storage, mounted shares and OS-managed sync roots. Content download requires per-file consent. Credentials and sync remain under OS control.

> [Phase 20](PHASE20_VALIDATION.md) extends FR-14 with read-only ZIP, TAR, TAR.GZ, GZIP and supported 7Z workflows. New formats require licensing review. No archive member is executed.

> [Phase 19](PHASE19_VALIDATION.md) implements FR-13 with 13 overlapping categories, file age filters, cautious estimates, explicit selection previews and journaled Trash. Protected locations stay outside the cleanup scan.

> [Phase 18](PHASE18_VALIDATION.md) covers FR-12 and the perceptual detection portion of FR-17. Review distinguishes exact contents, similar images, conflicting names and hard links. Only exact copies qualify for confirmed Trash.

> Phase 17 covers one authorized tree at a time for FR-07 and FR-09 and the macOS candidate provider for FR-17. [Scope, opt-in rules and validation](PHASE17_VALIDATION.md).

> [Phase 16](PHASE16_VALIDATION.md) · FR-11 now includes folder and volume walks, identity-aware byte accounting, partial progress, charts, ranked tables, age and type distributions, local summaries, comparison and explicit reveal.

> [Phase 15](PHASE15_VALIDATION.md) adds FR-10 culling, paired captures, camera and exposure filtering, collections, optional sensor views and explicit XMP interchange. Preserve originals and keep edits out of scope.

> [Phase 14](PHASE14_VALIDATION.md) implements image navigation and comparison under FR-06 and the embedded RAW previews and read-only metadata portion of FR-10. Ratings, collections, sensor processing and sidecar updates remain separate.

> [Phase 13](PHASE13_VALIDATION.md) implements the FR-06 preview entry points, document and media controls and metadata fallback. External Open With handoff remains outside this phase.

> [Phase 11](PHASE11_VALIDATION.md) · Watch retained browse roots, batch external changes, recover lost events and refresh drive lists without recursive per-directory subscriptions.

> [Phase 10](PHASE10_VALIDATION.md) · FR-02 and FR-16 have an implementation and isolated fixture coverage. Native platform acceptance remains open.

> Phase 08 implements the core navigation/view/selection requirements with bounded directory paging. Tags/ratings columns currently expose unavailable catalog values; media decoding, full ACL rendering and platform qualification remain outside the verified subset. [Acceptance mapping](PHASE08_VALIDATION.md).

> Phase 05 adds the requested SQLite persistence foundation and multi-level cache support. [Implemented scope and limitations](PHASE05_VALIDATION.md). Feature UIs, indexers, decoders and mutation recovery are not implied by the storage schema.

> Phase 04: [central background jobs and task manager contract](BACKGROUND_JOBS.md) are implemented. See [validation and limits](PHASE04_VALIDATION.md). Jobs are in-memory; no durable job schema or mutation authorization is added.

> Phase 03: the [filesystem engine](FILESYSTEM_ENGINE.md) implements bounded native enumeration and immutable pagination. See [actual performance and validation](PHASE03_VALIDATION.md). No new frontend filesystem IPC is exposed.

> Phase 02 implementation: see [platform interfaces and native behavior](PLATFORM_LAYER.md) and [capability validation and remaining qualification](PHASE02_VALIDATION.md). Native APIs remain behind Rust application ports; no new frontend filesystem IPC is exposed.

> Phase 01 update: the following is the Phase 00 design baseline. See [implemented foundation](FOUNDATION.md), [development workflow](DEVELOPMENT.md) and [current validation evidence](PHASE01_VALIDATION.md) for the executable subset and current status. Historical statements about the absence of code or CI describe Phase 00.

Status: proposed baseline, 2026-12-03. Normative “must” statements specify future implementation. No feature is implemented. See [product evidence](PRODUCT_ANALYSIS.md), [phase gates](ROADMAP.md) and [performance metrics](PERFORMANCE.md).

## Product boundaries

A reliable file manager with integrated search, inspection and storage understanding. Files remain authoritative in their filesystem; the database is not a replacement filesystem. No account is required. MVP excludes cloud APIs, arbitrary plugins, scripting, privileged indexing, synchronization engines, full RAW editing and automatic cleanup. Mounted network shares are supported without implementing a new network protocol client.

“Universal preview” means a consistent preview entry point with an explicit supported-format matrix and safe fallback, not a promise to decode every possible format. “Undo” is best-effort for specifically reversible actions, not transaction rollback across a filesystem.

## Functional requirements and traceability

M = MVP; P = production; F = future, separately authorized. Phases are defined in ROADMAP.md.

| ID    | Requirement and observable acceptance                                                                                                                                                                                  | Scope / phase          |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| FR-01 | Browse selected roots with breadcrumbs, history, favorites, list/grid, sorting, filtering and hidden-file preference. Show partial enumeration and permission errors; never present partial counts as final.           | M / 02                 |
| FR-02 | Create folders, copy, move, rename and Trash/Recycle Bin with destination validation and explicit collision decisions. Preserve source after incomplete cross-volume copy; show per-item outcomes.                     | M / 03                 |
| FR-03 | Queue, cancel and inspect operations. Recovery after restart identifies uncertain work and never silently replays destructive actions. Pause is supported only at documented safe boundaries.                          | M / 03                 |
| FR-04 | Tabs, independent windows, resizable navigation/content/inspector panels, persisted workspace and native light/dark appearance. Each pane maintains focus, selection and scroll position.                              | M / 02                 |
| FR-05 | Native open-with, reveal, clipboard file transfer and drag/drop; app-initiated shell actions require user gestures. Broken/unsupported actions explain recovery.                                                       | M / 03                 |
| FR-06 | Space preview and thumbnails for JPEG, PNG, WebP and bounded text; unsupported files show metadata and Open With. PDF and broader media support use the same entry point in production.                                | M / 04; P / 06         |
| FR-07 | Name/path search and size/type/date filters in selected indexed roots, with freshness and excluded-root indicators; unindexed scan is explicit and cancellable.                                                        | M / 05                 |
| FR-08 | Mounted external/network volume browsing and operations; disconnection produces recoverable state; reconnect verifies volume identity.                                                                                 | M / 02–03              |
| FR-09 | Advanced query grammar, saved searches and opt-in bounded text-content indexing; metadata filters work consistently across OSes.                                                                                       | P / 06                 |
| FR-10 | RAW embedded previews and qualified full-decode formats, EXIF/IPTC/XMP inspection, ratings, tags and collections. Sidecar writes need explicit enablement and conflict handling; cache deletion preserves annotations. | P / 06                 |
| FR-11 | Disk-usage traversal with accessible chart/table, logical versus allocated bytes, hard-link accounting and partial-scan status.                                                                                        | P / 07                 |
| FR-12 | Exact duplicate candidates grouped by size then hash; revalidate and byte-compare before user-selected removal. Hard links are not reclaimable duplicates. Never automatically delete.                                 | P / 07                 |
| FR-13 | Storage recommendations explain assumptions and estimated recoverable space; preview the explicit file selection before delegating to the normal operation engine.                                                     | P / 07                 |
| FR-14 | Optional dual-pane workspace; batch rename dry-run; bounded ZIP listing/extraction with traversal defenses. Unsupported archives remain read-only/unsupported.                                                         | P / 06                 |
| FR-15 | Settings for caches, indexing roots, exclusions, background work, keyboard mappings, accessibility and privacy; changes apply predictably across windows.                                                              | M / 01–05; P expansion |
| FR-16 | Explicit permanent-delete confirmation identifying selected items and irreversibility; unavailable Trash never silently falls back to deletion.                                                                        | M / 03                 |
| FR-17 | Optional native search federation, broader archives, perceptual duplicates, remote connectors, sync and a sandboxed extension SDK. Each needs its own ADR, threat model and acceptance scope.                          | F / 09                 |

## Non-functional requirements

| ID     | Requirement                                                                                                                                                          | Verification / phase                                   |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| NFR-01 | All file operations and browsing run locally without an account; no telemetry/content upload by default.                                                             | Offline and network-denial tests / 01, 08              |
| NFR-02 | UI, async orchestration and blocking work have separate bounded execution paths.                                                                                     | Scheduler load tests and tracing / 01–08               |
| NFR-03 | Permissions, invalid paths, full disks, locks and device loss produce typed actionable errors without data loss.                                                     | Fault injection / 03, 08                               |
| NFR-04 | Raw native names survive round trips; sort/display normalization never modifies path identity.                                                                       | Non-UTF-8 Unix / unpaired UTF-16 Windows fixtures / 02 |
| NFR-05 | Multi-window resource usage is globally bounded; one million catalog entries meet MVP budgets, ten million production entries remain usable on recommended hardware. | Scale suites / 05, 08                                  |
| NFR-06 | Persisted jobs, schema migration and derived-index rebuild have documented recovery; no automatic destructive resume.                                                | Crash tests / 03, 05, 08                               |
| NFR-07 | Structured privacy-safe logs, local diagnostics and opt-in diagnostic export; no raw file content or full paths by default.                                          | Log assertions / 01, 08                                |
| NFR-08 | Domain is independent of GUI, SQL and OS libraries; generated IPC schemas have version and drift checks.                                                             | Dependency graph and contract tests / 01 onward        |
| NFR-09 | Meet all target metrics in PERFORMANCE.md, report misses and measured configurations.                                                                                | Reference-machine reports / 05, 08                     |
| NFR-10 | Release uses signed packages, verified update metadata/artifacts and vulnerability/license inventory.                                                                | Release rehearsal / 08                                 |
| NFR-11 | Maintainable modules, deterministic fixtures, pinned dependency lockfiles, ADRs for substitutions.                                                                   | Review and CI / 01 onward                              |

## Security requirements

SEC-01: Window-scoped IPC authorization and backend revalidation for every operation. SEC-02: No renderer access to generic filesystem, SQL or shell execution. SEC-03: Decode untrusted files with bounded resources and no script execution; high-risk formats require effective OS confinement or remain disabled. SEC-04: Resolve link/reparse-point races at operation time, not only through string canonicalization. SEC-05: Review explicit permanent deletion and overwrite decisions; detect stale plans. SEC-06: Default private local caches; root removal can purge names, thumbnails and extracted content. SEC-07: No administrator privileges in normal browsing or indexing. See [threats and controls](SECURITY.md); all are production blockers when applicable to an enabled MVP feature.

## Accessibility and interaction requirements

A11Y-01: Every action works by keyboard with visible focus, predictable Tab/F6 pane navigation and OS-specific Command/Control conventions. A11Y-02: Virtualized lists expose item position, selection, busy state and total/unknown counts through semantic accessibility APIs; focus survives scrolling and refresh. A11Y-03: VoiceOver and Narrator can navigate, preview, resolve conflicts and cancel work without sighted assistance. A11Y-04: Status is not color-only; progress announcements are throttled, errors are associated with controls. A11Y-05: Respect reduced motion, increased contrast, system text sizing and 200% zoom; no essential action clips at 1024×768 logical pixels. Use WCAG 2.2 AA as the web-content target, supplemented by native assistive-technology tests; do not claim conformance until audited. A11Y-06: Charts have equivalent keyboard-accessible tables. Gates: 02, each relevant feature phase, and 08.

## Platform and hardware requirements

Proposed minimum product baseline: macOS 14 (Sonoma), Apple Silicon arm64 and Intel x86_64; Windows 11 25H2 x86_64. These are product choices, not claimed Tauri minima. Ship only on security-maintained OS revisions at release; raising the baseline requires an ADR. Windows ARM64 is a future qualification target, not guaranteed through emulation. See [platform matrix](PLATFORM_COMPATIBILITY.md).

Minimum target: OS-supported 64-bit processor with 4 logical cores, 8 GiB RAM, integrated GPU with working system webview, 1 GiB application installation allowance plus 2 GiB writable local working space; index/cache space additional and capped by policy. Recommended: 8 logical cores, 16 GiB RAM, SSD and 10 GiB working space. Large ten-million-entry catalogs may require more disk according to measured bytes/entry; the application must estimate before indexing and pause safely at its quota. No dedicated GPU or always-on network is required. Low disk space must disable optional work without preventing browsing.

## Scope and release exit

MVP = phases 01–05, all M requirements, bounded baseline previews and metadata search, safe native file operations and accessible multi-window browsing. It is a usable internal/beta milestone, not production certification.

Production 1.0 = MVP plus phases 06–08, all P requirements, documented format/filesystem matrix, release security review, signed packaging, verified performance and compatibility. No zero-day parity with every proprietary format is promised.

Future = phase 09 proposals only. Synchronization, plugins, remote credentials and privileged volume indexing substantially change trust boundaries and cannot be implied by existing interfaces.

Open product decisions: commercial distribution/license, desired photo format/camera corpus, deployment channel, localization languages beyond English and whether Intel macOS remains justified at release. Defaults are direct signed distribution, English UI with localization-ready strings, and no embedded credentials. These do not prevent Phase 00 completion; they gate the specific later work listed in KNOWN_ISSUES.md.

## Phase 09 — Tabs, windows and workspaces

Each tab retains its navigation, view, sort, filter, selection and scroll state when inactive. Users can reopen closed tabs and transfer them between windows. See [validation and limits](PHASE09_VALIDATION.md).
