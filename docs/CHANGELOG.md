# Change log

## Unreleased

On macOS, File Explorer checks the original consent deadline and cancellation immediately before sending a quit request. Force Quit also checks for new activity. A late response can no longer restore a Force Quit offer after the window was hidden.

The desktop smoke test now restores its temporary history limit before relaunching the same profile for recovery checks.

A new `pnpm activity:smoke` check visits all seven System Activity views in a disposable profile and follows a diagnostic capture into History. Browser tests cover Windows fallback screens and retrying denied bundle measurements and startup settings requests.

System Activity now calculates only the application metric selected in Overview. Scrolling through processes reuses unchanged rows and leaves the filter and action controls in place. The refresh interval and process safeguards are unchanged.

System Activity explains loading, empty results, partial coverage, unsupported features and permission failures. Failed process refreshes remove stale rows and actions while retaining filters. You can retry a failed first sample while monitoring stays paused.

System Activity gains a View menu shortcut, tab-specific search and refresh, and keyboard access to application and process details. Escape restores focus when you close an inspector, the column chooser or the task panel. Control+Option arrows pass through the activity navigation controls for VoiceOver.

Settings now saves the System Activity sampling interval, optional background host readings, task notices and a 100, 250 or 500 event history limit. Reducing the limit asks for confirmation before pruning older records. Mandatory process protections remain locked.

System Activity now includes searchable History with filters and JSON or CSV clipboard export. Profile schema version 3 adds a local log of up to 500 events. The upgrade creates a backup. Older builds cannot open a version 3 profile.

Overview now recommends reviewing sustained CPU load, memory pressure, swap usage, thermal pressure and low volume space. Each recommendation shows its evidence and links to the relevant reading.

Diagnostics Center captures system and process readings on demand. Review direct parent and child links, check eligible open files and copy a previewed JSON report with names, paths and identifiers removed.

Startup Items lists up to 512 local macOS launch definitions with search and pagination. Management opens System Settings on macOS or Startup Apps settings on Windows. App-managed registrations and system services are outside the list.

Applications and Processes now distinguish measured writes from inferred work in Lightroom, Photoshop, Luminar, Capture One, Premiere Pro and DaVinci Resolve. Matched processes stay monitor-only, including helpers and samples with no measured writes. Cleanup also defers when it recognizes these editing tools.

Quit and last-window closure now check for running and paused work. You can wait, cancel safely or continue working. File Explorer checks that each window saved before stopping tasks. After an interruption, the startup notice gives the number of file operations needing review.

File Explorer checks the contents of staged and published copies. Before removing a source during a cross-volume move, it checks both copies again. The operation journal opens to items that need review, including uncertain Trash results and transfers that stopped after publication. Opening it leaves files untouched.

Folder scans, storage scans, thumbnails and previews take turns on each volume. Cancellation keeps the volume reserved until the running step stops. Finished preview and thumbnail entries can now leave a full task list to make room for new jobs.

Task Activity and the status bar panel now show progress, available source and destination names, retry attempts, failures and supported controls. Search or filter the full list. If task updates stop, the last readings stay visible with controls disabled until the connection recovers.

**Restart…** asks for a normal quit and reopens the same signed macOS app once after verified exit. The host stops if the application, installation or authorization changes. It never escalates a restart to force quit.

The Processes view now groups protected system processes in the safety filter. On macOS, the host rechecks process protection before either quit action and on both sides of an open-file lookup.

After a failed normal quit, supported macOS apps may offer a separate Force Quit review. The host checks for continued activity, asks for explicit acknowledgement of data loss and revalidates the same process before acting. It never escalates automatically.

Supported macOS apps now offer a native quit review. File Explorer asks once, reports whether exit was verified, and leaves an app running if it declines.

The process table now has a keyboard-accessible row menu and toolbar. Inspect a process, reveal its matched macOS application, copy its PID or take one activity sample while paused. Locked commands display the process safety reason.

Process details now separates identity, resource history, open files and safety information. On macOS, an explicit file check shows regular-file names, descriptor numbers and sizes for eligible processes owned by the current user. Results are discarded when the host cannot revalidate the process.

