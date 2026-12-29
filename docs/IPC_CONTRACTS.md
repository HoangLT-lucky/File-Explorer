# Typed IPC contracts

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

Phase 06 adds `shell_restore(FoundationRequest) → ShellState`, `shell_save(SaveShellRequest) → void`, `shell_quit(FoundationRequest) → void`, `shell_volumes(FoundationRequest) → ShellVolumes`, `simulate_job(FoundationRequest) → void`, and smoke-only `shell_probe(ShellProbeRequest) → void`. Types and runtime validators are generated from Rust. `shell-command` carries a registered command ID; unknown IDs are ignored. Existing task status/control contracts back the task drawer.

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

ShellState adds optional sessionData. shell_open_window takes SaveShellRequest. shell_close_window and shell_quit_ready take FoundationRequest. Quit waits for each window to acknowledge its checkpoint. See [validation and limits](PHASE09_VALIDATION.md).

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
