# Development roadmap and acceptance criteria

> [Phase 29 · System Activity and Safe Task Manager](PHASE29_VALIDATION.md) starts with the SA-01 inventory and SA-02 navigation. SA-03 applies shared design tokens and checks contrast across the four views. SA-04 shares semantic icons and caches native macOS application icons. SA-05 separates monitoring from maintenance and bounds native work. SA-06 adds backend process policy and a mandatory safety audit. SA-07 adds actionable observations and matched application rankings to System Overview. SA-08 adds CPU time categories, logical CPU history and normalized process rankings. SA-09 adds selectable RAM history, pressure and swap readings and separate cache counters. SA-10 shares the disk selector across activity views and separates device throughput from volume capacity. SA-11 adds network, GPU and power capability checks and power history. SA-12 adds expandable helper groups and reporting counts for each metric. SA-13 adds a virtualized process table with sortable headings, filters and configurable columns. SA-14 adds identity, resource history, file inspection and safety details. SA-15 adds process menus, keyboard access and one-shot sampling. SA-16 adds verified macOS quit review and bounded exit observation. SA-17 adds restricted, separately confirmed force review. SA-18 checks system protections during sampling, file inspection and quit review. SA-19 adds controlled macOS restart after verified exit. SA-20 connects Task Activity and the footer panel to internal job progress and controls. SA-21 bounds concurrent work per volume and keeps task cancellation cooperative. SA-22 verifies published copies, protects originals and surfaces interrupted operations. SA-23 protects Quit and last-window closure while work is active. SA-24 labels inferred photo and video activity and keeps editing apps monitor-only. SA-25 lists local startup definitions and opens native settings for management. SA-26 adds on-demand diagnostics and redacted JSON export. SA-27 links sustained resource and low-space readings to their details. SA-28 adds searchable local history and filtered JSON or CSV export. SA-29 saves monitoring, notice and retention choices while keeping process protections locked. SA-30 adds keyboard navigation, scoped search and refresh, and focus restoration. Spoken VoiceOver checks remain open. SA-31 distinguishes loading, empty results, partial inventories and denied access. SA-32 measures CPU, memory and rendering and reduces ranking and scroll work. SA-33 walks all seven views in the desktop app and tests permission failures and recovery with fixtures. SA-34 checks native consent at dispatch and tests concurrent, abandoned and malformed reviews with disposable targets. SA-35 covers screenshots, icons, charts, dialogs, menus and contrast.

