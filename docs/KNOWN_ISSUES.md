# Architectural risks, limitations and decision gates

> [Phase 28.26](PHASE28_VALIDATION.md#2826--release-validation) Packaged Mac smoke tests intermittently stalled during frame sampling, including one ARM64 Launch Services timeout. The cause remains unresolved.

> [Phase 28.22](PHASE28_VALIDATION.md) Once the 16 MiB cache fills, later directories require enumeration until the next generation. The 10 million record benchmark uses generated metadata. Real storage speeds and directory layouts vary.

> [Phase 28.21](PHASE28_VALIDATION.md) Recognized build, rendering and editing tools can defer cleanup even while idle. Renamed executables and unrecognized tools can evade classification. Aggregate disk traffic can reflect unrelated work. The sample is a point-in-time check. File-specific native checks remain mandatory.

> [Phase 28.20](PHASE28_VALIDATION.md) Scheduled Maintenance checks capacity when a scan is due. It does not wake the computer or post system notifications. Idle mode measures input in the scheduling window. A changed mount identity requires reselection. Quiet hours defer new work and leave running scans alone.

> [Phase 28.19](PHASE28_VALIDATION.md) Recovery Planner checks each candidate before showing the first page. Large scans may take time. Profile native eligibility checks separately from duplicate reads before optimizing. Keep the live checks at preview and execution.

> Phase 26.8.2: native Gallery and Photography raster/embedded RAW thumbnails work on the generated fixture. The short MP4 falls back to artwork; the sandboxed video regression aborts in the local command runner. Browser launch and native scroll stress are also blocked there. See [Phase 26](PHASE26_VALIDATION.md) for evidence and open gates.
> [Phase 26](PHASE26_VALIDATION.md) · Window material controls are renderer-level, not runtime native OS effect switching. The full visual matrix, keyboard and screen-reader qualification, native Windows, performance measurements and command-line smoke remain open. The shell checkpoint passed native fixture navigation and resizing, but isolated image-helper tests failed under the command sandbox; full Rust acceptance is open.

> [Phase 25 severity list](PHASE25_VALIDATION.md) · Production signing, updates, platform verification, third-party review and end-to-end file safety checks remain open. See also [candidate limitations](release/RELEASE_NOTES.md).

> [Phase 24](PHASE24_VALIDATION.md) · Refresh or rebuild existing folder indexes before indexed queries. Direct search remains available. Reopening folders still rescans them. Dense thumbnail scrolling, background CPU, long-running retention and native Windows measurements remain open.

> [Phase 23](PHASE23_VALIDATION.md) · Final pathname races, OS calls that outlive cancellation, limited backup history, historical journal warnings, Windows and physical-device testing, four dependency warnings and signed distribution remain open.

> [Phase 22](PHASE22_VALIDATION.md) relies on external handlers and final path dispatch. Third-party preview behavior, Windows 11 runtime, live UNC shares, managed privacy policies and physical hot-plug still need qualification. Native file drag transfers remain deferred.

> [Phase 21](PHASE21_VALIDATION.md) depends on provider residency signals. Slow OS calls can outlast deadlines. Live cloud accounts, physical removal, network outages and native Windows still need qualification.

> [Phase 20](PHASE20_VALIDATION.md) reads all members for each preview or extraction. Classic ZIP, single-stream GZIP and a restricted TAR and 7Z subset are supported. Recovery of interrupted staging and native Windows qualification remain open.

> [Phase 19](PHASE19_VALIDATION.md) limits each cleanup scan to one folder and 100,000 records. Cleanup skips protected cache stores. Batch moves can partially succeed. Recheck Trash after interruption. Allocation estimates cannot predict retained blocks or snapshots.

> [Phase 18](PHASE18_VALIDATION.md) limits scans to 100,000 records and compares main file streams only. Similarity is approximate. Confirmation requires a fresh scan after each Trash attempt. Native storage races and real drive removal need further testing.

> Phase 17 supports indexed search for one authorized folder tree. Refresh must compare all stamps. Watcher hints can be missed, direct pages can shift during edits and Spotlight coverage varies. [Measurements and open issues](PHASE17_VALIDATION.md).

> [Phase 16](PHASE16_VALIDATION.md) · Folder and identity budgets can produce partial scans. Shared extents, missing native identity and live changes affect accounting. Native Windows, removable and network media still need qualification.

> [Phase 15](PHASE15_VALIDATION.md) limits pairing and filters to the current group. Collections are folder-scoped, marks can detach after renames and XMP export refuses existing sidecars. Sensor decoding depends on camera support and worker limits.

> [Phase 14](PHASE14_VALIDATION.md) uses embedded RAW previews, selected metadata fields and display-referred histograms. Some complex TIFF layouts and other codecs can exhaust a worker. Windows runtime and camera corpus validation remain open.

> [Phase 13](PHASE13_VALIDATION.md) adds bounded preview providers. Office fidelity is limited to text and cached cells. PDFs are raster-only. Media and modern image codecs vary by installation. Windows runtime, helper confinement and accessibility qualification remain open.

> [Phase 12](PHASE12_VALIDATION.md) leaves Windows runtime qualification and Windows PDF and video previews open. Some installed codecs use larger working surfaces. The renderer stress test exceeded the p95 frame budget.

> [Phase 11](PHASE11_VALIDATION.md) · Active browse roots now reconcile changes. Mount polling can miss short transitions. Full-text reindexing, physical media and Windows qualification remain open.

> [Phase 10](PHASE10_VALIDATION.md) · In-process clipboard and undo receipts expire with the session. Interrupted siblings require manual reconciliation. Provider metadata fidelity, hostile path races and native Windows behavior need further verification.

> Phase 08 limitations: catalog-backed tags/ratings and media decoding remain unavailable; gallery displays file icons and metadata. Shared snapshot budgets can produce explicitly partial results with concurrent large panes. History is session-local; preferences are webview-local. Windows runtime/native accessibility and native 100k UI soak remain unverified. [Full record](PHASE08_VALIDATION.md).

> Phase 07.3 remains incomplete. Real browsing and bounded storage scanning are now connected, superseding older statements that all browsing is disconnected. Native screenshots are blocked by the host capture environment; full media/operations/usage-history/global-search features remain absent. See [current limitations](PHASE073_VALIDATION.md).

Phase 06 shell: one persisted main window; file listing, file selection/previews and indexed search are not wired yet. Global search filters workspace locations. Native volume discovery is explicit refresh, not hot-plug subscription. Navigation history is session-only. Forced termination may lose changes in the 250 ms debounce window. Windows and mixed-DPI monitor hot-plug behavior need native validation. See [shell details](DESKTOP_SHELL.md).

> Phase 05 remaining limits: feature producers and watcher wiring are deferred; backups/quarantines require explicit retention maintenance; disk quotas exclude SQLite page overhead; Windows runtime is unverified. [Full limits](PHASE05_VALIDATION.md).

> Phase 01 update: the following is the Phase 00 design baseline. See [implemented foundation](FOUNDATION.md), [development workflow](DEVELOPMENT.md) and [current validation evidence](PHASE01_VALIDATION.md) for the executable subset and current status. Historical statements about the absence of code or CI describe Phase 00.

Status: Phase 00 proposal, 2026-12-03. No application bugs are reported because no application exists. Risk owners below are roles to assign when implementation starts.

| ID   | Risk / severity                                                         | Mitigation and decision gate                                                                         | Owner                    |
| ---- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------ |
| R-01 | Native webview memory/accessibility diverges; high                      | Phase 01 native prototype and process-tree budget; fail gate and revise architecture if target unmet | Desktop/UI lead          |
| R-02 | File-operation races or crash uncertainty cause data loss; critical     | Handle-based validation, per-item journal, explicit conflicts, fault injection before Phase 03 exit  | Rust/platform lead       |
| R-03 | Decoder sandbox ineffective or incompatible with distribution; critical | Phase 04 OS confinement proof; disable high-risk formats until qualified                             | Security/platform lead   |
| R-04 | SQLite/Tantivy drift or rebuild disk exhaustion; high                   | Outbox replay, generation checkpoints, quota/headroom checks and crash tests / 05                    | Storage/search lead      |
| R-05 | Huge directory sorting or UI selection exceeds RAM; high                | Disk-backed snapshots, keyset paging, backend selection tokens / 02, 05                              | Performance lead         |
| R-06 | Network calls cannot be promptly cancelled; high                        | Per-volume admission/circuit breaker, honest pending state, no forced thread termination / 02–03     | Platform lead            |
| R-07 | Non-UTF-8, case, normalization and reparse differences; high            | Lossless paths and per-volume policies, native fixtures / 02–03                                      | Platform lead            |
| R-08 | Codec licenses/patents and transitive supply chain; high                | No unreviewed bundle; SBOM/build-flag/distribution review before enabling format / 04, 06, 08        | Release/security lead    |
| R-09 | RAW rendering/color coverage disappoints photographers; medium          | Published camera/format matrix, embedded-preview labels, reference ICC tests / 06                    | Media/product lead       |
| R-10 | Disk usage overstates reclaimable space; high                           | Separate logical/allocated/unique estimates; account for links and unknown shared extents / 07       | Storage lead             |
| R-11 | OS minimum and Intel support age before release; medium                 | Recheck security servicing and dependency compatibility; ADR for minimum change / 01, 08             | Release lead             |
| R-12 | Broad scope delays a reliable core; high                                | Strict MVP/production boundaries and explicit future gates / all phases                              | Product lead             |
| R-13 | Test driver/debug capability ships accidentally; critical               | Build-feature separation plus release artifact inspection / 01, 08                                   | Security/release lead    |
| R-14 | Backup/migration or updater loses durable user data; high               | Consistent backup, schema compatibility checks, interrupted update rehearsal / 05, 08                | Persistence/release lead |

## Open decisions

- Assign implementation/release/security owners and choose product distribution license before dependency adoption commits to incompatible licensing.
- Confirm camera/RAW/PDF/audio-video target corpus before Phase 06; “universal” does not define coverage.
- Validate macOS sandboxed helper packaging and Windows restricted worker model in Phase 04.
- Resolve UI test harness versions and availability of native macOS Intel/Windows 11 infrastructure in Phase 01.
- Choose signed distribution and update channel by Phase 08; store support is not assumed.
- Confirm first localization languages and validate layout expansion before production; baseline English is a planning assumption.

## Known limitations and technical debt

No executable, test suite, CI pipeline, exact version pins, measured baseline or native compatibility results exist. Performance budgets/hardware estimates need calibration. Product usability findings are documentation-based hypotheses, not user-study results. Proprietary application internals are unknown. No plugin/remote connector/privileged index security design is approved. Schema and IPC designs are logical specifications and require contract fixtures before implementation can claim compliance.

These are planned validation obligations, not hidden passes. Critical design risks are explicitly contained by disable/fail-closed gates; unresolved critical implementation defects must halt progression. Recommended next action, only when requested: Phase 01 foundation and feasibility work.

## Phase 01 residual dependency notice

RustSec reports no vulnerabilities in the resolved lockfile, but RUSTSEC-2026-0543 identifies transitive `chrono 0.4.45` as unmaintained (through `serde_with` in the lockfile; not active in the local macOS inverse dependency tree). Track upstream replacement and inspect other target graphs before production. No suppression was added. See PHASE01_VALIDATION.md for current platform and accessibility limits.

## Phase 02 qualification limits

Native Windows runtime, macOS Intel, physical external/network devices, Windows junctions and live disconnection remain unverified locally. Windows adapter library and probe cross-compile on both architectures; full cross-target test/benchmark compilation requires a Microsoft SDK unavailable on this Mac. CI runs native tests, probes and builds. Native clipboard multi-format writes are not transactional; Windows recycle restore tokens are not implemented. macOS ACL presence is unknown, and non-UTF-8 icons are explicitly unsupported. Shell providers may stall on network locations. See [the capability matrix](PHASE02_VALIDATION.md) for precise evidence; prior Phase 00 statements about absent code are historical.

## Phase 03 limits

The filesystem engine freezes observed metadata, not an atomic OS snapshot. It returns explicit partial/truncated results at configured memory/entry caps; disk-backed external sorting and watcher reconciliation remain future work. Native calls on unavailable network storage cannot be forcibly cancelled. Windows/Intel runtime and cold-device benchmark qualification remain pending. macOS repeated-scan RSS stabilized after replacing large contiguous row buffers; a short regression check is included, but this is not an eight-hour memory soak. See [Phase 03 evidence](PHASE03_VALIDATION.md).

## Phase 04 limits

Jobs are in-memory. Pause, cancellation and shutdown depend on cooperative workload steps; native calls cannot be forcibly interrupted. Declared memory budgets are not allocator enforcement. The task-manager screen and future feature workloads remain separate from the implemented contract. Directory scans support cancellation but not pause and report progress at completion. Standalone probes retain their legacy directory pool. Native Windows runtime qualification remains pending. See [background jobs](BACKGROUND_JOBS.md).

## Phase 07 limitations

Native Windows visual validation and VoiceOver/NVDA qualification remain pending. Browser screenshots are review evidence, not pixel-diff baselines. Grid data loading belongs to the caller; its fixed-size cells must use bounded content. Tables are for bounded pages. Nested menus and rich interactive tooltips are not implemented. Appearance preferences are local to the webview, not synchronized live across windows. Existing file browsing/backend integration deferrals remain unchanged.

## Phase 09 — Tabs, windows and workspaces

Recovery uses the last committed checkpoint. Selection is positional. Very large histories can exceed the 1 MiB window record limit. See [validation and limits](PHASE09_VALIDATION.md).