Processes now scrolls through the full accessible sample with sortable headings, configurable columns and filters for status and safety. On macOS, the table can show process state, owner category, parent PID, thread count, CPU time and start time.

Applications now expands a matched app to show individual processes and helpers. The Activity inspector shows how many processes reported CPU, resident RAM, disk reads and disk writes. Missing readings leave gaps in their respective charts.

System Overview now distinguishes missing readings, inactive network interfaces and unsupported sensors. Network history supports bytes and bits per second. Power and thermal history pairs power source, charge, power saver and thermal pressure at each sample.

Disk activity now shares one selection between Overview and Disk details. Select a physical disk for read and write history, observed processes for their combined rates, or a logical volume for capacity. The monitor explains shared APFS space and flags disconnected sources.

Physical RAM now charts individual counters. Memory details pairs pressure readings with swap usage. The monitor shows file-backed and purgeable pages on macOS and system cache on Windows when available. Use View app resident RAM to rank matched apps. Shared pages can appear in more than one reading.

CPU details now show user and system history alongside a selectable logical CPU. In Top processes, choose CPU · one core or CPU · host share. The second option estimates each process’s share of the machine when a matching CPU count is available.

System Overview now links observations to CPU rankings, memory pressure and thermal details. Rank the top three matched applications by CPU or resident RAM and expand one to see the processes behind its total.

Process details now explain read-only restrictions, including system protection, another owner or unverified identity. The inspector also warns that unsaved work is unknown. Process controls remain disabled.

System Activity marks oversized inventories as partial and leaves invalid hardware percentages unavailable. Process CPU can still exceed 100% when several cores are busy.

On macOS, application rows and inspectors share cached native icons. Matching processes display the same artwork. Tabs and the sidebar share symbols, and task rows show the operation type.

System Activity remembers the last tab you chose. Open Processes to filter and inspect the current sample without scrolling through the dashboard. Overview and Processes share the same Pause control.

System Activity tabs and search hints are easier to read against glass. Task Activity groups jobs on an opaque surface and shows the same labeled status badges on both desktop layouts.

Mac package validation compares the DMG and ZIP copies, launches the app through Launch Services and checks for a final storage checkpoint.

Packaging now stops if a required cleanup safety check fails or does not run. New fixtures cover redirected folders, replaced scan roots and interrupted cleanup journals.

The Windows layout now shows a lock beside protected cleanup files. Review dialogs focus Cancel and return focus when dismissed. Keyboard focus on a disk chart updates the folder name, size and matching directory highlight.

Cleanup now protects temporary copies of database sidecars and browser profiles, including files with repeated .tmp or .temp extensions.

Large Files and Largest Folders now render rows as you scroll. Disk analysis can reuse completed directory listings even after the scan cache fills.

Cleanup Review and Recovery Planner now explain when a build, render, editing app, heavy disk traffic or missing activity data delays cleanup. Use Recheck activity to refresh the reading without rescanning the folder. File Explorer never closes an app for you.

Storage → Schedule can run read-only disk analysis every 24 hours or seven days while File Explorer is open. Choose an internal volume, quiet hours, a low-space alert threshold and when background work may start. Scheduling is off by default.

Storage → Recovery Planner puts verified copies first and explains what each file would take to check or replace. Savings are estimates. Select files yourself and preview the plan before confirming Trash.

Storage → Cloud filters file status by page, including reported pins and sync errors. Eligible local files can be reviewed in Finder or Windows Explorer. The provider handles any change to offline availability.

Storage → Migration creates a verified, uncompressed copy of one file or folder. Keep the original for an archive or separately approve moving it to Trash when eligible.

Storage → App Advisor compares three read-only profiles for disk analysis, search, photography and selected VS Code Local History values. Opening Storage leaves saved scan preferences unchanged.

Storage → Storage Growth shows daily, weekly and monthly scan snapshots, changes by category and a conditional estimate of when the volume may fill.

Storage → Maintenance opens system tools for reviewing updates, snapshots and backups. Recovery and hibernation remain guidance only. Cleanup skips recognized update stores, backup locations and sleep files.

