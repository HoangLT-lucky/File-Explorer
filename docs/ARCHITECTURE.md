# System architecture

> [Phase 29 · SA-34](PHASE29_VALIDATION.md#sa-34--safety-testing) The application layer passes one monotonic deadline to the native transport. Quit, force quit and restart share a synchronous cancellation and deadline check. A dropped inventory request marks its worker cancelled. The worker retains its slot until it returns.

> [Phase 29 · SA-33](PHASE29_VALIDATION.md#sa-33--functional-testing) The main smoke window loads the walkthrough on demand through the shell controller. It uses the same tabs, renderer controls and native services as the interactive desktop. The test runner owns the temporary profile.

> [Phase 29 · SA-32](PHASE29_VALIDATION.md#sa-32--performance-optimization) ProcessViewport owns virtualization and keyboard movement. ProcessMonitor owns sorting, filters and menus. Overview aggregates only its selected metric. Applications retains its four-metric history.

> [Phase 29 · SA-31](PHASE29_VALIDATION.md#sa-31--empty-loading-and-error-states) Activity views share a compact status component and a fixed set of error messages. Host and process samples fail independently. A failed process refresh drops the old inventory while retaining filter state and command feedback.

> [Phase 29 · SA-30](PHASE29_VALIDATION.md#sa-30--keyboard-shortcuts-and-accessibility) The native View command and renderer shortcut enter the same shell navigation path. Search and refresh use the active tab’s enabled controls. Inspectors restore focus within their own workspace.

> [Phase 29 · SA-29](PHASE29_VALIDATION.md#sa-29--system-activity-settings) The settings panel and monitor share a validated local preference store. The shell derives in-app notices from existing task deltas. The native worker owns history retention and commits the new limit and pruning together.

> [Phase 29 · SA-28](PHASE29_VALIDATION.md#sa-28--history-and-audit-log) The desktop host records outcomes at the task and inventory command boundaries. The bounded storage worker serializes writes and reads. The renderer can request a snapshot, search it and copy a preview. History supplies no control authority.

> [Phase 29 · SA-27](PHASE29_VALIDATION.md#sa-27--rule-based-recommendations) The renderer checks the last three samples of existing host history. The shell records at most three qualifying times per low-space mount from completed inventory refreshes. Only the latest inventory and in-memory evidence are used. No worker or storage table was added.

> [Phase 29 · SA-26](PHASE29_VALIDATION.md#sa-26--diagnostics-center) Diagnostics uses the existing inventory worker and runs validated system and process queries in sequence. The application removes device lists and control keys. The renderer keeps one snapshot in memory, resolves direct process links within it and discards late replies after clearing, hiding or leaving the view.

> [Phase 29 · SA-25](PHASE29_VALIDATION.md#sa-25--startup-and-background-items) Startup inventory uses the existing bounded inventory worker and fixed settings dispatcher. The platform adapter enumerates filenames from three fixed local macOS locations. It does not parse launch instructions. The renderer searches and paginates the bounded response.

> [Phase 29 · SA-24](PHASE29_VALIDATION.md#sa-24--photographer-specific-monitoring) The Mac inventory links a process to its closest discovered application bundle. The application layer maps the bundle label to one of six photo and video profiles for eligible current-user processes. The inspector combines this label with the existing process I/O measurements. Cleanup reuses the same product names as conservative deferral hints.

> [Phase 29 · SA-23](PHASE29_VALIDATION.md#sa-23--shutdown-protection) The desktop host coordinates Quit and last-window closure. It serializes window changes, collects one acknowledgement per window and checks the file worker leases and scheduler again before closing admission. The blocking worker pool joins tasks before the event loop exits. The existing storage worker finalizes recovery data.

> [Phase 29 · SA-22](PHASE29_VALIDATION.md#sa-22--file-operation-integrity) The single file writer records publication intent, compares the stage against the selected source and holds one temporary digest per regular file. [Transfer verification](../crates/application/src/operations/verification.rs) shares the migration checksum reader. The [journal](../crates/infrastructure/src/journal.rs) classifies outcomes on read. Opening it never executes a plan.

> [Phase 29 · SA-21](PHASE29_VALIDATION.md#sa-21--task-lifecycle-and-scheduling) The [scheduler](../crates/application/src/jobs/scheduling.rs) assigns one running step per identified volume across managed folder scans, storage scans and decoders. Workers discover identity using existing native metadata or the authorized snapshot. A contending step yields before opening a stream. The next dispatch reserves its volume, memory and resource classes together.

> [Phase 29 · SA-20](PHASE29_VALIDATION.md#sa-20--task-manager-interface) The [shell controller](../apps/desktop/src/shell/controller.ts) maintains one task feed per window, shared by the status panel and [Task Activity](../apps/desktop/src/shell/TaskManager.tsx). The Rust job manager owns transitions. The renderer applies complete snapshots or contiguous event batches and refreshes after control requests.

> [Phase 29 · SA-19](PHASE29_VALIDATION.md#sa-19--advanced-process-actions) The [restart coordinator](../crates/application/src/process_safety/restart.rs) binds one normal quit and one conditional reopen to a separate review. The [Mac adapter](../crates/platform/src/restart.rs) holds the installation identity across exit. Only a verified replacement can produce a success result.

> [Phase 29 · SA-18](PHASE29_VALIDATION.md#sa-18--protected-system-processes) The [Mac adapter](../crates/platform/src/process_protection.rs) translates kernel and executable evidence into typed signals. The [shared policy](../crates/application/src/process_safety.rs) resolves conflicts before an app can qualify for review. The monitor removes keys inconsistent with the observed restrictions.

> [Phase 29 · SA-17](PHASE29_VALIDATION.md#sa-17--restricted-force-quit) The [force review coordinator](../crates/application/src/process_safety/force.rs) owns a single-use opportunity tied to native activity evidence. The Mac host binds its lookup to the calling window and the original quit key. Normal and force reviews share one worker slot and reuse the same signature, process identity and kernel exit checks.

> [Phase 29 · SA-16](PHASE29_VALIDATION.md#sa-16--graceful-termination) The [graceful quit coordinator](../crates/application/src/process_safety/graceful.rs) uses the SA-06 review and single-use authorization. A [macOS adapter](../crates/platform/src/graceful_quit.rs) validates signed application identity, dispatches one native request and checks a pre-registered kernel observer. Only the native confirmation runs on the UI thread.

> [Phase 29 · SA-15](PHASE29_VALIDATION.md#sa-15--context-menus-and-toolbar) [Process actions](../apps/desktop/src/system/ProcessActions.tsx) uses the shared menu and the monitor’s existing sampler. The row menu tracks its own process instance. The toolbar follows the inspected row. Finder dispatch uses the same native inventory index as application icons.

> [Phase 29 · SA-14](PHASE29_VALIDATION.md#sa-14--process-inspector) The [process inspector](../apps/desktop/src/system/ProcessDetails.tsx) uses the monitor’s existing instance selection and four history series. [File inspection](../crates/platform/src/process_files.rs) uses a separate two-second, single-request permit. The Mac adapter keeps an in-memory mapping from opaque keys to the latest eligible process identities. It releases the map lock before using libproc. The renderer drops results when the selection, eligibility or page changes.

> [Phase 29 · SA-13](PHASE29_VALIDATION.md#sa-13--advanced-process-monitor) Overview and Processes share one [process monitor](../apps/desktop/src/system/ProcessMonitor.tsx). Its [column model](../apps/desktop/src/system/process-columns.ts) filters and sorts the latest bounded sample before TanStack Virtual chooses the rows to mount. The compact application tables keep their existing pagination. The Mac adapter uses the existing task and resource reads for all six new fields.

> [Phase 29 · SA-12](PHASE29_VALIDATION.md#sa-12--applications-monitor) The [Mac sampler](../crates/platform/src/process_inventory.rs) indexes discovered bundles per snapshot and walks executable ancestors from the inside out. The [application model](../apps/desktop/src/system/application-model.ts) groups the returned keys for both Overview and Applications. Expanding a group filters the current snapshot locally. No extra sample or icon request is needed.

> [Phase 29 · SA-11](PHASE29_VALIDATION.md#sa-11--network-gpu-and-energy) The [network sampler](../crates/platform/src/network_monitor.rs) compares active non-loopback interfaces across the existing resource interval on macOS and Windows. It uses checked deltas and reports only the aggregate. The [hardware model](../apps/desktop/src/system/hardware-model.ts) validates each reading before display and history capture.

> [Phase 29 · SA-10](PHASE29_VALIDATION.md#sa-10--disk-activity-monitor) The [disk monitor](../apps/desktop/src/system/DiskMonitor.tsx) consumes the existing host and process samples and the shell’s mounted-volume inventory. The [source model](../apps/desktop/src/system/disk-model.ts) keeps driver IDs separate from mount identities. Neither labels nor capacity values establish a physical mapping.

> [Phase 29 · SA-09](PHASE29_VALIDATION.md#sa-09--memory-monitor) The [native adapter](../crates/platform/src/system_inventory.rs) converts VM page counts to bytes with checked multiplication. macOS uses the existing Mach sample. Windows reads performance information with a physical RAM fallback. The [memory model](../apps/desktop/src/system/memory-model.ts) keeps counters, pressure and swap aligned within the existing 60-sample window.

> [Phase 29 · SA-08](PHASE29_VALIDATION.md#sa-08--cpu-monitor) The [native CPU adapter](../crates/platform/src/cpu_monitor.rs) normalizes host time in the existing resource worker. The [renderer](../apps/desktop/src/system/monitor-model.ts) retains at most 60 sample rows with up to 256 logical CPU values each and materializes only the selected chart. Process rankings retain the logical CPU count from their own sampling cycle. No additional timer, command, cache on disk or privilege is required.

> [Phase 29 · SA-07](PHASE29_VALIDATION.md#sa-07--system-overview) The [Overview model](../apps/desktop/src/system/overview-model.ts) reads the monitor’s bounded CPU history and the existing application grouping model. It runs within the current window and adds no sampling loop, inventory action or persistent state. A hidden window interrupts history and invalidates in-flight responses. A paused window keeps its last observations until sampling resumes.

> [Phase 29 · SA-06](PHASE29_VALIDATION.md#sa-06--central-safety-engine) The [macOS sampler](../crates/platform/src/process_inventory.rs) passes local identity and protection evidence to the [process policy](../crates/application/src/process_safety.rs). Only a read-only reason joins the existing process sample. Reviews and confirmations have no wire representation. Inventory sampling, cleanup deferral and job cancellation remain separate.

> [Phase 29](PHASE29_VALIDATION.md) System Activity uses the existing shell, inventory provider and job manager. Overview and Processes share a mounted monitor. Switching to Applications or Task Activity releases the monitor timer. The host retains its single inventory permit until outstanding native work returns. The macOS adapter retains a bounded key-to-bundle index from the same discovery pass. Optional icon requests have separate admission and reuse the native shell PNG provider. Each window shares one in-memory artwork cache between application rows and inspectors.

> [Phase 29 · SA-05](PHASE29_VALIDATION.md) The [Rust application layer](../crates/application/src/system_inventory/service.rs) owns admission limits, typed monitoring queries and snapshot validation. The [platform adapter](../crates/platform/src/system_inventory.rs) implements separate `MonitorProvider` and `MaintenanceProvider` interfaces. The [desktop boundary](../apps/desktop/src-tauri/src/system_inventory.rs) validates requests, runs admitted work on the blocking pool and maps snapshots to the version-1 response. No platform or Tauri dependencies enter the application crate.

> [Phase 28.22](PHASE28_VALIDATION.md) Disk usage reads batches of 256 entries with up to four readers. The SQLite observer retains completed listings at capacity. The renderer measures visible ranking rows and keeps a small buffer above and below them.

> [Phase 28.21](PHASE28_VALIDATION.md) Native adapters collect a bounded process inventory and two disk readings on a worker. Application policy reduces them to workload flags and an optional reason to defer cleanup. Cleanup and exact duplicate review repeat the checks before Trash. Migration checks before offering and dispatching original removal.

> [Phase 28.20](PHASE28_VALIDATION.md) A shell-level timer checks one local opt-in schedule every minute while the desktop is ready. The renderer serializes admission across windows, refreshes volume identity, checks exclusions and delegates to the existing background disk usage job. Results use Storage History.

> [Phase 28.19](PHASE28_VALIDATION.md) Recovery Planner runs a deep cleanup scan, checks each candidate with the native removal policy and sorts eligible indices once before paging. The renderer displays the ranking and reuses Cleanup Review for preview and confirmation.

> [Phase 28.18](PHASE28_VALIDATION.md) Cloud Optimization uses paged directory snapshots and provider metadata. The filesystem domain separates residency, pinning and sync failures from eligibility for native review. The renderer filters one page at a time. The existing shell boundary rechecks the selected entry before revealing it.

> [Phase 28.17](PHASE28_VALIDATION.md) Storage → Migration uses the existing file-operation writer, Explorer selection and destination snapshot. The application stages one uncompressed copy, verifies the published tree and retains an in-memory verification record. A separate operation can move the reviewed original to Trash.

> [Phase 28.16](PHASE28_VALIDATION.md) Application Advisor reads three saved preferences in the renderer. Search and Photography share their validators with the advisor. Profile selection and parsed Local History values exist only in component state. There is no new native command or storage schema.

> [Phase 28.15](PHASE28_VALIDATION.md) Storage Growth groups saved scans by native path and verifies the folder identity, policy and exclusion count. Rust selects daily observations and forecasts from measured volume space. The renderer groups those observations into weeks or months and compares category totals.

> [Phase 28.14](PHASE28_VALIDATION.md) adds Storage → Maintenance. The system inventory port accepts three maintenance destinations. Native adapters open fixed operating system tools on a bounded worker. The maintenance panel has no connection to the cleanup executor.

> [Phase 28.13](PHASE28_VALIDATION.md) matches Steam shader directory IDs against manifest names from the same authorized library scan. Protected folders share the existing directory review UI. Installer filenames are classified separately as file metadata.

> [Phase 28.12](PHASE28_VALIDATION.md) extends the shared protected folder review with media hints. Rust matches folder names and, for generic caches, checks the parent. The same rules govern root admission and traversal. The renderer groups results by editor.

> [Phase 28.11](PHASE28_VALIDATION.md) adds directory observations to Cleanup Review. The platform walker stops at recognized developer folders. Application rules classify the observed directory and report modification evidence. No build tools or background monitors are started.

> [Phase 28.10](PHASE28_VALIDATION.md) reuses the bounded system inventory and native shell port. Storage owns review state. Only the platform layer resolves a bundle or dispatches the fixed Windows Settings destination.

> [Phase 28.9](PHASE28_VALIDATION.md) applies the shared keeper policy before ranking exact matches. Cleanup Review reserves an independent working copy when available and locks groups without one. Duplicate Files evaluates both sides again after a swap.

> [Phase 28.8](PHASE28_VALIDATION.md) separates private stores and metadata-only observations from cleanup content matching. The host appends protected metadata after duplicate analysis so it cannot become a keeper. Browser cache detection combines index and entry observations within the same scan.

> [Phase 28.7](PHASE28_VALIDATION.md) holds one writer and journal across a reviewed cleanup batch. Every item receives a stable position in the journal. A failure stops further native calls and preserves prior outcomes and verified receipts.

> [Phase 28.6](PHASE28_VALIDATION.md) shares disk capacity selection with Disk Analyzer. Cleanup retains its separate folder snapshot. The host sorts matching indices before returning each page and keeps the original review indices stable.

> [Phase 28.5](PHASE28_VALIDATION.md) keeps Smart Scan on the existing blocking worker. The renderer receives aggregate counts during enumeration. Only a finished analysis can supply review indices. The native host enforces selection limits for Quick and Safe.

> [Phase 28.4](PHASE28_VALIDATION.md) binds a packaged TOML catalog to the application’s approved cleanup classifiers. Infrastructure validates the complete catalog once. The desktop host returns guidance through the existing category response.

> [Phase 28.3](PHASE28_VALIDATION.md) · Storage listing reuse depends on recursive notifications and live directory checks. Windows additionally checks journal continuity when a USN checkpoint is available. The platform adapter supplies Trash capabilities to both the review and execution paths.

> [Phase 28.2](PHASE28_VALIDATION.md) centralizes protected resource classification in the application layer and live checks in the platform adapter. Both cleanup and duplicate comparison pass the same scope and file snapshot to the journaled Trash executor.

> [Phase 28.1](PHASE28_VALIDATION.md) lets Cleanup Review reuse short-lived directory listings from Disk Analyzer. The disk job feeds bounded batches directly to a private SQLite generation. Native events invalidate affected directories. The cleanup worker checks live permissions, scope and metadata before reading any candidate. The renderer receives no database access or new commands.

> [Phase 24](PHASE24_VALIDATION.md) · The desktop requests a sorted snapshot without provisional rows. Streaming consumers keep the two-batch queue. The shell consumes job deltas with a resync snapshot on cursor gaps. Filename search verifies indexed candidates against stored basenames.

> [Phase 23](PHASE23_VALIDATION.md) · The storage worker owns the profile lock, startup checks and backup. A returning Tauri event loop drains background work before the final storage checkpoint. See [ADR 0025](adr/0025-profile-recovery.md).

> [Phase 22](PHASE22_VALIDATION.md) connects window-owned browse entries to native shell actions. The platform crate isolates Quick Look, preview registration lookup, indexed search and volume callbacks. See [ADR 0024](adr/0024-native-desktop.md).

> [Phase 21](PHASE21_VALIDATION.md) extends the filesystem provider with location capabilities, managed roots and single-file download. See [ADR 0023](adr/0023-mounted-storage.md).

> [Phase 20](PHASE20_VALIDATION.md) uses an application-owned read-only tree with implicit directories. Native streaming adapters and exclusive publication are described in [ADR 0022](adr/0022-archive-management.md).

> [Phase 19](PHASE19_VALIDATION.md) combines disk summaries and cleanup review. A blocking folder scan shares admission with duplicate comparison. Rust owns classification, keeper and plan rules. [ADR 0021](adr/0021-storage-cleanup.md) explains the write boundary.

> [Phase 18](PHASE18_VALIDATION.md) combines a Rust stream comparison engine, a native folder adapter, isolated image rendering and a single active desktop scan. See [ADR 0020](adr/0020-duplicate-detection.md).

> The Search workspace has direct, native and Tantivy adapters. The disposable SQLite stamp catalog uses paired commit checkpoints and authorized rebuilds. [ADR 0019](adr/0019-scoped-search.md) supersedes the initial outbox proposal for these observations.

> [Phase 16](PHASE16_VALIDATION.md) · A background job merges four bounded directory readers into a Rust tree and a largest-file heap. Stable IDs support paged drill-down. See [ADR 0018](adr/0018-disk-usage.md).

> [Phase 15](PHASE15_VALIDATION.md) shares the snapshot broker with the contact sheet and adds a local catalog and explicit sensor rendering. See [ADR 0017](adr/0017-photography.md).

> [Phase 14](PHASE14_VALIDATION.md) shares preview authorization and cancellation across image overviews and visible tiles. See [ADR 0016](adr/0016-image-viewer.md).

> The application preview port connects a platform provider registry to the desktop preview broker and shared job manager. See [ADR 0015](adr/0015-universal-preview.md).

> [Phase 12](PHASE12_VALIDATION.md) connects the virtualized renderer to the shared job manager and the storage worker. The broker verifies snapshot and file identity, dispatches an OS decoder with a read handle, and issues a window-scoped local URL for the generated PNG.

> [Phase 11](PHASE11_VALIDATION.md) · The platform adapter reconciles native hints. Desktop snapshot leases share bounded watches and refresh through existing directory jobs.

> [Phase 10](PHASE10_VALIDATION.md) · The application owns planning, revalidation, transfer and control. Platform adapters implement native filesystem primitives. Infrastructure implements the journal port. The desktop coordinates a serialized blocking writer independently of the read-job pool.

> Phase 08 connects `NativeDirectory`, `useDirectoryPages` and the bounded `PageCache` to Rust snapshots. Native cancellation and release commands own read lifetimes; grouping/sorting/filtering remain in the application engine. [Scope and limits](PHASE08_VALIDATION.md).

> Phase 07.3 adds `browse_directory` and `storage_usage` adapters, application-layer `disk_usage::UsageScan`, and the native six-workspace shell. The existing filesystem engine, scheduler and platform ports remain authoritative. See [scope and limits](PHASE073_VALIDATION.md).

Phase 06 adds a presentation controller and registries, thin typed Tauri adapters, and a fixed-key workspace persistence API on the existing storage worker. See [desktop shell ownership](DESKTOP_SHELL.md).

> Phase 05: [ADR 0012](adr/0012-local-persistence-and-cache.md) introduces a domain RecordStore port, a rusqlite infrastructure adapter and a bounded desktop storage worker. [Schema, caches and lifecycle](DATABASE_SCHEMA.md) supersede the storage proposal below.

> Phase 04: [central background jobs and task manager contract](BACKGROUND_JOBS.md) are implemented. See [validation and limits](PHASE04_VALIDATION.md). Jobs are in-memory; no durable job schema or mutation authorization is added.

> Phase 03: the [filesystem engine](FILESYSTEM_ENGINE.md) implements bounded native enumeration and immutable pagination. See [actual performance and validation](PHASE03_VALIDATION.md). No new frontend filesystem IPC is exposed.

> Phase 02 implementation: see [platform interfaces and native behavior](PLATFORM_LAYER.md) and [capability validation and remaining qualification](PHASE02_VALIDATION.md). Native APIs remain behind Rust application ports; no new frontend filesystem IPC is exposed.

> Phase 01 update: the following is the Phase 00 design baseline. See [implemented foundation](FOUNDATION.md), [development workflow](DEVELOPMENT.md) and [current validation evidence](PHASE01_VALIDATION.md) for the executable subset and current status. Historical statements about the absence of code or CI describe Phase 00.

Phase 00 proposal, 2026-12-03. Governing rules: [AGENTS.md](../AGENTS.md). Decisions: [ADRs](adr/README.md). No crates or application features have been created.

## Architectural decision

Use a local modular monolith: a Tauri 2 composition root hosts Rust application services, with a React/TypeScript renderer. A restricted decoder helper is an isolation mechanism inside the desktop deployment, not a microservice. Native adapters implement inner-layer interfaces. SQLite stores application state and catalog metadata; Tantivy is a disposable search projection. Filesystem content remains authoritative.

## Dependency graph

Arrows below mean compile-time dependency, not event direction. Presentation invokes an application-facing contract through the shell. Infrastructure and platform crates depend inward; application and domain never import them.

```mermaid
flowchart TD
  UI[React presentation] --> DTO[Generated IPC types]
  UI --> Shell[Tauri command adapter and composition root]
  Shell --> App[Application services and ports]
  Shell --> Infra[Infrastructure adapters]
  Shell --> Platform[Platform adapters]
  Shell --> Contracts[Wire contracts]
  App --> Domain[Domain models and policies]
  Infra --> App
  Infra --> Domain
  Platform --> App
  Platform --> Domain
  Infra --> SQLite[(SQLite)]
  Infra --> Tantivy[(Tantivy)]
  Platform --> OS[macOS and Windows APIs]
  Helper[Decoder helper] --> Contracts
```

Contracts are transport-only DTOs. The shell maps wire types to application inputs; domain types are not serialized wholesale. UI features depend on a typed gateway, never a raw invoke string scattered across components. Rust application traits define ports; their implementations are wired once by the shell.

## Proposed workspace

```text
Cargo.toml                         workspace, shared lint/profile policy
apps/desktop/src/                   React features, design system, typed gateway
apps/desktop/src-tauri/             bootstrap, command mapping, capabilities
crates/domain/src/                  identity, operations, catalog, media, storage
crates/application/src/             use cases, ports, scheduler policies
crates/infrastructure/src/          SQLite, Tantivy, cache, traversal adapters
crates/platform/src/               cfg-selected macOS / Windows modules
crates/contracts/src/               wire schemas and versioned DTOs
crates/preview-worker/src/          restricted helper executable, phase 04
fixtures/                          generated manifests and permitted test samples
```

These crates have dependency or isolation reasons. Keep filesystem, search, media and storage as modules within them initially. Extract another crate only when an independently testable contract, dependency constraint or compile-time benefit is demonstrated. No per-entity crates. The platform crate compiles only the relevant OS APIs using windows-rs or objc2. No GUI or OS type crosses an inner-layer port.

## Domain boundaries and application services

| Boundary / owner   | Domain concepts and invariants                                                 | Application services                                                | Ports defined by application                                          |
| ------------------ | ------------------------------------------------------------------------------ | ------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Navigation/catalog | EntryId, VolumeId, native PathKey, enumeration generation, identity confidence | BrowseDirectory, ResolveEntry, ObserveRoot, RefreshSnapshot         | FileCatalog, DirectoryEnumerator, WatchSource, VolumeProvider         |
| File operations    | OperationPlan, conflict policy, per-item outcome, reversible action receipt    | PlanOperation, ConfirmOperation, ExecuteOperation, RecoverOperation | FileOperator, TrashProvider, OperationJournal, AuthorizationPolicy    |
| Search             | RootScope, query AST, freshness, index generation                              | SearchFiles, IndexRoot, ReconcileRoot                               | CatalogRepository, SearchIndex, ContentExtractor                      |
| Media              | PreviewRequest, render policy, format capability, annotation                   | GetPreview, GetThumbnail, UpdateAnnotation                          | DecoderBroker, NativePreview, CacheStore, AnnotationRepository        |
| Storage analysis   | ScanSnapshot, logical/allocated totals, duplicate candidate                    | ScanUsage, FindDuplicates, ExplainRecommendation                    | TraversalSource, ContentReader, HashProvider                          |
| Workspace/jobs     | Workspace, JobId, priority, progress, cancellation                             | RestoreWorkspace, ScheduleJob, CancelJob                            | WorkspaceRepository, JobRepository, Clock, ResourceMonitor, EventSink |

Ports have narrow request/result types and explicit cancellation/deadline context. Domain owns invariant validation; application owns sequencing and authorization policy. Adapters translate OS errors but cannot silently weaken operation policy. Cross-boundary collaboration occurs through use cases or persisted events, never shared mutable global maps.

## Runtime and event architecture

```mermaid
flowchart LR
  Web[Webview] -->|validated command| Gate[Command gateway]
  Gate --> Services[Application services]
  Services --> Scheduler[Bounded scheduler]
  Scheduler --> IO[Blocking I/O workers]
  Scheduler --> CPU[CPU pool]
  Scheduler --> Broker[Decoder broker]
  Broker --> Worker[Confined decoder process]
  Services --> Writer[Serialized DB writer]
  Writer --> DB[(SQLite + outbox)]
  DB --> Projector[Search projector]
  Projector --> Index[(Tantivy generations)]
  Services --> Events[Coalesced event channel]
  Events --> Web
```

Use one process-wide scheduler across windows. Tokio handles timers, IPC and async coordination; blocking filesystem calls run behind explicit admission gates on bounded workers. CPU work uses a separately limited Rayon pool. Native apartment/thread-affine APIs have dedicated threads and explicit marshaling. Do not assume an async function makes a filesystem syscall nonblocking.

Initial scheduling policy: foreground interaction > visible preview > user operation > user scan > maintenance. Age waiting tasks to avoid starvation; reserve at least one I/O admission slot for foreground work and one progress opportunity per second for ready background tasks. Serialize mutations that overlap source/destination trees; acquire multiple locks in stable VolumeId/EntryId order. Limit simultaneous transfer per physical device initially to one, with a separate metadata slot. Per-volume fairness prevents a disconnected share from consuming all local workers.

Jobs move through queued → running → waiting-for-user / paused / cancelling → succeeded / partial / failed / cancelled. Pause/cancel is cooperative between safe chunks; an already blocked OS call cannot be assumed interruptible. Track requested versus acknowledged cancellation. After an adapter deadline, mark the resource unavailable, stop issuing work there and report any outstanding syscall; a helper process may be terminated, but a native thread is not forcibly killed. Never claim a timed-out write was rolled back.

Transient progress is coalesced at most 10 times/sec/job. Durable state transitions go to SQLite before publishing. Events carry subscription, sequence and resource generation. Delivery can be lost or duplicated; consumers detect sequence gaps and request a fresh snapshot. Use bounded subscriptions (256 envelopes or 2 MiB each, whichever first); drop superseded progress, never silently discard a terminal outcome—terminal state is always retrievable by job ID. Watcher overflow marks the root dirty and schedules reconciliation; watchers are hints, not truth.

## Browse and selection architecture

Enumeration returns bounded batches into a disk-backed snapshot. Initial unsorted preview may appear before full enumeration; indicate “sorting” until a complete stable order exists. For huge folders, use indexed temporary tables/external sorting instead of retaining all entries in RAM. The cursor binds snapshot ID, sort, filter and generation; changed settings invalidate it. Keyset pagination avoids growing OFFSET costs. Frontend retains at most 2,000 records per pane and 200 mounted file rows/tiles; counts and select-all use backend selection tokens with exclusions, not millions of IDs in JavaScript. Enforce a global window/page memory cap too.

Rename/delete/move revalidate every selected entry against current volume and identity. A snapshot is useful for viewing but cannot grant authority to mutate stale paths. Network and provider paths with weak identity are re-opened and conservatively rejected if change cannot be ruled out.

## Filesystem identity and operations

Keep native paths as Unix byte sequences or Windows UTF-16 code units, tagged by platform; use lossless binary persistence. Display paths are separately escaped strings. Stable IDs include volume identity plus filesystem file ID when available, but IDs may be reused; use version evidence and revalidation. Case-folding and normalization apply only to search/display keys. Collision rules depend on actual destination volume capabilities, not the host OS alone.

A mutation first creates a plan (sources, intended destination, version evidence, conflict choices, metadata policy), then presents material conflicts, then receives a short-lived confirmation bound to the plan revision. Execution checks authorization, destination and identity again. No overwrite defaults; options are skip, keep both or explicitly replace. Replacement needs recoverability assessment before execution.

For same-volume moves prefer native rename semantics with no-replace primitives; case-only rename may need a journaled intermediate name. For cross-volume moves: copy to a unique temporary destination in the target directory; flush according to durability policy; verify length and content digest; preserve required metadata or report an explicit loss decision; publish without unintended replacement; only then remove the source after rechecking identity. A directory operation is a set of journaled items, not one atomic transaction. For copies, verification policy can be configured; moves always require verification before source removal.

Preserve timestamps, permissions, extended attributes and alternate streams where supported. Incompatible metadata yields an explicit choice or failure before a move removes the source. Links are copied as links by default; following a link is opt-in, cycle-detected and root-scoped. Reparse points and junctions are handled by platform adapters. Trash uses native mechanisms; no permanent-delete fallback. Undo is offered only when a validated receipt describes a still-reversible operation.

Crash recovery reconciles journal intent with actual source/temp/destination state. Never blindly rerun a committed or uncertain mutation. Display partial results and propose cleanup of known app-created temporary artifacts; never delete unidentified files. True crash durability depends on filesystem and hardware behavior and must be qualified per platform.

## Cache and resource architecture

Separate durable user annotations/workspace from disposable thumbnails, preview output, directory snapshots and search projections. Cache keys include file identity/version evidence, size/mtime, decoder version, preview policy, target dimensions, orientation and color profile. Weak remote timestamps require short TTL plus revalidation; never use a cached hash as proof for deletion.

Byte-accounted LRU caches use single-flight request deduplication, negative-cache TTLs, atomic file replacement and orphan cleanup. Default total preview/thumbnail disk quota 2 GiB; in-memory decoded media 128 MiB; metadata/snapshot buffers 64 MiB. Catalog/index has a separate 4 GiB initial quota, with estimation and explicit user expansion for large collections. Keep a low-disk reserve of max(1 GiB, 5% of volume capacity); suspend optional writes if below it. Admission includes in-flight decoded bytes, not just cached output. Memory pressure evicts previews and pauses background jobs first. See PERFORMANCE.md for process budgets.

## Database and search architecture

One application owner holds the local per-user state database lock; multiple windows share it. Use SQLx with SQLite, WAL on local storage, short transactions, one serialized writer queue and initially at most four reader connections. Do not put the database or WAL on a network share. Journal durability must precede an external mutation; SQLITE synchronous policy is FULL for durable state, subject to platform power-loss tests. A separate disposable catalog database can later relax durability only through an ADR.

Persist catalog changes and an outbox row in one transaction. A single projector applies ordered updates to Tantivy, commits, then advances its persisted checkpoint. Replay after a crash is idempotent using document identity/version; there is no distributed transaction between SQLite and Tantivy. Index generations support rebuild into a temporary directory and atomic pointer switching with readers pinned to a generation. Bound disk headroom before rebuild and pause safely when unavailable.

MVP indexes names, path search keys, type, size, times and root IDs. Search parses a bounded AST, applies scope and permission filtering, and returns stable paginated results with indexed-at and root freshness status. Production adds opt-in content extraction through the preview worker with byte/time limits. Excluded/private roots are not indexed. Native Spotlight/Windows Search can be optional providers later, with explicit provenance; they never silently replace application scope or query semantics. Index results must be revalidated for preview and mutation.

## Preview and thumbnail architecture

Dispatch by verified format signature plus extension hint. A capability registry reports provider, supported operation, limits and fallback. Start with bounded text and common raster formats; use embedded RAW JPEGs before full decoding. Extract EXIF orientation and ICC metadata, constrain dimensions before allocation, render to bounded pixel buffers, then cache encoded output. Color management must be verified against fixtures; do not claim photographic accuracy from decoder support alone.

The broker gives a worker only an authorized read handle or restricted temporary input, never arbitrary path traversal or a user-home handle. Use a private authenticated channel, framed messages, request IDs and output length limits. Enforce OS resource/confinement controls; watchdog termination protects availability. Workers have no filesystem writes except a designated output area and no network. A process split without verified restrictions is crash containment only. Unsupported confinement disables high-risk decoding. Native Quick Look/system preview is a capability-tested optional adapter, not a universal safe fallback. Never load third-party shell preview handlers into the trusted core by default.

Serve rendered bytes through a scoped custom protocol or bounded streaming endpoint using opaque expiring tokens tied to window/session/entry version. Never encode large buffers in JSON or expose unrestricted file URLs. PDF, HTML, SVG, archives and full RAW are treated as high-risk inputs; HTML/SVG are rasterized or escaped without script execution. Native audio/video codecs may be used after platform qualification; optional bundled codecs require licensing and security review.

## Error and observability architecture

ApplicationError has code, operation ID, safe message, retry classification, optional per-item summary and local diagnostic correlation ID. Codes include PermissionDenied, NotFound, Conflict, StaleIdentity, DeviceUnavailable, Unsupported, QuotaExceeded, Cancelled, PartialFailure, CorruptState and Internal. Preserve OS error causes in restricted local diagnostics without exposing arbitrary internal strings through IPC. Retry only bounded, known-idempotent operations with backoff; write uncertainty requires reconciliation, not retry.

Tracing spans join command → job → adapter operations using random IDs. Record durations, queue depth, bytes and cancellation delay; avoid names, full paths and content. Panic in a worker becomes a failed job; core invariant failure closes unsafe mutation admission and preserves recovery information. UI states explicitly distinguish empty, loading, partial, offline, denied, cancelled and failed.

## Product interaction design

Default window: native titlebar and tabs; compact toolbar with back/forward, breadcrumb/address, search and view control; resizable location tree; virtualized file content; optional inspector; status and jobs affordance. Optional dual-pane layout shares the job queue but maintains independent navigation. Search clearly states current folder versus chosen roots. Conflicts show source/destination details and preview where safe; destructive decisions require explicit selection, never color alone. Persist layout after debounce and restore within current display bounds. A failed preview must not disable navigation. Accessible chart/table parity and keyboard focus are acceptance requirements, not later polish.

Security boundaries and unresolved risks are detailed in [SECURITY.md](SECURITY.md) and [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

## Phase 07 presentation boundary

`@explorer/ui` owns semantic tokens and reusable desktop interaction primitives. The shell imports shared menu, resize, search and notification components; command execution and workspace persistence stay in the shell controller. Appearance settings are local renderer preferences. See [design system](DESIGN_SYSTEM.md) and [ADR 0013](adr/0013-desktop-ui-primitives.md).

## Phase 09 — Tabs, windows and workspaces

Stable tab IDs own two pane snapshots. Only visible directories mount and own directory jobs. A worker serializes automatic checkpoints. Same-origin windows acknowledge transfers after destination persistence. See [validation and limits](PHASE09_VALIDATION.md).
