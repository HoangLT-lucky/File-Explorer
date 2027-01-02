# Security and privacy architecture

> [Phase 29 · SA-34](PHASE29_VALIDATION.md#sa-34--safety-testing) macOS rechecks cancellation and the original 15-second approval deadline after AppKit property reads, immediately before dispatch. Missing or changed final activity counters block force quit. A process can still change after observation. See the validation record for the limits of the transport tests.

> [Phase 29 · SA-33](PHASE29_VALIDATION.md#sa-33--functional-testing) The walkthrough requires `--smoke-test` and `EXPLORER_ACTIVITY_PROBE=1`. It previews reports in an isolated WebView and saves only stage and readiness markers, platform, timing and outcome. Permission failures and settings handoffs use browser fixtures.

> [Phase 29 · SA-32](PHASE29_VALIDATION.md#sa-32--performance-optimization) The performance probe opens Overview only for the isolated performance run. It reports aggregate resource measurements without saving process names or keys. Row reuse depends on the current sample and handlers. Native process checks remain mandatory.

> [Phase 29 · SA-31](PHASE29_VALIDATION.md#sa-31--empty-loading-and-error-states) Activity read errors use fixed text selected by code. Raw exception messages, file paths and process keys stay out of alerts. A failed process refresh removes old action targets. Task controls remain disabled during a failed poll.

> [Phase 29 · SA-30](PHASE29_VALIDATION.md#sa-30--keyboard-shortcuts-and-accessibility) The refresh shortcut targets only a marked, enabled refresh or sample button. It cannot initiate a diagnostics capture, change a task or request process control. Open dialogs and action menus take precedence over workspace commands.

> [Phase 29 · SA-29](PHASE29_VALIDATION.md#sa-29--system-activity-settings) Preferences cannot change process eligibility, authorization or confirmation. The renderer asks before reducing history. Native validation checks the expected limit, allowed counts and absence of targets. A compromised renderer could still request an allowed limit change. The log has no tamper-resistance guarantee. Optional task notices omit source and destination names.

> [Phase 29 · SA-28](PHASE29_VALIDATION.md#sa-28--history-and-audit-log) Only numeric values and fixed categories enter the audit log. Anonymous references use a session-specific hash truncated to 32 bits. They can collide and cannot authorize actions. Clipboard export is explicit. Local profile files and backups can retain history, and anyone with write access to the profile can alter it.

> [Phase 29 · SA-27](PHASE29_VALIDATION.md#sa-27--rule-based-recommendations) Recommendation rows can only select a reported mount or focus an existing monitor detail. They cannot trigger process control, cleanup, file operations or external handoffs. Labels are display text. Mount comparisons use native path units and observed root identity.

> [Phase 29 · SA-26](PHASE29_VALIDATION.md#sa-26--diagnostics-center) The clipboard export is constructed from a fixed list of numeric readings, decimal byte counters, counts and a completeness flag. It excludes process names, identifiers, credentials, file metadata, errors and lookup keys. The preview and clipboard use the same string. Clearing a snapshot cannot retract a clipboard copy.

> [Phase 29 · SA-25](PHASE29_VALIDATION.md#sa-25--startup-and-background-items) The startup reader accepts no renderer path, rejects symlinked locations and entries, skips control characters and reads no definition contents. It has a 512-entry limit, a 1,024-directory-entry limit per location and a shared 500 ms enumeration budget. A blocked filesystem call can outlive that budget and retains its inventory permit. Management uses fixed native settings targets.

> [Phase 29 · SA-24](PHASE29_VALIDATION.md#sa-24--photographer-specific-monitoring) The host suppresses action keys for matched photo and video processes before publishing native candidates and when preparing monitor samples. Bundle labels cannot establish trust. The existing signed-app allowlist and force-quit write checks remain in effect. The profile does not inspect files or collect paths. Editor names can defer cleanup and cannot grant cleanup consent.

> [Phase 29 · SA-23](PHASE29_VALIDATION.md#sa-23--shutdown-protection) Only the requesting window can consume its current cancellation review. The host accepts a single acknowledgement per window for the active checkpoint. Failed, missing or stale acknowledgements cannot authorize cancellation. These identifiers correlate events within an app session. No external process control or new capability is involved.

> [Phase 29 · SA-22](PHASE29_VALIDATION.md#sa-22--file-operation-integrity) An exclusive rename can restore only the identified sibling under its expected parent and into a vacant name. The host checks primary data independently of timestamps. Transfer digests stay in memory. The operation journal contains private paths and remains local. Its history grants no file authority. Further changes require a new plan and the existing confirmations.

> [Phase 29 · SA-21](PHASE29_VALIDATION.md#sa-21--task-lifecycle-and-scheduling) The renderer cannot assign a volume, claim a permit or choose an eviction candidate. A volume key grants no access. Decoders recheck snapshot ownership and file identity. Managed scans recheck the root after yielding. Discarding a terminal row removes session metadata only. The scheduler preserves dependencies of pending and incoming jobs.

> [Phase 29 · SA-20](PHASE29_VALIDATION.md#sa-20--task-manager-interface) The scheduler accepts controls by job ID. Display labels never resolve a file. The host sends bounded leaf names without parent directories, scheduler keys or decoder inputs. Local workspace windows share the job inventory. Cancellation is cooperative and cannot reverse completed changes.

> [Phase 29 · SA-19](PHASE29_VALIDATION.md#sa-19--advanced-process-actions) Restart has its own 15-second authorization. The host checks the installed bundle and main executable against the live signed app, requires a kernel exit event and repeats installation checks before reopening once. No command line, documents or custom environment are replayed. Another process could replace files or open the app between checks and dispatch. Reverification cannot undo a launch.

> [Phase 29 · SA-18](PHASE29_VALIDATION.md#sa-18--protected-system-processes) A verified signature cannot override protection. System roles, privileged credentials, unstable kernel state or an unavailable executable block both quit paths. The Mac host rechecks the current instance and protection immediately before dispatch. File lookups repeat the checks after enumeration and discard results if eligibility changes.

> [Phase 29 · SA-17](PHASE29_VALIDATION.md#sa-17--restricted-force-quit) The host consumes the window-bound force review lookup before prompting. The lookup expires after 30 seconds. The separate 15-second confirmation binds a single action and instance. The host repeats signature, ownership, PID, start time, UUID and activity checks. Unknown or active writes block force quit. The native call and the last check are separate operations. Undetected pending work and a residual race remain possible.

> [Phase 29 · SA-16](PHASE29_VALIDATION.md#sa-16--graceful-termination) The review key grants no authority to quit. The host limits candidates to fixed main executables, checks the current inventoried bundle, signed identifier, Developer ID chain and team, regular GUI role, PID, start time, ownership and image UUID. Native consent expires in 15 seconds. A single-use authorization requires a fresh validation before normal quit. A residual race remains between the last check and AppKit dispatch. The normal quit route never escalates.

> [Phase 29 · SA-15](PHASE29_VALIDATION.md#sa-15--context-menus-and-toolbar) The host resolves Reveal application against its latest fixed-root inventory. It rechecks directory identity without following links, residency and application bundle status before requesting Finder selection. The renderer cannot supply a path, PID or shell command. Reveal cannot dispatch a quit or restart.

> [Phase 29 · SA-14](PHASE29_VALIDATION.md#sa-14--process-inspector) Only the host issues a random file lookup key. The latest sample must still associate it with a current-user instance. The host checks PID, start time, owner and image UUID before and after inspecting descriptors. Keys expire after 60 seconds without a matching sample. The renderer can request file metadata only by key. The host drops full paths and filters unsafe names. File names can still be sensitive, so they remain in the active view and are excluded from diagnostics. This key provides no process control.

> [Phase 29 · SA-13](PHASE29_VALIDATION.md#sa-13--advanced-process-monitor) The monitor discloses the owner category only. A parent PID is a snapshot observation and may be reused. Neither that value nor the displayed start time establishes target identity or grants authority. The host still supplies the monitor-only reason. Filtering, sorting and hiding columns never change backend protections.

> [Phase 29 · SA-12](PHASE29_VALIDATION.md#sa-12--applications-monitor) Application grouping describes executable location. It grants no authority over a process and provides no assurance about the publisher. The adapter rejects parent traversal and path prefix lookalikes. The renderer receives the existing matched keys and names. Expanding a row performs no native request.

> [Phase 29 · SA-11](PHASE29_VALIDATION.md#sa-11--network-gpu-and-energy) Network sampling reads local interface counters only. Native interface keys are discarded after each sampling interval. Names, addresses, identifiers, peers and packet content are absent from the resource response. The monitor keeps at most 60 readings per series in memory and adds no commands or permissions.

> [Phase 29 · SA-06](PHASE29_VALIDATION.md#sa-06--central-safety-engine) The [process policy](../crates/application/src/process_safety.rs) blocks unknown or protected targets. A matching name, icon, application key, PID or zero write rate cannot establish eligibility. A review binds one identity, action and unsaved-work disclosure for 15 seconds. Revalidation consumes the authorization on every outcome. Only test fixtures can supply evidence of an unanswered graceful quit. The shipping application has no process-control command or executor.

> [Phase 29](PHASE29_VALIDATION.md) Activity navigation stores one validated workspace name. No process, filter, metric or command permission is saved. The inventory endpoint rejects process action names and targeted read requests. Task cancellation remains limited to internal job IDs.

> [SA-05](PHASE29_VALIDATION.md) Monitor queries can only request installed applications, resources, processes or the size of a selected application. The adapter resolves application identity even after key syntax passes validation. Only the separate maintenance interface can hand off to native settings or reveal a reviewed bundle. The host rejects unexpected targets before acquiring a worker slot.

> [SA-04](PHASE29_VALIDATION.md#sa-04--icon-system) The read-only `application_icon` capability accepts an inventory key only from a local app window. The macOS adapter resolves a previously discovered path and checks bundle identity, link traversal and residency before and after AppKit draws. A path-based OS call still has a race window. Treat icons as decoration. Neither a cache hit nor a bundle match grants any other permission. Keep identity keys and images out of logs and saved preferences.

> [Phase 28.25](PHASE28_VALIDATION.md) Packaging requires explicit passes for the cleanup safety checks. The checks cover packaged rules, scope and identity changes, interrupted journals, approval, duplicate keepers and recovery. Any unauthorized destructive action blocks release.

> [Phase 28.23](PHASE28_VALIDATION.md) Cleanup validates the full component and the underlying name after repeated temporary extensions and trailing Windows padding are stripped. Database sidecars, profile stores, backups and source files retain their protections.

> [Phase 28.22](PHASE28_VALIDATION.md) Cached names remain hints. A full cache preserves committed listings only. Incomplete, stale or mismatched listings require fresh enumeration. Mutation checks still use live metadata.

> [Phase 28.21](PHASE28_VALIDATION.md) An activity reading can veto cleanup. It cannot grant permission. Unknown process or disk state, recognized workloads and high traffic defer removal. The cleanup probe uses read-only local data. No command arguments, process names or PIDs cross the cleanup IPC boundary. No process is suspended or terminated.

> [Phase 28.20](PHASE28_VALIDATION.md) Scheduled Maintenance can request volume inventory and conservative disk analysis only. The saved mount key must match an identified internal volume in fresh inventory. A mismatched identity, invalid exclusions or an unsaved admission prevents scan submission. There is no automatic file operation.

> [Phase 28.19](PHASE28_VALIDATION.md) Recovery ranking grants no removal privileges. Policy and native checks exclude blocked candidates before sorting. Preview and execution repeat identity and content checks. No item starts selected.

> [Phase 28.18](PHASE28_VALIDATION.md) Cloud review accepts only a window-owned directory entry. Both the snapshot and a fresh lookup must identify a current, resident regular file with a single link. A changed parent, changed file, sync problem or reported pin prevents handoff. This workspace never requests a download, thumbnail, content preview, deletion or automatic eviction.

> [Phase 28.17](PHASE28_VALIDATION.md) A migration uses one same-window Copy selection and refuses Cut, replacement, symlinks and managed source or destination folders. Removal requires a fresh verification record, native consent, ownership and activity checks, and a recoverable Trash provider. No permanent fallback is allowed.

> [Phase 28.16](PHASE28_VALIDATION.md) Application Advisor reads only the scan mode, photo tile size and search exclusion preference. It keeps only a count of excluded names. Explicit paste accepts three VS Code Local History scalars. The advisor never opens settings files, polls the clipboard, logs input, writes changes or estimates recovered bytes.

> [Phase 28.15](PHASE28_VALIDATION.md) Growth uses local summaries. Native code checks folder identity before and after reading volume capacity. Missing or changed identities prevent comparisons. Growth starts no scans and grants no cleanup permissions.

> [Phase 28.14](PHASE28_VALIDATION.md) permits explicit dispatch to fixed OS tools. Maintenance takes no paths, command strings or app keys. Recovery and hibernation are guidance only. The scanner and direct cleanup policy block recognized maintenance stores and system files.

> [Phase 28.13](PHASE28_VALIDATION.md) restricts recognized messaging folders to thumbnail hints and Steam libraries to manifest metadata and shader folder IDs. Recognized saves, Workshop data, mods, conversations and local attachments stay outside cleanup. No launcher executes or service connection occurs.

> [Phase 28.12](PHASE28_VALIDATION.md) treats editor previews as potential working data. Recognized folders do not authorize traversal, preview, or Trash. Catalogs, presets, sidecars and projects have separate vetoes at the cleanup boundary.

> [Phase 28.11](PHASE28_VALIDATION.md) keeps recognized developer folders out of content scanning, previews, plans and savings. Explicit exclusions still apply. Neither an old timestamp nor an empty-looking directory proves that a build is idle.

> [Phase 28.10](PHASE28_VALIDATION.md) keeps uninstall outside the cleanup executor. Finder requests require a fresh local or user bundle identity. Support folder checks refuse symlink traversal. No application code, registry command or removal routine runs.

> [Phase 28.9](PHASE28_VALIDATION.md) prevents recognized backup and dependency paths from authorizing duplicate removal in either role. Both scanned digests must be present and agree before fresh byte comparison. Visual similarity alone remains advisory.

> [Phase 28.8](PHASE28_VALIDATION.md) excludes recognized private stores during cleanup traversal. Cache and sensitive metadata cannot authorize previews or removal. Temporary and archived log retention is checked again at the native removal boundary. Browser privacy changes remain outside File Explorer.

> [Phase 28.7](PHASE28_VALIDATION.md) restricts batch cleanup to regular files and recoverable native Trash. Restoration requires a live window receipt, matching file metadata and identity, the original parent and an unoccupied destination. Recovery never replays stored paths after a restart.

> [Phase 28.4](PHASE28_VALIDATION.md) disables Cleanup Review when the bundled rules fail validation. Rules cannot supply commands or paths, override protected resources or grant permission to move files to Trash.

> [Phase 28.2](PHASE28_VALIDATION.md) applies one policy to Cleanup Review and Duplicate Files. The host checks the target against its original scope, current ownership, permissions, provider state and activity before a plan can reach native Trash. A matching filename, cached row or equal stream cannot grant removal authority. Normal Explorer operations retain their separate explicit plans.

> [Phase 25](PHASE25_VALIDATION.md) · Production signing and update verification remain open. [Packaging controls](release/PACKAGING.md) and [privacy guide](release/PRIVACY.md) document candidate behavior.

> [Phase 23](PHASE23_VALIDATION.md) · The review covers IPC, local navigation, data boundaries, final mutation checks, decoder and extraction limits, interrupted operations, diagnostics, dependencies, licenses and update readiness. Four informational RustSec findings and native release checks remain open.

> [Phase 22](PHASE22_VALIDATION.md) verifies live parent and item identity, residency and document eligibility. A native alert confirms external opens. Recheck the handler and selection afterwards. Shell dispatch remains path-based. Quick Look and external apps have separate security policies. No in-process Windows preview handler, elevation, unrequested cloud download or changes to default associations. See [ADR 0024](adr/0024-native-desktop.md).

> [Phase 21](PHASE21_VALIDATION.md) checks residency before content opens and requires confirmation for one live snapshot entry. The OS manages credentials and cloud state. See [ADR 0023](adr/0023-mounted-storage.md).

> [Phase 20](PHASE20_VALIDATION.md) checks portable names, link types, aliases, actual and declared bytes, ratio, nesting, count, time and member hashes. Each extraction publishes a new folder exclusively. See [ADR 0022](adr/0022-archive-management.md) for remaining risks.

> [Phase 19](PHASE19_VALIDATION.md) limits cleanup to user-selected indices in an owned scan. Caches, directories and exact keepers are locked. The operation checks current metadata and stream contents before each native Trash call. The path-based race remains. No automatic removal or permanent fallback is available.

> [Phase 18](PHASE18_VALIDATION.md) restricts Trash to an explicit single-copy proposal. It checks both identities and contents after confirmation. The final path-based native call retains a race against external changes. Photo hashes and matching names confer no write authority.

> Phase 17 limits search to owned browse snapshots and checks identity and residency. Document text requires opt-in. Relative paths, terms and selected metadata remain in the local cache until removal or replacement. Saved and recent queries live in the webview profile. [Search restrictions and residual risks](PHASE17_VALIDATION.md).

> [Phase 16](PHASE16_VALIDATION.md) · The analyzer uses metadata-only traversal under native permissions. Active-scan IDs constrain shell reveal. Local summaries include native roots and exclusion rules. The analyzer has no destructive operations.

> [Phase 15](PHASE15_VALIDATION.md) keeps sensor reads inside the worker. Export validates the owning window, snapshot, image identity and enumerated marks, derives a sibling name and requires exclusive creation. The user selects import packets. DTDs and entities are refused. GPS stays local.

> [Phase 14](PHASE14_VALIDATION.md) uses the existing window and snapshot checks for every tile. Decoder output, metadata and prefetch are bounded. RAW viewing opens no external sidecar. The signed macOS executable lives in an owner-only temporary directory.

> [Phase 13](PHASE13_VALIDATION.md) limits preview reads to verified regular files in window-owned snapshots. Text, code and package data are inert. Playback is restricted to the local preview scheme. See [ADR 0015](adr/0015-universal-preview.md) for parser and sandbox boundaries.

> [Phase 12](PHASE12_VALIDATION.md) authorizes thumbnail source handles from window-owned browse snapshots. macOS PDF and video use a signed App Sandbox helper. The confinement probe exercises input handles, outside paths, networking and child inheritance.

> [Phase 11](PHASE11_VALIDATION.md) · Monitoring uses validated browse roots. Renderer messages contain opaque IDs and no filenames. Cache eviction excludes user records.

> [Phase 10](PHASE10_VALIDATION.md) · Local main and workspace windows may request operations on their own browse snapshots. Permanent deletion needs typed confirmation. The journal contains sensitive local paths. No automatic replay, Trash fallback or unrestricted write-path IPC is provided. Path-based race limitations remain.

> Phase 08 adds read cancellation/snapshot release only, validates group/sort inputs, preserves native path identity in breadcrumbs and rejects stale UI results. New rendering uses text, not file HTML. The 100k diagnostic transport is development-only. [Security review](PHASE08_VALIDATION.md).

Phase 06 restricts shell commands to the main window, validates bounded workspace state, and exposes display-only bounded volume summaries. Window geometry comes from native APIs. Synthetic work uses the bounded job manager. The shell adds no filesystem mutation authority. See [shell security review](DESKTOP_SHELL.md).

> Phase 05: prepared value bindings, a closed table-name enum, bounded payloads/batches, lossless paths, revision checks, integrity checks and non-overwriting backups protect local persistence. Derived caches cannot authorize destructive operations. Corrupt cache quarantine is separate from durable data recovery. See [storage security and limits](DATABASE_SCHEMA.md).

> Phase 04: [central background jobs and task manager contract](BACKGROUND_JOBS.md) are implemented. See [validation and limits](PHASE04_VALIDATION.md). Jobs are in-memory; no durable job schema or mutation authorization is added.

> Phase 03: the [filesystem engine](FILESYSTEM_ENGINE.md) implements bounded native enumeration and immutable pagination. See [actual performance and validation](PHASE03_VALIDATION.md). No new frontend filesystem IPC is exposed.

> Phase 02 implementation: see [platform interfaces and native behavior](PLATFORM_LAYER.md) and [capability validation and remaining qualification](PHASE02_VALIDATION.md). Native APIs remain behind Rust application ports; no new frontend filesystem IPC is exposed.

> Phase 01 update: the following is the Phase 00 design baseline. See [implemented foundation](FOUNDATION.md), [development workflow](DEVELOPMENT.md) and [current validation evidence](PHASE01_VALIDATION.md) for the executable subset and current status. Historical statements about the absence of code or CI describe Phase 00.

Phase 00 design threat review. No implementation has been audited. The trusted computing base is the OS, signed application core, platform adapters and pinned dependencies. All filenames, metadata, archive contents, preview inputs, IPC requests and stored cache bytes are untrusted. A compromised local administrator/OS is outside the protection model; a hostile file or renderer is in scope.

```mermaid
flowchart TD
  Files[Untrusted files and network volumes] --> Worker[Restricted decoding helper]
  Files --> FS[Validated filesystem adapter]
  UI[Potentially compromised renderer] --> Auth[IPC validation and authorization]
  Auth --> Core[Trusted operation services]
  Core --> FS
  Core --> State[(Private local state)]
  Core --> Broker[Handle and asset broker]
  Broker --> Worker
  Worker --> Broker
  Broker -->|bounded rendered output| UI
```

## Threats and required controls

| Threat                                   | Control                                                                                                                                                                                                         | Verification / gate                                                                   |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Renderer invokes unauthorized read/write | Per-window least-privilege capabilities, backend root/session authorization, opaque references, separate read/mutation commands; no generic shell/fs/SQL plugin exposed                                         | Forged refs, wrong window, stale plan and oversized payload tests / 01, 03            |
| Script injection via names or preview    | Treat names as text; strict CSP without remote scripts; no raw HTML/SVG execution; prohibit navigation to untrusted content in privileged webviews                                                              | XSS corpus, CSP tests, link protocol tests / 02, 04                                   |
| Path traversal or symlink/reparse race   | Handle-relative operations where supported, no-follow opens, destination containment checks at use time, revalidate identity; reject uncertain operations                                                       | Adversarial concurrent link swaps / 03, 06                                            |
| Archive extraction escape/bomb           | Validate every entry including symlinks, absolute/UNC/drive-relative paths, alternate stream names and case collisions; extract into restricted staging; size/count/depth/ratio/time caps; bounded publish plan | Malicious archive corpus and disk-full tests / 06                                     |
| Decoder compromise                       | Dedicated process plus enforced OS filesystem/network/process restrictions, minimal inherited handles, no shell, memory/time/output caps                                                                        | Attempt forbidden reads/writes/network and helper escape probes on both OSes / 04, 06 |
| Content or metadata leak                 | Per-user cache ACLs, no outbound content/telemetry, redacted logs, scope filtering; explicit purge workflow                                                                                                     | Network-denial and log/privacy tests / 01, 08                                         |
| Unsafe deletion/overwrite                | Explicit plan confirmation, version revalidation, no silent replacement, native Trash, permanent-delete confirmation, source preservation until verified move                                                   | Fault injection and stale-plan regression / 03, 07                                    |
| Untrusted cache/index                    | Validate schema/length; never execute cached bytes; cache does not authorize operations; corrupt derived data is rebuilt                                                                                        | Corruption tests / 04–05                                                              |
| Supply-chain or update substitution      | Lockfiles, SBOM, pinned CI actions by reviewed commit at implementation, signed packages and authenticated update metadata/artifacts; no rollback across unsafe schemas                                         | Dependency/license review and tampered update tests / 08                              |
| Resource starvation                      | Global/per-root quotas, backpressure, bounded queries, cancellation, worker deadline and circuit breaker                                                                                                        | Stress and malformed input tests / every phase                                        |

## Authorization and operation safety

OS permissions remain authoritative. User navigation may establish a root access context through trusted native selection or an explicit address request; that context is narrower than unrestricted renderer access. Store grants with session/root policy and revoke on root removal or window close. Indexing needs its own selected roots; browsing does not automatically start a full-home content index. Explicit Open With may pass a file to an OS application only after user intent and validated target protocol.

No normal task requests administrator rights. macOS privacy restrictions must yield actionable denial, not an automatic Full Disk Access requirement. Full Disk Access is not a substitute for application scoping. Network credentials remain with OS-mounted shares in MVP. Future connectors require OS credential storage and a new threat model.

Use OS-specific file handles and identity checks to resist TOCTOU; simple canonicalize-then-open is insufficient. If an adapter cannot prove a sensitive mutation is contained, fail closed and explain it. Permanent deletion is never a storage recommendation side effect.

## Preview isolation qualification

Windows candidate: restricted token/AppContainer where feasible, Job Object resource/process limits and explicit inherited handle allowlist. macOS candidate: appropriately signed sandboxed helper/XPC service with constrained entitlements and brokered input. Both need Phase 04 prototypes; naming an API is not evidence of an effective sandbox. No reliance on undocumented sandbox APIs as the production strategy. Native preview provider confinement must be established separately.

Require tests showing the helper cannot read a canary outside its input scope, write outside its output scope, create unauthorized children or access the network. If the chosen packaging model cannot meet these requirements, high-risk preview is disabled and a revised ADR is required. Do not silently execute the decoder inside the main process. Worker crash recovery invalidates partial outputs and suppresses repeated failure loops for that file/version.

## Privacy, release and response

Do not extract document content unless the user enables it for a root. Thumbnails, names and EXIF/GPS data are private too. Store state inside per-user application data, never beside source files except explicitly requested sidecars. App-level encryption is deferred; disclose reliance on OS account and disk encryption. Optional diagnostic export previews/redacts its contents before sharing.

Direct signed distribution is the initial proposal. Verify platform signatures/notarization and independent updater authenticity as appropriate; install updates only after durable jobs reach a safe state. Separate test keys from production credentials. A maintainer must triage vulnerability reports, disable affected decoder capabilities if needed, patch/rebuild and document impacted versions. Critical exploitable issues block release; release owner and contact must be assigned by Phase 08.

Residual risks: in-process platform FFI, kernel/network filesystem behavior, compromised system codecs and OS-level search leakage. The design reduces exposure but does not claim immunity. See [risk register](KNOWN_ISSUES.md).

## Phase 07 presentation review

Gallery data is synthetic and development-only. Components render React text, never raw HTML or file URLs; they introduce no IPC capabilities or filesystem operations. Preference JSON is validated to allowlisted theme/density values and storage failures do not prevent use. Existing native permission and operation-confirmation boundaries are unchanged.

## Phase 09 — Tabs, windows and workspaces

Local main and workspace-* windows use the same restricted capability. Request validation checks label suffixes and IDs. Window creation targets the bundled index page. Recovery validates pane data and preserves native path units. See [validation and limits](PHASE09_VALIDATION.md).