Cleanup Review now identifies Steam shader caches with matching manifest names, likely game launcher installers, meeting recording folders and chat thumbnails. It warns when content may exist only on this device and keeps these results out of Trash plans.

Cleanup Review now highlights possible photo and video previews and caches. It warns about offline editing and keeps these folders out of cleanup plans and savings estimates.

Cleanup Review now flags likely developer folders and explains rebuild costs. It shows recent directory changes without opening the folders or counting them as recoverable space.

Storage → Uninstaller lists macOS applications and highlights possible support folders separately from personal files. Open Finder to review the selected app or use Installed apps on Windows. File Explorer leaves removal to you.

Duplicate Files explains when both files must be kept. Swapping sides or preferring a folder cannot use a recognized backup or dependency as a substitute for a working copy. Cleanup Review excludes those protected copies from estimated savings.

Cleanup Review now groups aged temporary files, archived logs, installers, downloads and browser cache entries. Recent temporary files, current logs and incomplete downloads are protected. Browser cache guidance is separate from privacy settings.

Cleanup Review reports each confirmed, blocked, uncertain and unattempted move. Cleanup History can restore files from the latest batch one at a time when the system provides a verified Trash location. Review the original destination before restoring.

Cleanup Review shows disk capacity and lets you open a category, filter by risk, age, size or path, and sort the entire result set. Choose a file name to inspect its evidence and recovery guidance. The selection footer keeps checked files across pages and filters.

Cleanup Review now offers Quick, Deep, Custom and Safe scans. You can pause, resume or cancel a scan and see elapsed time, category matches and skipped checks.

Cleanup Review explains why files match each category, what removal could affect and what recovery may require. All 13 categories still require manual review.

Cleanup Review disables selection when the folder lacks verified recoverable Trash support. Disk Analyzer and Cleanup Review discard cached listings after a change notification gap. Windows recognizes fixed NVMe and SATA devices when their storage descriptors are available.

Cleanup Review and Duplicate Files now withhold Trash for recognized databases, credentials, source files, backups, media and creative projects. If a file becomes busy or its ownership, location or permissions change after review, close the file and scan again. Ordinary Explorer commands are unchanged.

After Disk Analyzer finishes, [Cleanup Review](PHASE28_VALIDATION.md) can reuse unchanged directory listings for up to five minutes from scan start. It still checks the live files before offering actions.

Storage History on macOS marks both selected scans on the chart and in the list. Swap scans reverses the comparison. Hover over the chart or use the arrow keys to inspect saved sizes without changing the comparison.

Large Files and Largest Folders on macOS keep row actions visible in narrow windows. Secondary columns move beneath the name. Escape closes file details and returns focus to the source. Relative file sizes use the largest observation on the current page.

Disk Analyzer on macOS links pointer and keyboard highlights between the chart and directory list. The sunburst center shows the highlighted directory and its logical size. Treemap labels are larger in narrow windows.

Duplicate comparison on macOS keeps both files visible during swaps and preview changes. Trash review stays disabled until the new comparison is ready. The confirmation warns when the proposed copy was the suggested keeper.

On macOS, Command+X cuts selected files and folders in the file grid. Command+V in a destination grid opens the move review, matching Ctrl+X and Ctrl+V on Windows.

Cleanup Review on macOS distinguishes the previewed file, selected files and protected originals. The review dialog keeps confirmation controls visible while details scroll. Cancel and Escape return keyboard focus to the button that opened the dialog.

On macOS, System Actions, Storage Capabilities and cloud download confirmations keep their title and controls visible while details scroll. The storage dialog shows the available space reported by the provider. System Actions uses a fallback icon while the native icon loads.

On macOS, File Operations shows the selected filename when available and groups the ten actions in compact rows. The permanent deletion prompt stays visible in narrow windows. Conflict review now uses full-width inputs.

The macOS archive dialog keeps the destination and extraction actions in view at 640 × 480. Previewing a member outlines its row. Checking the box adds it to the extraction selection. Progress and cancellation share the action bar.

Quick Preview on macOS groups zoom and search in a single row when space permits. The Inspector shows the current file position. Wider previews display file properties in two columns.