> [Phase 28.26](PHASE28_VALIDATION.md#2826--release-validation) Both Mac candidates passed an internal launch check. Intermittent frame stalls and native Windows qualification remain open.

> [Phase 28.25](PHASE28_VALIDATION.md) Native CI and candidate packaging enforce the cleanup safety checks. Cross-platform release validation remains a separate step.

> [Phase 28.24](PHASE28_VALIDATION.md) Storage visual tests cover light and dark themes, keyboard focus, protected file indicators and display scales up to 200%. Native Windows reference images remain pending.

> [Phase 28.23](PHASE28_VALIDATION.md) Functional tests now cover protected temporary copies, stale approvals and interrupted Trash batches. Visual qualification follows in 28.24.

> [Phase 28.22](PHASE28_VALIDATION.md) Large Files and Largest Folders render visible rows. Scale checks cover generated metadata through 10 million files and native directory scans through 1.25 million files.

> [Phase 28.21](PHASE28_VALIDATION.md) Cleanup Review and Recovery Planner show activity and allow a fresh check without a folder rescan. Exact duplicate removal and migration original removal also respect the native activity veto. Phase 28.22 covers performance.

> [Phase 28.20](PHASE28_VALIDATION.md) Storage → Schedule enables recurring analysis, local quiet hours, in-app low-space alerts and idle or job-based deferral. Phase 28.21 adds process and activity checks.

> [Phase 28.19](PHASE28_VALIDATION.md) Storage → Recovery Planner prioritizes verified copies and explains estimated allocation, rebuild needs, verification work and recent changes. Scheduled maintenance follows in 28.20.

> [Phase 28.18](PHASE28_VALIDATION.md) Storage → Cloud shows file status for the current folder or a discovered provider root. Local space management stays with Finder or Windows Explorer.

> [Phase 28.17](PHASE28_VALIDATION.md) Migration and Archive copies one local file or folder into the current directory, checks contents and supported metadata, and offers separately approved Trash where available.

> [Phase 28.16](PHASE28_VALIDATION.md) Application Advisor compares performance-first, balanced and storage-saving recommendations for File Explorer and selected VS Code Local History settings.

> [Phase 28.15](PHASE28_VALIDATION.md) Storage Growth compares observed days, weeks and months, highlights category changes and estimates time to full when volume readings support a trend.

> [Phase 28.14](PHASE28_VALIDATION.md) adds native maintenance handoffs for updates, snapshots and backups, with guidance for recovery and hibernation.

> [Phase 28.13](PHASE28_VALIDATION.md) adds Gaming and communication in Cleanup Review. Results cover Steam shader cache layouts, launcher installer names, meeting folders and messaging thumbnail folders.

> [Phase 28.12](PHASE28_VALIDATION.md) adds Photography and video in Cleanup Review. Eight editor families have protected folder hints and instructions for review in the editor.

> [Phase 28.11](PHASE28_VALIDATION.md) adds developer folder review, recent-change warnings and rebuild guidance for Cargo, Xcode, Node, Python, Docker, Gradle and Homebrew.

> [Phase 28.10](PHASE28_VALIDATION.md) adds Storage → Uninstaller with a macOS bundle review and Windows Installed apps handoff. The user completes removal in native UI.

> [Phase 28.9](PHASE28_VALIDATION.md) protects backup and dependency copies in both Duplicate Files and Cleanup Review. Phase 28.10 covers uninstall and leftovers.

> [Phase 28.8](PHASE28_VALIDATION.md) adds general cleanup and browser cache guidance. This covers the last planned P0 feature. Native Windows and live browser compatibility checks remain open. Phase 28.9 covers duplicates.

> [Phase 28.7](PHASE28_VALIDATION.md) adds per-item cleanup outcomes and reviewed recovery where native receipts are available. Phase 28.8 covers general and browser cleanup.

> [Phase 28.6](PHASE28_VALIDATION.md) connects Cleanup Review to disk capacity and adds category drill-down, global sorting, filters, file inspection and a selection footer. Phase 28.7 covers execution and recovery.

> [Phase 28.5](PHASE28_VALIDATION.md) adds four read-only scan modes with progressive category counts and pause, resume and cancel controls. Phase 28.6 covers the cleanup dashboard.

> [Phase 28.4](PHASE28_VALIDATION.md) validates the 13 existing Cleanup Review categories. Phase 28.5 adds Smart Scan.

> [Phase 28.3](PHASE28_VALIDATION.md) adds native change tracking checks and disables unsupported cleanup actions. Windows runtime validation remains open.

> [Phase 28.2](PHASE28_VALIDATION.md) shares safety checks across recommendation-driven Trash. Native Windows, provider coverage and live recovery remain open.

> [Phase 28 · Smart Disk Cleanup](PHASE28_VALIDATION.md) includes the audit and the first shared SQLite listing index. Large-volume and Windows qualification remain open. [Phase 27](PHASE27_VALIDATION.md) still has open validation work.

> [File Operations improvement plan](FILE_OPERATIONS_PLAN.md) · Proposal covering Cut/Paste, keyboard shortcuts, quick destinations and operation reliability.

> [Phase 25](PHASE25_VALIDATION.md) · Test packages are available locally. The production release gate remains closed pending P1 resolution and native verification.

> [Phase 24](PHASE24_VALIDATION.md) · Performance changes and macOS measurements are available. Native Windows, long-duration memory, large photo workloads and slower providers still need qualification.

> [Phase 23](PHASE23_VALIDATION.md) · Windows runtime, physical drive failure, native consent, dependency warnings and distribution checks remain open. Release qualification is pending.

> [Phase 22](PHASE22_VALIDATION.md) adds native desktop integration. Windows 11 runtime and distribution qualification remain open.

> [Phase 21](PHASE21_VALIDATION.md) adds mounted and OS-managed storage. Live provider and device qualification remains open.

> [Phase 20](PHASE20_VALIDATION.md) implements archive management. Windows runtime, interruption and removable-volume qualification remain open.

> [Phase 19](PHASE19_VALIDATION.md) delivers storage recommendations and confirmed cleanup. Native Windows, real Trash recovery and removable-volume tests remain open.

> [Phase 18](PHASE18_VALIDATION.md) implements duplicate detection and explicit review. Native Windows, removable-media and large photo-library qualification remain open.

> Phase 17 delivers scoped search and indexing. See the implementation, measured costs and remaining native qualification in the [Phase 17 report](PHASE17_VALIDATION.md).

> [Phase 16](PHASE16_VALIDATION.md) · Disk Usage Analyzer implemented and benchmarked on Apple Silicon. Physical storage and Windows runtime qualification remain open.

> [Phase 15 · Photography](PHASE15_VALIDATION.md) adds browsing, culling and organization. Camera corpus and native Windows qualification remain open.

> [Phase 14 · Professional Image Viewer](PHASE14_VALIDATION.md) adds non-destructive viewing, comparison and photographic inspection. Windows runtime and a representative camera corpus remain release gates.

> [Phase 13 · Universal File Preview](PHASE13_VALIDATION.md) implements the provider registry and native directory viewers. Release qualification still needs Windows runtime, codec corpus and assistive technology checks.

> [Phase 11](PHASE11_VALIDATION.md) · Filesystem monitoring is implemented locally. Physical hot-plug and Windows runtime qualification remain open.

> [Phase 10](PHASE10_VALIDATION.md) · Implementation covers the safe operations milestone. Native Windows, OS Trash, abrupt interruption and provider qualification remain open.

> Execution update: user-requested Phase 08 Core File Explorer is implemented with local validation; Windows/native accessibility and full native UI soak qualification remain open. [Acceptance record](PHASE08_VALIDATION.md). Original proposal numbering below is unchanged.

> Phase 07.3 is in progress: unified native shell, paged filesystem integration and bounded storage analysis. The full requested phase is not complete. Native visual acceptance and the remaining media, operation, usage-evidence and storage features are blocking gates; see [Phase 07.3 report](PHASE073_VALIDATION.md). Do not advance to Phase 08.

Phase 06 scope superseded by the user: Desktop Application Shell. See [implementation](DESKTOP_SHELL.md) and [validation](PHASE06_VALIDATION.md). Do not begin Phase 07 automatically.

> Phase 05 scope superseded by the user: Database and Cache Architecture. [Implementation and acceptance evidence](PHASE05_VALIDATION.md). Search/MVP integration remains deferred. Do not begin Phase 06 automatically.

> Phase 04 scope superseded by the user: [Background Job Management](BACKGROUND_JOBS.md), not preview/thumbnail feature implementation. See [validation](PHASE04_VALIDATION.md). Do not begin Phase 05 automatically.

> Phase 03 scope superseded by the user: the core filesystem engine, not the mutation milestone below. Acceptance and remaining native qualification are in [PHASE03_VALIDATION.md](PHASE03_VALIDATION.md). The original mutation/operation-planning work remains deferred. Do not begin Phase 04 automatically.

> Phase 02 scope superseded by the user: implement the platform abstraction layer described in [ADR 0009](adr/0009-native-platform-boundary.md), not the read-only browsing milestone below. Acceptance: all requested ports have macOS/Windows adapters and mocks; independent native/path/failure tests; no OS APIs in domain; documented limits and native Windows qualification gate. Browsing is deferred and future phase sequencing requires a new instruction. Do not begin Phase 03 automatically.

> Phase 01 update: the following is the Phase 00 design baseline. See [implemented foundation](FOUNDATION.md), [development workflow](DEVELOPMENT.md) and [current validation evidence](PHASE01_VALIDATION.md) for the executable subset and current status. Historical statements about the absence of code or CI describe Phase 00.

Phases are sequential decision gates, not calendar commitments. **Stop after Phase 00; do not begin Phase 01 automatically.** Before each implementation phase: inspect repository/rules, review architecture and existing work, identify gaps/risks/modules, define tasks and tests, and implement only the authorized scope. Every phase report includes evidence, limitations, technical debt and recommended next step. Unresolved critical defects block progression.

| Phase                                           | Deliverables / affected modules                                                                       | Acceptance criteria                                                                                                                                                                                                                                                                        | Evidence / dependencies                                                                                                                                                                                  |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 00 — Requirements and architecture              | This documentation suite and ADRs; no application code                                                | All 11 named products analyzed with sources and evidence limits; functional/non-functional/platform/security/accessibility/scale requirements defined; seven technology comparisons; all requested architecture boundaries and Mermaid diagrams; risks, scope and gates recorded           | Document review/link checks; performance and platforms explicitly unverified. Complete proposal delivery does not approve future implementation.                                                         |
| 01 — Foundation and feasibility                 | Workspace, shell, domain/application boundaries, typed gateway, design tokens, scheduler skeleton, CI | Build/launch on macOS and Windows; deny unauthorized IPC; demonstrate bounded queue and a synthetic virtualized 100k-row view; validate keyboard/screen-reader feasibility; lock dependencies/licenses; establish performance baseline and native test harness; no feature-complete claims | NFR-01/02/07/08/11, SEC-01/02; both native platforms. Failed Tauri feasibility requires review before scope expansion.                                                                                   |
| 02 — Read-only explorer                         | Catalog/navigation, platform enumeration, workspace, virtualized UI                                   | FR-01/04/08, NFR-04 and A11Y-01–05 pass on required filesystems; D1 latency budget; huge folder paging bounded; lossless native paths; watch overflow and reconnect handled; no mutation commands yet                                                                                      | Unit, integration, component, native accessibility and D1/D2 memory tests                                                                                                                                |
| 03 — Safe file operations                       | Operation plans/journal, native Trash, transfer adapters, job UX                                      | FR-02/03/05/16; explicit collisions and permanent deletion; no source loss in injected cross-volume failures; all per-item outcomes visible; overlapping operations serialized; crash recovery/undo limits documented; native metadata loss surfaced                                       | All operation/security failure cases; disposable-volume crash/permission/lock tests on both OSes                                                                                                         |
| 04 — Preview and thumbnails                     | Broker/helper, baseline decoders, cache, inspector                                                    | FR-06 MVP formats; visible-priority loading and quota eviction; cancellation; corrupt images cannot crash core; confinement tests pass for enabled untrusted decoding; no arbitrary file URL; PERF-06/08/12                                                                                | Licensed corpus, fuzz/regression, memory, native sandbox and accessibility evidence                                                                                                                      |
| 05 — Search and MVP qualification               | Root index policy, SQLite catalog/outbox, Tantivy projection, search UI                               | FR-07/15; search scope/freshness/partial state correct; replay/rebuild survives crash; 1M-entry targets pass; complete M workflow browse-preview-search-copy/Trash works offline on both OSes; no critical defects                                                                         | MVP acceptance report against all M and applicable NFR/SEC/A11Y requirements; no production release claim                                                                                                |
| 06 — Advanced file and media workflows          | Query grammar/content extraction, RAW/metadata, annotations, dual panes, batch rename, ZIP            | FR-09/10/14; supported PDF/media/RAW matrix qualified; sidecar writes explicit and recoverable; annotations survive cache/index rebuild; rename dry-run catches collisions; archive escape/bomb tests pass; accessible dual-pane workflow                                                  | Decoder license/confinement and color fidelity gates; keyboard/native E2E and malformed archive corpus                                                                                                   |
| 07 — Storage analysis and duplicates            | Scan aggregation, usage chart/table, exact duplicate pipeline                                         | FR-11/12/13; partial totals labeled; hard links/sparse/shared storage handled without false exact reclaim claims; duplicate removal revalidates and byte-compares; never automatic deletion; cancellation/resource budgets maintained                                                      | Accounting fixture oracle, mutation-during-hash tests, chart/table parity and storage fault injection                                                                                                    |
| 08 — Production hardening and release readiness | Packaging/update, compatibility matrix, complete security/performance documentation                   | All P requirements and applicable NFR/SEC/A11Y pass; D3 targets and 8-hour soak pass; signed native packages and safe update tested; privacy/security/license audit; install/uninstall/offline recovery; no critical/high release-blocking defects                                         | Release candidate evidence on minimum/current native platforms; production checklist with actual results and remaining accepted limitations. Publication remains a separately authorized release action. |
| 09 — Future expansion                           | Separately scoped native search, extensions, remote protocols, sync or perceptual matching            | For each selected capability: new requirements/ADR/threat model, bounded resource plan, license review, cross-platform tests and explicit user acceptance before release; no implicit commitment to all candidates                                                                         | Only after separate authorization; each candidate becomes its own phase with measurable gates                                                                                                            |

## Work sequencing and critical path

```mermaid
flowchart LR
  P00[00 Proposal] --> Gate[Separate Phase 01 instruction]
  Gate --> P01[01 Foundation]
  P01 --> P02[02 Read-only browsing]
  P02 --> P03[03 Safe operations]
  P03 --> P04[04 Preview isolation]
  P04 --> P05[05 Search and MVP]
  P05 --> P06[06 Advanced workflows]
  P06 --> P07[07 Storage and duplicates]
  P07 --> P08[08 Production readiness]
  P08 -. separate scope .-> P09[09 Expansion]
```

Most consequential early uncertainties: webview accessibility/performance, native test harness, safe operation semantics and decoder confinement. Resolve them at their named gate before promising broader formats or feature parity. No estimated dates are provided without team capacity and prototype data.

## Common definition of done

Implementation phases require working backend behavior, integrated UX, applicable formatting/lint/type checks, passing appropriate tests, acceptance evidence, performance measurements where relevant, security/architecture/UX review, updated documentation and explicit limitations/debt. No phase is complete merely because controls are drawn. Phase 00 applies this rule to the architecture deliverables: implementation checks are not applicable and runtime results remain unverified.

> Phase 07 scope superseded by the user: Design System and UI/UX. See [design system](DESIGN_SYSTEM.md) and [validation](PHASE07_VALIDATION.md). Do not begin Phase 08 automatically.

## Phase 07.3 storage continuation (2026-12-11)

Implemented bounded file catalogs, large-file/heatmap and inferred-inactivity/Downloads views, native volume capacity, categories, proportional treemap, paged legends and durable scan-summary history. Phase remains open; [current evidence and remaining acceptance work](PHASE073_VALIDATION.md) govern advancement. No Phase 08 work has started.

## Phase 07.3 workspace layouts (2026-12-11)

Implemented named panel arrangements, six presets, reversible content maximization and workspace-specific dual-pane preferences. Verified persistence/error handling and browser keyboard/layout regressions. Filmstrip sizing, richer view preferences, multiwindow synchronization and native visual acceptance remain open. Phase 08 has not started.

## Phase 09 — Tabs, windows and workspaces

Tabs, native windows, independent panes, saved layouts and session recovery are implemented. Windows runtime qualification remains open. See [validation and limits](PHASE09_VALIDATION.md).

## Phase 26 — Desktop UI/UX modernization and quality assurance (2026-12-19)

Phase 25 is checkpointed. The user-supplied desktop modernization brief is
renumbered to Phase 26 to preserve Search and Indexing as Phase 17. The
[Phase 26 audit, implementation gates and validation](PHASE26_VALIDATION.md)
track the native baseline, reference review, shared component foundation,
and sequential workspace modernization. Foundation visual acceptance is open;
no full application redesign is yet qualified.
