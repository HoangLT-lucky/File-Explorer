# Architectural risks, limitations and decision gates

> [Phase 29 · SA-34](PHASE29_VALIDATION.md#sa-34--safety-testing) The temporary app tests cover AppKit dispatch and cancellation with a blank test bundle. Production signing policy rejects that bundle. Full verification against a supported disposable signed installation remains outstanding. Activity can change after the final check.

> [Phase 29 · SA-33](PHASE29_VALIDATION.md#sa-33--functional-testing) The macOS ARM64 walkthrough checks DOM focus and control state. Screen reader output, native Windows behavior and actions against a disposable signed application still require separate verification. The release hold remains in effect.

> [Phase 29 · SA-32](PHASE29_VALIDATION.md#sa-32--performance-optimization) The macOS CPU and RSS probe estimates WebKit membership from newly launched helpers. Other launches can distort the totals, and shared memory can be counted twice. Short measurements cannot establish long-term memory behavior.

> [Phase 29 · SA-31](PHASE29_VALIDATION.md#sa-31--empty-loading-and-error-states) An incomplete inventory may reflect inaccessible entries, bounded discovery or processes exiting during sampling. The inventory alone cannot identify which cause applied. Native permission prompts and Windows runtime behavior remain unverified.

> [Phase 29 · SA-30](PHASE29_VALIDATION.md#sa-30--keyboard-shortcuts-and-accessibility) VoiceOver was off and this process lacked macOS accessibility permission. Spoken output and real Windows keyboard and assistive technology behavior still require native testing.

> [Phase 29 · SA-29](PHASE29_VALIDATION.md#sa-29--system-activity-settings) Hidden sampling requires an open monitor and may be throttled or suspended by the OS. Task notices can miss events during resynchronization or when the notice area is full. Refresh an open History view after changing retention in another window. Pruned records can remain in backup copies.

> [Phase 29 · SA-28](PHASE29_VALIDATION.md#sa-28--history-and-audit-log) History is best effort. A full queue or abrupt termination can lose events. The missed-write warning lasts for the current session. Retention is count-based and older copies may remain in backups. Clipboard integration has browser fixture coverage only. Profile version 3 is incompatible with older builds.

> [Phase 29 · SA-27](PHASE29_VALIDATION.md#sa-27--rule-based-recommendations) Repeated-crash advice is unavailable without validated crash history. A lost process or unclean exit alone cannot establish a crash. Low-space recommendations depend on separate volume refreshes. No advice is produced for ambiguous or incomplete inventories.

> [Phase 29 · SA-26](PHASE29_VALIDATION.md#sa-26--diagnostics-center) Direct process relationships use sampled PIDs and can be incomplete. Signature details, loaded libraries, crash reports and connection lists are unavailable. Windows lacks process inventory. JSON export uses the clipboard or manual selection of the preview. Native clipboard behavior remains unverified.

> [Phase 29 · SA-25](PHASE29_VALIDATION.md#sa-25--startup-and-background-items) The macOS list covers local launch-definition filenames only. It does not enumerate app-managed login registrations, inspect contents or report enabled state, current activity, publisher or startup impact. Windows inventory is unavailable. Directory replacement during enumeration can affect the observed filenames. Settings navigation and permissions vary by OS version.

> [Phase 29 · SA-24](PHASE29_VALIDATION.md#sa-24--photographer-specific-monitoring) An editor with an unexpected name, location or helper bundle may be missed. A lookalike bundle can receive a conservative monitor-only label. Activity hints cannot verify the publisher, identify a file, measure job progress or determine whether an editor has pending writes. Check the editor before closing it.

> [Phase 29 · SA-23](PHASE29_VALIDATION.md#sa-23--shutdown-protection) Waiting cannot finish a paused job or answer a pending prompt. Choose **Continue working** to intervene. A blocked provider call can delay even an approved cancellation. Forced termination can bypass the save barrier. Only journaled operations have per-item recovery evidence.

> [Phase 29 · SA-22](PHASE29_VALIDATION.md#sa-22--file-operation-integrity) Cross-volume transfers cannot be atomic. An OS failure during removal can leave a partial tree. The journal describes recorded steps and does not prove present file contents. Unresolved entries can persist after manual reconciliation. Verification covers primary streams and link targets. Metadata fidelity, concurrent edits after the final check, hardware power loss and native Windows execution remain limitations. Two initial optimized Mac launches timed out at Cleanup. After adding more detailed diagnostics, three of four passed and one timed out during Frames. The release hold remains in effect.

> [Phase 29 · SA-21](PHASE29_VALIDATION.md#sa-21--task-lifecycle-and-scheduling) Per-volume admission covers the managed scans and decoders. Identity lookup itself can overlap. Two volumes on the same physical device can run together, and unknown identities share one slot. Native calls may delay cancellation. Unrelated storage services and crash recovery remain outside this scheduler.

> [Phase 29 · SA-20](PHASE29_VALIDATION.md#sa-20--task-manager-interface) Task Activity covers jobs submitted to the shared scheduler. Some operations use other services. A job may finish before a control request arrives. Unsupported actions are omitted. Display names and totals may be absent. Retained rows are session-local and producers can remove them.

> [Phase 29 · SA-19](PHASE29_VALIDATION.md#sa-19--advanced-process-actions) The restart probe covers an isolated disposable app and the production denial of its ad hoc signature. A complete supported Developer ID flow remains unverified. A slow signature check, an update or a concurrent launch can leave an app closed or its status uncertain. Document restoration depends on the app.

> [Phase 29 · SA-18](PHASE29_VALIDATION.md#sa-18--protected-system-processes) The protected-process filter shows recognized roles. It cannot identify every third-party security product. Only the existing three Mac products can reach signature review. Validation of a supported signed installation and native Windows runs remains outstanding.

> [Phase 29 · SA-17](PHASE29_VALIDATION.md#verification-record-for-sa-17) The force dialog and transport passed separate isolated checks. The complete signed-app flow remains unverified. A frozen window may still have background activity and remain ineligible. Unseen pending work and a residual race can still cause data loss. All three Mac launches passed. Previous intermittent frame stalls, the SA-02 discrepancy and native Windows qualification remain open. Release stays on hold.

> [Phase 29 · SA-16](PHASE29_VALIDATION.md#verification-record-for-sa-16) Three optimized Mac launches passed. The earlier intermittent startup timeouts and SA-02 open-file discrepancy remain unresolved. Native quit transport was tested on disposable applications only. The complete signed-app confirmation flow, native Windows execution and VoiceOver remain unverified. Release remains on hold.

> [Phase 29 · SA-15](PHASE29_VALIDATION.md#verification-record-for-sa-15) Two of three optimized macOS launches passed. The third recorded a 1,809 ms frame and the renderer handshake timed out before process inspection. The release hold continues. Browser tests use a clipboard substitute and a simulated Finder response. Live application identity checks passed. Final Finder selection and native clipboard access remain unverified.

> [Phase 29 · SA-14](PHASE29_VALIDATION.md#verification-record-for-sa-14) Two optimized Mac launches completed. The second of three timed out during Frames before process inspection. The release hold remains. File metadata is a best-effort snapshot of eligible macOS processes. Windows process inspection remains unavailable.

> [Phase 29 · SA-13](PHASE29_VALIDATION.md#verification-record-for-sa-13) Two optimized Mac launches completed. The third passed the process checks and timed out during Cleanup. The release hold continues. Native Windows process monitoring is unavailable.

> [Phase 29 · SA-12](PHASE29_VALIDATION.md#verification-record-for-sa-12) All three optimized Mac launches passed application grouping. The second timed out during Cleanup. Two completed. Keep the release hold pending investigation of intermittent launch failures and the earlier open-file discrepancy.

> [Phase 29 · SA-11](PHASE29_VALIDATION.md#verification-record-for-sa-11) One of three optimized macOS ARM64 launches completed. A 914 ms frame caused the first shell probe to fail, and the third launch timed out during frame sampling. Both failures occurred before the hardware checks. The release hold continues.

> [Phase 29 · SA-10](PHASE29_VALIDATION.md#verification-record-for-sa-10) Of four macOS ARM64 launch checks, two timed out during Frames and one during Cleanup. One completed. Both launches that reached the disk probe passed it. Keep the release hold in place.

> [Phase 29 · SA-09](PHASE29_VALIDATION.md#verification-record-for-sa-09) The frame timeout recurred on the first macOS ARM64 launch with the display kept awake. Two retries passed. The cause remains open.

> [Phase 29 · SA-08](PHASE29_VALIDATION.md#verification-record-for-sa-08) Three of four isolated macOS ARM64 launches timed out during the Frames stage before the CPU probe. One standard launch and both display-awake checks passed. The cause is still unknown. Keep native launch reliability on the release hold.

> [Phase 29 · SA-03](PHASE29_VALIDATION.md#verification-record-for-sa-03) One macOS ARM64 smoke run reached the renderer deadline after logging the Cleanup stage. The shell probe had passed. Two subsequent runs passed with fresh profiles. The cause is unknown.

> [Phase 29 validation](PHASE29_VALIDATION.md) A parallel macOS test once allowed review of an open temporary file. It failed before execution. The serial safety audit and three parallel reruns passed. The cause remains unresolved. Keep the release hold in place.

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