On macOS, the image viewer now labels comparisons A and B. The title, filmstrip, photo details and rating controls follow the active image. The Info panel stays beside both images in compact windows.

macOS workspace panels now share spacing, separators and tinted surfaces. Search places its location picker beside the title on wide screens. Settings keeps slider values inline and avoids duplicate page headings. Activity uses labeled job states. The duplicate scanner uses contrasting text on its primary action in dark mode.

macOS controls now show native dropdown indicators, a tick for checked boxes, distinct keyboard focus in multi-selection, themed context menus and consistent search highlights. The file menu restores focus on Escape. Settings reset dialogs initially focus Cancel on macOS.

The macOS layout now includes an inset sidebar, quick view buttons, pane focus indicators, a horizontal Gallery strip, compact search controls, a horizontal Settings toolbar and six color choices with independent window tint.

The macOS folder toolbar now adapts to pane width. Thumbnail sizing moves to the footer. Sidebar and Inspector tints are lighter, column dividers are shorter and Appearance uses a single heading when opened directly.

macOS Appearance adds selectable window material previews and a saved Reduce motion setting. File rows, toolbar presses, panels and loading states now give visual feedback. System motion and transparency preferences take precedence.

## Phase 26 foundation · in progress

Liquid Glass now uses a translucent workspace background in soft white or charcoal with a subtle inner edge to distinguish content from the sidebar. System Monitor cards, charts and the file canvas remain opaque.

Phase 26.9.2 adds bounded macOS process CPU, resident RAM and disk read/write rate sampling, searchable/sortable process activity, conservative installed-app matching and on-demand app-specific process details. No process control is exposed. Windows process inventory reports unsupported.

Phase 26.9.1 adds read-only Applications inventory and on-demand logical bundle size on macOS, and native CPU / physical memory sampling with pause and clear unsupported states. No app removal or process control is included.

Search supports a current-folder, favorite, mounted-drive or custom multi-location scope, with a native folder browser, direct per-location result pages, and optional nonrecursive search. Search uses a single keyword field and readable file type, size and modified-date filters, with advanced index controls collapsed. File context actions use explicitly managed top-layer menus, icons and a visible footer entry point.

File operations now uses grouped icon actions, a viewport-bounded opaque modal, a separate danger treatment for permanent deletion, and a fixed review/cancellation footer. Existing file safety checks and host planning remain unchanged.

Storage detail views share themed panels, compact result tables, page-scoped file size charts, evidence and history surfaces. Duplicate detection is available inline with independent folder scope, and obsolete file evidence/actions are invalidated on filter or pagination changes. Storage Overview uses a single selected-mount capacity visualization, compact mount choices and collapsible technical mounts; observed file-type/modified-age distribution and cleanup review remain distinct. Explorer and Storage share identity-aware drive choices. Disk analysis selection is independent of folder navigation; mismatched or unverified mounts are guarded and prior scan roots remain visible. Workspace navigation is left-only (expanded sidebar or compact vertical rail); Storage adds direct Analysis, Files and Cleanup links. The retired top menu preference is ignored; location tabs and contextual application commands remain. Photography supports native mounted-drive navigation and refresh. Gallery view preference is separate from Explorer; grid/gallery thumbnail sizing is adjustable and persisted. Explorer, Gallery and Photography share format-aware thumbnail sizing and priority; content-only previews retain distinct type artwork on failure, with a bounded retry for local resource delivery. macOS short video frame fallback is implemented, with sandboxed video and browser qualification still open. The Explorer/Gallery Inspector retains offline file properties, displays cached image thumbnails and loads cancellable, selected-image capture metadata independently of previews. Image metadata groups and file location expand on demand; existing native system actions and review workflows remain available where permitted. Folder options and workspace layout menus use opaque top-layer popovers with viewport-aware positioning. Explorer/Gallery adds contextual actions for pointer and keyboard, preserves selected ranges on right-click, and bounds file-operation index enumeration; column reordering rejects unrelated drops. Archives uses a responsive bounded dialog with grouped fields and collapsed advanced limits. Photography has grouped keyboard shortcut keycaps. Settings and Storage share a validated exclusion editor; the sidebar lists actual mounted volumes and managed locations, including a collapsible system-mount group and refresh. Searchable production Settings groups real Explorer/Gallery, Photography, storage, layout and appearance preferences, exposes registered shortcuts and supports confirmed section resets. Existing folder overrides and preference formats remain intact. Resizable per-tab split panes preserve focus, independent locations and layout across workspace switches. Settings and Activity remove file navigation chrome; current-folder storage analysis uses the active pane native path. Settings adds four window material preferences, an independent Reduce transparency option and shared material/layer tokens. Existing glass and solid preferences remain compatible. Glass effects are constrained to chrome, with an opaque file canvas and an accessible solid fallback. See [validation and open gates](PHASE26_VALIDATION.md).

