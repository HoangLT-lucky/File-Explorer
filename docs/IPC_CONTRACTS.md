# Typed IPC contracts

> [Phase 29 · SA-34](PHASE29_VALIDATION.md#sa-34--safety-testing) Process review accepts one quit key for normal quit or restart. Force review also requires one force key. Tests cover every combination of the five optional lookup and retention fields and reject bulk requests. The wire format is unchanged.

> [Phase 29 · SA-33](PHASE29_VALIDATION.md#sa-33--functional-testing) The existing `frontend_ready` smoke callback accepts eight additional stage names, from `ActivityOverview` to `ActivityComplete`. Only the main smoke window can report stages. A separate ready call ends the walkthrough. Inventory requests and persisted data are unchanged.

> [Phase 29 · SA-32](PHASE29_VALIDATION.md#sa-32--performance-optimization) The disposable macOS performance runner selects the perf-activity profile through the existing smoke path. It uses regular inventory calls and the existing readiness event. No new IPC method or payload field is needed.

> [Phase 29 · SA-31](PHASE29_VALIDATION.md#sa-31--empty-loading-and-error-states) Existing ApiError codes and the supported, complete and unavailable fields drive the activity states. Only an explicit denial is treated as denied access. Process file checks retain the native denied result. No new request or schema is required.

> [Phase 29 · SA-30](PHASE29_VALIDATION.md#sa-30--keyboard-shortcuts-and-accessibility) The existing shell-command event carries the fixed system-activity menu ID to the focused window. Navigation and focus changes stay in the renderer. Search and refresh reuse existing controls and request types.

> [Phase 29 · SA-29](PHASE29_VALIDATION.md#sa-29--system-activity-settings) The existing `system_inventory` boundary adds `activityRetention` for reads and `setActivityRetention` for changes. Only the latter accepts `retention` with numeric `expected` and `limit`, each 100, 250 or 500. Neither accepts a target. History replies include `limit` and the renderer rejects excess events.

> [Phase 29 · SA-28](PHASE29_VALIDATION.md#sa-28--history-and-audit-log) The targetless `activityHistory` action on `system_inventory` returns up to 500 typed events and a session-level `missedWrites` flag. Each event carries a UTC timestamp in milliseconds, a target category, optional numeric reference, action, policy, confirmation, result, elapsed milliseconds and optional error category. Clients cannot submit events.

> [Phase 29 · SA-27](PHASE29_VALIDATION.md#sa-27--rule-based-recommendations) Recommendations consume existing resource and volume replies. Review links change focus or the selected disk in Overview. No new action, command or capability is required.

> [Phase 29 · SA-26](PHASE29_VALIDATION.md#sa-26--diagnostics-center) The version-1 `system_inventory` action `diagnostics` takes no target or path. The reply pairs `host` and `inventory`. Core and disk arrays, application keys and quit keys are omitted or null. Eligible file keys work only through the existing `processFiles` action. No capability was added.

> [Phase 29 · SA-25](PHASE29_VALIDATION.md#sa-25--startup-and-background-items) The version-1 inventory actions add `startup` and `openStartupSettings`, both without target parameters. Startup returns `supported`, `complete` and entries containing `name` and `scope`. Completeness describes the inspected directories only. The settings response reports whether native dispatch succeeded.

> [Phase 29 · SA-24](PHASE29_VALIDATION.md#sa-24--photographer-specific-monitoring) A process sample may include the output-only field `creativeProfile` with one of `lightroom`, `photoshop`, `luminar`, `captureOne`, `premiere` or `resolve`. Absence means no profile was assigned. The existing read and write rates remain nullable decimal strings. Requests cannot supply a profile or write evidence. No new command or permission was added.

> [Phase 29 · SA-23](PHASE29_VALIDATION.md#sa-23--shutdown-protection) The existing commands keep the version-1 foundation request. A normal `shell_quit` or last `shell_close_window` returns `{kind:"review",token}` or `{kind:"checkpoint",attempt}`. A secondary close returns `windowBusy` or `closing` as its kind. Optional top-level `shell_quit` arguments are `checkOnly: true` for busy or idle, `dismissToken` to release a review and `cancelToken` to request cancellation after saving. The host broadcasts `checkpoint-quit:<attempt>` and, on failure, `quit-aborted:<attempt>`. Each `shell_quit_ready` includes the decimal string `attempt` and boolean `saved` alongside the request.

> [Phase 29 · SA-22](PHASE29_VALIDATION.md#sa-22--file-operation-integrity) The existing file operation history response keeps its string list and interrupted count. The count includes uncertain handoffs and stopped operations that reached a mutation boundary. Both startup and history use the same classification. The UI never sends journal paths back for execution.

> [Phase 29 · SA-21](PHASE29_VALIDATION.md#sa-21--task-lifecycle-and-scheduling) The version-1 task feed reuses removal events when an eligible terminal record leaves a full history. A removal precedes the incoming job. The scheduler keeps volume identities and retention policy on the host. Repeating a pending cancellation, pause or resume leaves the event cursor unchanged unless another transition occurs.

> [Phase 29 · SA-20](PHASE29_VALIDATION.md#sa-20--task-manager-interface) Version-1 `JobView` adds optional `sourceName` and `destinationName` display labels. The renderer checks event order, decimal counters and page limits before replacing rows. Control requests still accept a decimal job ID and an action with the standard envelope. The debug and smoke simulation returns its own decimal job ID.

> [Phase 29 · SA-19](PHASE29_VALIDATION.md#sa-19--advanced-process-actions) The version-1 `requestRestart` action accepts only the existing `quitKey` with the request envelope. The host rejects launch parameters, approval fields and mixed lookups. The [result enum](../crates/contracts/src/system_inventory.rs) distinguishes outcomes before quit, after exit and after the single reopen request. Restart never returns a force review key.

> [Phase 29 · SA-18](PHASE29_VALIDATION.md#sa-18--protected-system-processes) Process snapshots keep the existing reason enum. The host suppresses conflicting file and quit keys before serialization. The grouped safety filter stays local. No signature record, entitlement, kernel flags or new authorization fields cross IPC.

> [Phase 29 · SA-17](PHASE29_VALIDATION.md#sa-17--restricted-force-quit) The version-1 `requestGracefulQuit` response can also carry `{reviewAvailable: {forceKey}}`. The separate `reviewForceQuit` action requires both the original 48-hex-character `quitKey` and the new 64-hex-character `forceKey`. Only the originating window can use the lookup. The host consumes it before native confirmation. Outcomes include blocked, expired, changed, activity, cancelled, refused, unverified, still running, exited and unsupported.

> [Phase 29 · SA-16](PHASE29_VALIDATION.md#sa-16--graceful-termination) A process sample may include a 48-hex-character `quitKey`. The version-1 `system_inventory` action `requestGracefulQuit` accepts that key alone, with the usual request metadata. It asks the host to review a single application. The result is one of `blocked`, `changed`, `expired`, `cancelled`, `refused`, `exited`, `stillRunning`, `unverified` or `unsupported`. A transport failure leaves the final state unknown.

> [Phase 29 · SA-15](PHASE29_VALIDATION.md#sa-15--context-menus-and-toolbar) The version-1 `system_inventory` action `revealApplication` takes one `appKey` and returns a boolean dispatch acknowledgment. The host rejects a missing or stale key, a `fileKey` or any extra field. Copy PID uses the web clipboard. Sample now reuses the resources and processes requests.

> [Phase 29 · SA-14](PHASE29_VALIDATION.md#sa-14--process-inspector) The version-1 `system_inventory` response for `processes` adds an optional `fileKey`. The new `processFiles` action requires that 32-character hexadecimal key and rejects an app key, PID, path or descriptor. Other actions reject a non-null file key. A `ready` result contains `complete` and up to 64 entries with `descriptor`, base `name` and nullable decimal `logicalBytes`. The remaining result states are `denied`, `stale`, `unavailable` and `unsupported`. No new Tauri command or capability was introduced.

> [Phase 29 · SA-13](PHASE29_VALIDATION.md#sa-13--advanced-process-monitor) Each `processes` row may include nullable `status` (starting, runnable, sleeping, stopped or zombie), `owner` (currentUser, otherUser or privileged), `parentPid` and `threadCount` (unsigned integers), `cpuTimeMs` (cumulative user and system CPU milliseconds) and `startedUnixMs` (milliseconds since the Unix epoch). Both millisecond values use decimal strings. The existing opaque `instanceId` remains separate. No new request action or capability was added.

> [Phase 29 · SA-12](PHASE29_VALIDATION.md#sa-12--applications-monitor) Applications and Overview share the existing `processes` response. The optional `appKey` links one process to at most one discovered bundle. An absent key excludes that process from application totals. Coverage counts are computed locally for each field. No version or permission changed.

> [Phase 29 · SA-11](PHASE29_VALIDATION.md#sa-11--network-gpu-and-energy) Resources adds optional `gpuIssue` with `unsupported`, `noAccelerator`, `multipleAccelerators` or `counterUnavailable`, plus optional booleans `powerSaver` and `thermalSupported`. An issue suppresses GPU percentage. An explicitly unsupported thermal sensor suppresses thermal state. Zero interfaces is an empty snapshot. A positive count with no rates means the sampler lacks a comparable pair. Rates remain decimal bytes per second.

> [Phase 29 · SA-10](PHASE29_VALIDATION.md#sa-10--disk-activity-monitor) Each disk observation can include `capacityBytes` as an optional unsigned decimal byte count and `aggregate` as a boolean defaulting to false. The host suppresses aggregate capacity, zero capacity and entire groups with invalid or duplicate device IDs. A zero read or write rate is valid. Logical volumes use the existing `ShellVolumes` response. No new request or permission was added.

> [Phase 29 · SA-09](PHASE29_VALIDATION.md#sa-09--memory-monitor) The read-only resource response adds optional decimal byte strings `memoryFileBacked`, `memoryPurgeable` and `memorySystemCache`. Zero is a reading. Missing means unavailable. Each counter must fit within known physical memory. Overlap is allowed, so there is no sum check. The request and permissions are unchanged.

> [Phase 29 · SA-08](PHASE29_VALIDATION.md#sa-08--cpu-monitor) The resource response can also include `cpuUserPercent` and `cpuSystemPercent`. Both use the host time base of `cpuPercent`, which represents the busy share. The service drops both parts if either is absent, out of range or their sum differs from the total by at least 0.000001 percentage points. A valid total remains usable. The `corePercent` array has 1–256 logical positions when present. Null elements preserve missing positions. Raw per-process percentages retain the one-core unit.

> [Phase 29 · SA-07](PHASE29_VALIDATION.md#sa-07--system-overview) Overview uses the existing resource and process responses. The host omits physical counters above a known capacity, zero physical capacity and swap usage above the reported swap capacity. Individual memory counters may overlap. Battery charge and charging status require confirmed battery presence. AC power remains independent.

> [Phase 29 · SA-06](PHASE29_VALIDATION.md#sa-06--central-safety-engine) Each process row now requires a `monitorOnlyReason` enum. The host and renderer ship together. Older process rows without a reason fail validation. The version-1 request remains unchanged and rejects additional fields including PID lists, policy claims and authorization. The host keeps numeric owner IDs and executable UUIDs private. The reason only explains the observed sample.

> [Phase 29 · SA-05](PHASE29_VALIDATION.md) A system inventory request takes the single shared inventory slot or returns `Busy` immediately. Icon reads have two separate slots. An eight-second inventory timeout or three-second icon timeout ends the caller’s wait. A native call in progress keeps its slot until it returns. Truncated lists have `complete: false`. Unsupported inventories contain no rows. Host percentages outside 0–100 become unavailable, while per-process CPU may exceed 100%.

> [Phase 29 · SA-04](PHASE29_VALIDATION.md) `application_icon` takes a version-1 `request` with `requestId` and `appKey` only. The app key must have an even length of 66–8192 hexadecimal characters and match the host inventory. The binary response is a PNG up to 512 KiB. The host admits two icon workers across local windows with a three-second response deadline. Busy, invalid, unavailable and expired requests leave the fallback glyph in place. Windows currently has no inventory-backed target.

> [Phase 28.22](PHASE28_VALIDATION.md) The usage file response keeps the existing total and page shape. Native ranking selects the requested range with catalog order breaking equal-size ties.

> [Phase 28.21](PHASE28_VALIDATION.md) CleanupPage.activity on scan and list responses includes an optional process count, optional diskBytesPerSecond decimal string, build, render and editor flags, and an optional deferred message. No activity input or override is accepted from the renderer. Lists recheck activity using the same snapshot. During isolated smoke tests the main window may submit a fixed smokeStage enum to frontend_ready for diagnostics. Recording a stage does not mark the renderer ready.

> [Phase 28.20](PHASE28_VALIDATION.md) Scheduled Maintenance uses shell_volumes and storage_usage with conservative mode, current exclusions and expectedRootIdentity. No new IPC or scheduling service is required.

> [Phase 28.19](PHASE28_VALIDATION.md) The storage_cleanup scan mode `recovery` returns ranked rows with optional `recovery` factors. These include rebuild guidance, modification age and decimal-string `verificationBytes`. Paging and selection retain the original scan indices. The renderer cannot submit a score or override eligibility.

> [Phase 28.18](PHASE28_VALIDATION.md) BrowseEntry availability adds `Pinned` and `SyncError`. Optional `cloudReview` identifies Finder or Explorer for an eligible local file. The `native_item` action `reviewCloud` accepts only the existing window snapshot, index and entry ID. A successful response acknowledges file manager dispatch. It makes no claim about space released.

> [Phase 28.17](PHASE28_VALIDATION.md) The existing `file_operation` action `migration` takes a destination snapshot. The host resolves one Copy selection, returns a Copy plan and adds decimal `available` bytes. Successful `execute` returns `verifiedFiles` and nullable `removal`. Pass that token as `plan` to `migrationKeep` to discard it or `migrationTrash` with `confirmation` set to `TRASH` for separate native approval. The ten-minute removal token is window-bound and consumed before dispatch.

> [Phase 28.15](PHASE28_VALIDATION.md) The existing `storage_history` response can include `growth` with ordered `dailyIds` and an optional `forecast` containing days from the last reading, bytes per day and sample count. Volume byte counts use decimal strings. Missing measurements remain unknown.

> [Phase 28.14](PHASE28_VALIDATION.md) extends `system_inventory` with `openStorageSettings`, `openSnapshotTools` and `openBackupSettings`. All require an absent or null `appKey`. The response kind must match the request. A true boolean acknowledges dispatch only. No operation is queued or journaled.

> [Phase 28.13](PHASE28_VALIDATION.md) uses the existing protected cleanup category and item fields. Installer file sizes remain visible. Steam shader caches, meeting folders and messaging thumbnails have unknown folder sizes. All four categories disallow selection.

> [Phase 28.12](PHASE28_VALIDATION.md) uses the existing cleanup category and item schema. Protected media folder rows carry a zero placeholder for bytes and unknown allocation. The renderer displays Unmeasured and offers inspection without a content preview.

> [Phase 28.11](PHASE28_VALIDATION.md) reuses the cleanup page schema. Developer category rows represent protected directories. The zero byte placeholder carries no size measurement, allocation is unknown and the renderer displays Unmeasured. File and logical byte totals exclude their contents.

> [Phase 28.10](PHASE28_VALIDATION.md) extends `system_inventory` with `uninstallReview` (inventory key, possible support folders and completeness) and `nativeUninstall` (macOS inventory key or null on Windows). A true result acknowledges UI dispatch only. Keys expire when bundle identity changes.

> [Phase 28.9](PHASE28_VALIDATION.md) adds optional `DuplicatePage.blockedReason` for an ineligible exact pair. The host withholds the proposal in this case. No new command or capability was added.

> [Phase 28.7](PHASE28_VALIDATION.md) adds optional `CleanupPage.execution` with `journalIncomplete` and ordered results containing a relative path and `moved`, `blocked`, `uncertain` or `notStarted`. The existing file operation channel returns `undo` for available cleanup recovery. `cleanupRestore` requests a window-bound proposal. Only `execute` with its live token can restore the file.

> [Phase 28.6](PHASE28_VALIDATION.md) adds an optional `view` to the cleanup list action. It carries `sort`, `risk`, `minimumMib` and `pathContains`. Omission preserves the existing largest-first order. The path filter matches text in scanned relative paths and cannot request filesystem access. Items now include optional `allocated` bytes as a decimal string.

> [Phase 28.5](PHASE28_VALIDATION.md) extends `storage_cleanup`. The optional scan mode uses a `type` of `quick`, `deep` (default), `safe` or `custom`. Custom requires integer `minimumMiB` from 1 to 1,048,576. The `pause` action sends a boolean `paused` with the same window, request ID and snapshot. It bypasses the worker queue and returns an empty page on acceptance. Cancellation still uses `cancel_duplicates`. No capability was added.

> [Phase 24](PHASE24_VALIDATION.md) · The optional frontend_ready performance payload is accepted only for the main smoke window in perf-audit mode. It carries a fixed metric enum and 30 unsigned microsecond values. It returns null without changing readiness. Normal handshakes, permissions and command names are unchanged. Task polling now supplies the last applied sequence.

> [Phase 23](PHASE23_VALIDATION.md) · The existing frontend_ready handshake returns null for secondary windows or an optional main-window recovery object with boolean unclean and restoredBackup, numeric cacheRepairs and nullable interrupted count. A null count means the journal could not be checked. file_operation failures use ApiError. No new command or grant was added.

> [Phase 22](PHASE22_VALIDATION.md) adds local-window command `native_item`. The strict request carries `version`, `requestId`, `snapshot`, `index`, `entryId` and `action`. The `describe` result gives viewer, preview and canOpen flags, readOnly and nullable association, permissions and owner. The `icon` result is binary PNG up to 4 MiB. The `open`, `preview` and `reveal` actions return null on accepted dispatch. Failures use ApiError. No path, executable or arguments are accepted. Browse entry kinds now include Application and Package. Native menu IDs go to the focused window. Volume events contain no paths. When present, `BrowsePage.provider` reports `trash` for recoverable removal and `delete` for permanent deletion. The host rechecks the relevant capability before planning.

> [Phase 21](PHASE21_VALIDATION.md) adds optional `BrowsePage.provider`, `BrowseEntry.availability` and `ShellVolumes.managed`. The local `download_item` command requires a generated `DownloadRequest` with version, requestId, snapshot, index, entryId and confirmed. Success returns unit. StorageUnavailable, TimedOut, ReadOnly, AuthenticationRequired, Syncing and Unsupported errors require user action.

> [Phase 20](PHASE20_VALIDATION.md) adds `archive_management` with generated ArchiveRequest and ArchivePage schemas. Open and create use snapshot indices. List, preview and extract require the active window-bound scan. Extract requires explicit `all` and `paths` fields. Each operation accepts a progress channel and shares request cancellation via `cancel_duplicates`. Never log password-bearing requests.

> [Phase 19](PHASE19_VALIDATION.md) adds `storage_cleanup` with generated CleanupRequest and CleanupPage types. Scan takes exclusions, list filters by category and age, preview takes one index, plan takes up to 32 indices and trash consumes a proposal with explicit TRASH confirmation and a caution flag. All require an owned snapshot. Progress and `cancel_duplicates` share the comparison service. The `cleanupHistory` file operation returns the latest 100 attempts.

> [Phase 18](PHASE18_VALIDATION.md) adds `duplicates` with DuplicateRequest, stage updates and a DuplicatePage. Scan uses an owned snapshot. Compare selects two group indices. Trash consumes a single proposal with explicit TRASH confirmation. The thumbnail scheme serves PNGs. `cancel_duplicates` uses the window and original FoundationRequest ID.

> Phase 17 adds `file_search` with generated SearchRequest and SearchPage contracts, a progressive SearchPage channel and a final page. `cancel_search` uses FoundationRequest with the original request ID. The local main or workspace window must own the snapshot and cancellation token. Modes are direct, native, indexed, refresh, rebuild and clear. Pages contain at most 50 hits. [Search behavior](PHASE17_VALIDATION.md).

> [Phase 16](PHASE16_VALIDATION.md) · The local window capability permits storage_usage, storage_files, storage_history and storage_reveal. Usage requests carry optional scope rules, scan ID, focus and page offset. Views return up to 64 children, 96 grandchildren and 128 ranked folders. Reveal takes job and file IDs only. Byte totals are decimal strings with missing allocation and reclaim estimates represented by null.

> [Phase 15](PHASE15_VALIDATION.md) adds optional `metadataOnly` and `fullRaw` image flags, both defaulting to false. Metadata requests return properties with an empty histogram and no PNG. They reject tiles. Full RAW requests require a RAW extension and reject metadata-only and prefetch modes. The local `export_photo_xmp` command accepts version, requestId, snapshot, index, integer rating, color and flag. It returns unit or an API error. The renderer supplies no path or XML.

> [Phase 14](PHASE14_VALIDATION.md) extends version 1 preview requests with optional `image` on page 1. It contains `prefetch` and optionally `tile` with zero-based x and y below 128 and a power-of-two sample from 1 to 64. Tiles cannot be prefetched. Only an overview returns `image` information with source dimensions, orientation, profile, RAW flag, metadata triples and four histogram channels. Each PNG uses its own single-use preview URL.

> [Phase 13](PHASE13_VALIDATION.md) adds preview_request(PreviewRequest) returning PreviewView. Version 1 takes requestId, decimal snapshot, index and one-based page. The response includes format, capabilities, page count, optional text or rows and a safe error. The request ID identifies a window-scoped preview resource for raster or media responses. cancel_preview(FoundationRequest) cancels work and releases that resource. The task manager reports Preview jobs.

> [Phase 12](PHASE12_VALIDATION.md) adds `thumbnail_request` with version, requestId, snapshot, index, pixels and prefetch. A ready response makes the PNG available once from the local `thumbnail` scheme using the request ID. `cancel_thumbnail` reuses the original request ID.

> [Phase 11](PHASE11_VALIDATION.md) · The desktop sends `directory-changed` with up to four decimal snapshot ID strings to the owner and broadcasts `volumes-changed` with a unit payload. No new commands.

> [Phase 10](PHASE10_VALIDATION.md) · The implemented file_operation command accepts version 1, requestId, action and optional snapshot plus indices and leaf names. Copy and cut save references. Planning returns a window-bound token, display paths, logical transfer size and conflicts. Execute consumes the token with indexed decisions and confirmation. Status, pause, resume, cancel, history and undo are separate actions. Plans expire after ten minutes.

> Phase 08 extends `BrowseRequest` with optional `includeHidden` (false), `foldersFirst` (true) and `group` (empty/type/extension using `kind`/`extension` wire values); sort also accepts `created`, `extension`, `permissions`. `BrowseEntry.permissions` optionally carries Unix mode bits as octal text. `cancel_browse(FoundationRequest)` uses the original browse request ID; `release_browse(FoundationRequest)` uses the returned numeric snapshot ID as requestId. Both validate window/version/ID and only affect in-memory reads. Pages can contain fewer than 256 entries. [Lifecycle](PHASE08_VALIDATION.md).

> Phase 07.3: `BrowseRequest`/`BrowsePage` provide lossless native paths, a retained snapshot ID, bounded 256-entry pages, sorting and filtering. `UsageRequest`/`UsageView` start or inspect one bounded background storage scan; null root reads the retained result without rescanning. All types are generated from Rust with response validators. See [bounds and accounting](PHASE073_VALIDATION.md).

Phase 06 adds `shell_restore(FoundationRequest) → ShellState`, `shell_save(SaveShellRequest) → void`, `shell_quit` (updated in SA-23), `shell_volumes(FoundationRequest) → ShellVolumes`, `simulate_job(FoundationRequest) → decimal job ID`, and smoke-only `shell_probe(ShellProbeRequest) → void`. Types and runtime validators are generated from Rust. `shell-command` carries a registered command ID; unknown IDs are ignored. Existing task status/control contracts back the task drawer.

> Phase 05 adds no renderer IPC or binary-buffer transport. Database and cache calls stay behind the native storage worker. Existing IPC schemas remain unchanged.

> Phase 04: [central background jobs and task manager contract](BACKGROUND_JOBS.md) are implemented. See [validation and limits](PHASE04_VALIDATION.md). Jobs are in-memory; no durable job schema or mutation authorization is added.

> Phase 03: the [filesystem engine](FILESYSTEM_ENGINE.md) implements bounded native enumeration and immutable pagination. See [actual performance and validation](PHASE03_VALIDATION.md). No new frontend filesystem IPC is exposed.

> Phase 02 implementation: see [platform interfaces and native behavior](PLATFORM_LAYER.md) and [capability validation and remaining qualification](PHASE02_VALIDATION.md). Native APIs remain behind Rust application ports; no new frontend filesystem IPC is exposed.

> Phase 01 update: the following is the Phase 00 design baseline. See [implemented foundation](FOUNDATION.md), [development workflow](DEVELOPMENT.md) and [current validation evidence](PHASE01_VALIDATION.md) for the executable subset and current status. Historical statements about the absence of code or CI describe Phase 00.

Proposed v1 wire specification; not implemented. Rust DTOs are the source of truth; generate TypeScript declarations and a runtime validation schema at build time. Select the generation library in Phase 01 after checking license, unions, integer handling and schema drift. Domain types remain transport-independent.

## Envelope and representation

Command input: `{version:1, requestId:string, payload:...}`. Result is a discriminated union `{ok:true, requestId, value}` or `{ok:false, requestId, error:{code, message, retryable, jobId?, correlationId}}`. Reject unknown command/version and malformed or excessive inputs. Integers potentially exceeding JavaScript's safe integer range (file sizes, identifiers, timestamps in nanoseconds) are decimal strings. Time for display uses UTC ISO-8601; sort uses backend-native values. IDs are opaque strings, never user-provided filesystem authorization.

Renderer receives EntryRef, VolumeRef, displayName, escaped displayPath, kind, versionToken and capabilities. Raw native paths remain backend-only except an explicit import/export API with a tagged lossless encoding. Address-bar text is a requested resolution operation; dialog/address navigation grants are registered by the backend, not invented by renderer code. Arbitrary window IDs supplied in payloads are ignored; session identity comes from the trusted transport.

## Commands

| Command                     | Input                                                                        | Result / policy                                                                  |
| --------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| browse.open                 | root/entry reference, sort, filter, pageSize ≤ 256                           | snapshotId, generation, first page, nextCursor, completeness                     |
| browse.page                 | snapshotId, opaque cursor                                                    | bounded page or SnapshotExpired                                                  |
| selection.create            | snapshot/query reference, explicit IDs or select-all plus bounded exclusions | scoped selectionToken; overflow uses backend selection updates                   |
| operations.plan             | selectionToken, destinationRef, operation kind                               | planId, revision, conflict summary, warnings; no mutation                        |
| operations.confirm          | planId, revision, explicit decisions                                         | one-use confirmation tied to session and current plan                            |
| operations.start            | confirmed plan reference, idempotencyKey                                     | jobId; duplicate key returns existing job, never repeats mutation                |
| jobs.get / jobs.cancel      | jobId                                                                        | durable state / cancellation requested; cancellation acknowledgement is separate |
| search.query                | bounded AST or query string ≤ 4 KiB, scopeRef, cursor                        | page ≤ 256, generation, freshness, partial flag                                  |
| previews.request            | entryRef, version, kind, bounded dimensions                                  | jobId or short-lived read-only assetToken                                        |
| roots.configure             | authorized selected roots, exclusions                                        | root IDs and indexing estimate; no implicit full-disk grant                      |
| workspace.update            | revision, bounded preferences                                                | new revision or Conflict                                                         |
| events.subscribe / snapshot | resource scope and last sequence                                             | subscriptionRef and authoritative snapshot                                       |

Initial IPC limits: command ≤ 256 KiB, page response ≤ 1 MiB (split before limit), ≤ 32 concurrent requests/window, ≤ 8 active subscriptions/window. Cap text fields, recursion and regex/query complexity. Bulk selections are never uploaded as unbounded arrays. Reject or chunk before parsing excessive payloads. Capability checks are independent of TypeScript typing and schema validation.

Event: `{version:1, subscriptionId, sequence, resourceId, generation, kind, payload}`. Sequence is scoped to subscription; reconnect obtains a new subscription and snapshot. Deduplicate repeated sequence values; gap or overflow causes snapshot resynchronization. Progress is lossy; terminal state lives in jobs.get. Commands with stale generations cannot silently target a different entry.

No generic `execute_shell`, unrestricted `read_file`, raw SQL or renderer-selected decoder executable. Assets use private non-file URLs with expiry, content type, no sniffing, byte/range limits and session authorization. Error details do not reveal excluded roots.

## Phase 07.3 storage commands (implemented)

`storage_usage` returns bounded hierarchy, category totals, catalog coverage, exclusion reasons and job state. `storage_files` validates the active job ID, mode (`large`, `unused`, `downloads`), threshold (1–36,500 days) and offset, returning at most 128 file observations with native paths and evidence. `storage_history` returns at most 100 persisted completed summaries. `shell_volumes` includes optional native capacity and filesystem details with per-volume failure text. Generated Rust schemas, TypeScript declarations and validators are checked together. History contains summaries only; file observations belong to the current in-memory scan. None of these commands modifies source files.

## Phase 09 — Tabs, windows and workspaces

ShellState adds optional sessionData. shell_open_window takes SaveShellRequest. shell_close_window and shell_quit_ready use FoundationRequest with the SA-23 reply and acknowledgement fields described above. Quit waits for each window to acknowledge its checkpoint. See [validation and limits](PHASE09_VALIDATION.md).

### Observed mount identity (Phase 26.6)

Optional `ShellVolumes.volumes[].mountIdentity` identifies the observed resident
directory root, encoded as canonical decimal `volume:file` (u64:u128).
`UsageRequest.expectedRootIdentity` is optional and accepted only when starting
a scan with a root; legacy folder scans remain valid. Malformed values are
rejected. `UsageView.volumeIdentity` echoes the requested identity for that
scan, not a fresh verification or physical UUID. The bounded scan worker
checks the root before each step and completion; history is still path-based
and must not be treated as device-verified. No command or capability is added.

### Phase 26.9.1 — System inventory (read only)

`system_inventory(SystemInventoryRequest)` uses version 1, request ID,
`action` (applications, resources, applicationSize), and nullable appKey. Only
applicationSize accepts a key, a bounded hexadecimal opaque identity matched to
current fixed-root inventory. No decoded user path, content, process control or
mutation is accepted. The tagged SystemInventoryView returns inventory
(supported/complete), resource sample (nullable native values) or bundle size
(logical bytes as a decimal string, file count, complete). Single-flight
admission and an eight-second response bound prevent concurrent worker buildup.

### Phase 26.9.1 — Search location selection

The renderer resolves each location with the existing window-owned
`browse_directory` snapshot, then calls `file_search` sequentially. No new
filesystem IPC command or arbitrary search-root parameter was introduced.
`SearchRequest.includeSubfolders` is optional and defaults to recursive when
absent or null. False is accepted only in direct mode; native/index modes and
index maintenance remain recursive. Direct read-only search can use an accessible
drive root; the protected-directory, volume boundary, link and object-identity
checks remain in force. Duplicate and cleanup scopes retain the drive-root
prohibition.

### Phase 26.9.2 — Read-only process activity

The existing version-1 `system_inventory` action also accepts `processes`
with a null appKey. Its tagged response lists bounded process samples with
PID, name, nullable matched application key/name, CPU percent, resident
bytes and disk read/write bytes per second (nullable decimal strings for
byte counters). The response includes supported, complete and unavailable
count. Process executable paths, command arguments and environment are not
returned. The existing single-flight admission and response deadline apply.
No new capability or mutation action is introduced.

### Phase 26.9.6 — Process instance identity

Process samples may contain nullable `instanceId`, an opaque local identifier
for a particular PID/start-time pair. It is not an authorization token or a
persistent application identifier. The UI retains history only when PID and
instance identity both match; missing identity permits snapshot inspection
but not continued tracking. The field is additive and optional. No additional
IPC action, privilege or process control is provided.