## 0.3.0 qualification · 2026-12-19

[Phase 25](PHASE25_VALIDATION.md) adds internal Mac packages, a Windows installer test workflow, release checks and guides. The sidebar keeps Settings visible at smaller heights. Production builds hide simulation and synthetic workspaces. Follow-up changes repair native favorite reordering, reverse keyboard navigation and narrow breadcrumbs. The desktop defers secondary workspaces and sleeps idle workers. Updated checks guard file identity at removal. Refresh or rebuild folder indexes after the search engine upgrade. Signed update support is opt-in and excluded from test builds. Release remains on hold.

## 0.3.0 · 2026-12-18

[Liquid Glass](design/desktop/README.md) adds native window materials, grouped folder navigation, floating address and search controls, and a blue selection accent. Main, new and restored windows share the same configuration. Solid backgrounds and reduced motion remain available.

## 0.2.6 · 2026-12-18

One view menu replaces the grid and details shortcut buttons alongside the old selector. Tabs and toolbar rows no longer have divider lines. Secondary buttons use a soft fill. Keyboard focus remains visible on the view, sort and drive menus.

## 0.2.5 · 2026-12-18

Storage views now share one menu in the page title. Cleanup uses a single filter row, a compact file list and one warning for files on the same page that share the same risk. Plan controls appear after selection. The final review and Trash confirmation remain unchanged.

## 0.2.4 · 2026-12-18

Folders now start plain. Existing symbols remain, and initials are optional. File icons use a single folded page with 21 different format symbols. The gallery keeps the selected file and Quick preview control above the grid, including at narrow widths.

## 0.2.3 · 2026-12-18

Added frosted glass to the sidebar, inspector and toolbars. Choose Solid in Settings → Appearance → Window style to restore opaque panels. Reduced transparency, higher contrast and forced colors automatically use solid surfaces when the webview reports these preferences.

## 0.2.2 · 2026-12-18

The [new palette](design/desktop/README.md) pairs white and graphite canvases with gold and cobalt folders. The desktop adds a compass launcher, three new local avatars, quick view buttons, a simpler grid and a larger folder preview.

## 0.2.1 · 2026-12-18

Added 16 distinct file illustrations, folder initials and eight more selectable folder symbols. Toolbar icons now distinguish the app menu from folder options, inspection from split view, and linked browsing from refresh.

## 0.2.0 · 2026-12-18

The [redesigned desktop interface](DESIGN_SYSTEM.md) adds local profiles, platform-specific folder artwork and customizable folder marks. Each pane has its own address and search field. The inspector follows the active pane, and file reviews name the operation before you confirm it.

> [Phase 24](PHASE24_VALIDATION.md) · 2026-12-18 · Removed unconditional navigation delay and discarded scan copies, revised snapshot accounting, reused row labels and applied job deltas. Filename indexes use verified trigrams. Refresh existing folder indexes to adopt the new format.

> [Phase 23](PHASE23_VALIDATION.md) · 2026-12-18 · Added verified shutdown snapshots, non-overwriting recovery, restart and journal notices, stronger mutation checks and native consent, archive and decoder validation, search repair, dependency patches and a license inventory.

> [Phase 22](PHASE22_VALIDATION.md) · 2026-12-15 · Added system actions, native menus and file shortcuts, Quick Look, Explorer preview handoff, Windows Search, drive notifications and long-path support. Separated recoverable removal from permanent deletion, added Shell receipt checks and blocked external drops.

> [Phase 21](PHASE21_VALIDATION.md) · 2026-12-14 · Added OS-managed cloud shortcuts, storage capabilities, sync and availability indicators, confirmed downloads and recovery from unavailable storage.

> [Phase 20](PHASE20_VALIDATION.md) · 2026-12-14 · Added archive browsing, static previews, checked or full extraction, creation, compression levels, ZIP and 7Z passwords, progress, cancellation, configurable limits and destination conflicts.

> [Phase 19](PHASE19_VALIDATION.md) · 2026-12-14 · Added a storage dashboard with scoped recommendations, verified duplicate keepers, age and category filters, cleanup plan previews, caution acknowledgment and Trash history.

> [Phase 18](PHASE18_VALIDATION.md) · 2026-12-14 · Added staged BLAKE3 duplicate detection, perceptual photo matching, filename and hard-link groups, keeper preferences, comparison previews, exclusions, cancellation, history and verified Trash.

> [Phase 17](PHASE17_VALIDATION.md) · 2026-12-14 · Added folder-scoped search, Spotlight candidates, a local Tantivy index, text opt-in, saved queries, progress, cancellation, incremental refresh and recovery. Benchmarked up to ten million synthetic records.

> [Phase 16](PHASE16_VALIDATION.md) · 2026-12-13 · Added parallel volume and folder analysis, allocation and clone accounting, configurable exclusions, age distribution, native reveal and scan comparison.

> [Phase 15](PHASE15_VALIDATION.md) · 2026-12-13 · Added Photography with RAW pairing, optional sensor decoding, contact sheets, batch ratings, flags, labels, collection rules, exposure filters, keyboard review and explicit XMP import and export.

> [Phase 14](PHASE14_VALIDATION.md) · 2026-12-13 · Added the read-only image workspace, tiled detail, adjacent prefetch, filmstrip, slideshow, synchronized comparison, camera metadata and histograms.

> [Phase 13](PHASE13_VALIDATION.md) · 2026-12-13 · Added Space preview, a live inspector, full screen, file and PDF navigation, text search, syntax highlighting, tables, archive listings and local media playback.

> [Phase 12](PHASE12_VALIDATION.md) · 2026-12-13 · Added native grid and gallery thumbnails, visible priority, cancellation, two cache tiers and scoped local image delivery.

> [Phase 11](PHASE11_VALIDATION.md) · 2026-12-12 · Added bounded native directory watches, reconciliation, derived-cache invalidation and drive-list refresh.

> [Phase 10](PHASE10_VALIDATION.md) · 2026-12-12 · Added planned file operations with staged verification, conflict resolution, progress controls, local journaling and validated restore receipts.

> 2026-12-11 — Phase 08: native navigation/history/favorites/drives/recents; virtualized list/details/grid/compact/column/gallery views; configurable metadata columns; global sorting/filtering/grouping; selection ranges/complements; visibility and folder preferences; request cancellation, stale-response rejection and snapshot release. Added 100k-entry regression and memory evidence. [Validation and limits](PHASE08_VALIDATION.md).

> 2026-12-10 — Phase 07.3 partial implementation: unified six-workspace shell, typed native browsing, bounded cooperative storage scan, shared sunburst/strip-treemap data, review references, workspace panel arrangements and dual-pane accessibility correction. Full phase acceptance remains open; see [report](PHASE073_VALIDATION.md).

Phase 06: implemented native desktop shell layout, tabs/navigation, panel resizing/collapse, shared commands/shortcuts, native/context menus, notifications, error/loading/empty/offline states, native volume summaries, persisted layout/geometry, orderly shutdown, typed IPC and background-job responsiveness probe.

> 2026-12-06 — Phase 05: versioned SQLite tables for all 15 collections, migration checksums, WAL/transactions/prepared batches, integrity/backup/recovery, bounded storage worker, memory and persistent caches, corruption recovery and benchmarks. [Validation](PHASE05_VALIDATION.md).

## 2026-12-03 — Phase 00

- Read repository AGENTS.md; preserved its engineering rules.
- Added product analysis, scoped and traceable requirements, technology evaluation, modular architecture, dependency/runtime diagrams, logical database and typed IPC specifications.
- Added security boundaries, resource/performance targets, platform matrix, test/Windows CI workflow specification, phased acceptance criteria and ADRs.
- Recorded risks and unverified assumptions. No application feature, build manifest, dependency installation or active CI configuration was added. Phase 01 has not started.

## Phase 00 verification

- Checked all 22 authored Markdown documents for titles, balanced code fences and existing local link targets: passed.
- Checked FR-01 through FR-17 and all 11 requested competitor names: present.
- Reviewed dependency direction, persistent/derived-state ownership, unsafe operation recovery, workload limits and roadmap traceability.
- Seven decision records and five Mermaid diagrams provided; diagram source reviewed, graphical rendering not tested.
- Runtime tests, Rust formatting/linting, TypeScript checks, frontend linting and benchmarks: not applicable to this documentation-only phase; no source/build manifests exist.
- macOS and Windows application compatibility: unverified. Native test and Windows CI workflow specifications are in TESTING.md; no CI run is claimed.
- Remaining work is explicit future qualification, including sandbox implementation, dependency/license pinning, hardware measurements and product usability testing. Phase 01 remains unstarted.

## 2026-12-04 — Phase 01 foundation

- Initialized a local Git repository, Cargo workspace and pnpm frontend workspace.
- Added the Tauri/React application, shared types/UI/compiler policy, validated configuration, centralized safe errors and structured Tracing.
- Added bounded admission policies, generated schema/type/runtime contracts, dependency boundary enforcement, test/benchmark infrastructure and cross-platform build scripts.
- Configured macOS ARM64/Intel and Windows x64 CI, optional Windows ARM64 CI, dependency audit workflow and update proposals.
- Passed local builds, native launch, Rust/frontend/E2E tests, formatting/lint and contract checks. See PHASE01_VALIDATION.md for measured evidence and remaining qualification.
- Produced a local macOS app bundle for visual inspection. No file browsing, file mutation, search or preview features were implemented; Phase 02 remains unstarted.

## Phase 02 — Platform abstraction layer

Added lossless native path values, six capability ports, typed errors, macOS and Windows adapters, deterministic mock providers, native capability probes, path/link/failure tests and local metadata benchmarks. Tauri registers the target provider without adding filesystem IPC. Added native probe CI steps and platform architecture/validation documentation. Windows runtime qualification remains pending; no next phase was started.

## Phase 03 — Filesystem engine

Added native no-follow metadata and lazy directory adapters; bounded blocking workers, cancellation/backpressure, partial-error reporting, immutable sorted snapshots, cursor pages, configurable filters, native identity and filesystem-boundary observations. Added complete synthetic corpus generation, permission/link/path/sparse fixtures, repeated-scan memory checks and measured cold-process/warm benchmarks. No recursive directory totals, unrestricted filesystem IPC or mutation features were added.

## Phase 04 — Background Job Management

- Added a centralized Rust executor with eleven workload kinds, interactive priority, resource classes, bounded admission/history/events, cancellation, cooperative pause, retries, dependencies and deduplication.
- Connected the desktop directory engine to shared execution and wired application shutdown.
- Generated a typed task-manager status/control contract with lifecycle event recovery and lossless counters.
- Added concurrency, saturation, failure, shutdown, resource and contract regressions plus executor overhead measurement. See [validation](PHASE04_VALIDATION.md).

## Phase 07 — 2026-12-07

Added desktop semantic tokens, reusable UI components, light/dark/system preferences, compact/comfortable density, keyboard/accessibility behaviors and development gallery. Integrated shared shell controls and added cross-engine interaction/screenshot tests plus Windows renderer CI. See PHASE07_VALIDATION.md for verified evidence and remaining qualification.

## Phase 09 — Tabs, windows and workspaces

Added tab management, native multiwindow browsing, synchronized and independent split panes, named workspace snapshots and automatic session recovery. See [validation and limits](PHASE09_VALIDATION.md).

Named layouts now save asynchronously and update across open windows. Tab changes publish a consistent filter, active index and pane snapshot. Navigation preserves resolved native paths in back and forward history, and the tab strip scrolls to the active tab.
