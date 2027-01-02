# File Explorer

> [Phase 29 · System Activity](docs/PHASE29_VALIDATION.md) opens Overview, Applications, Processes, History, Startup Items, Diagnostics and Task Activity. Select the pulse icon in the compact sidebar to return to your last tab. Overview links CPU, memory and thermal observations to their details. Open CPU details to compare user and system time and inspect a logical CPU’s history. In Physical RAM, select a counter to chart its history. Open Memory details to check pressure and swap when available. Use Disk activity to compare read and write rates or select a mounted volume for its last reported capacity. Switch network rates between bytes and bits per second or expand Power and thermal history to review recent readings. Expand a ranked app to see its matched processes. In Applications, choose **Check activity**, then expand an app to see its helpers. Select the app and open **How totals work** in Activity to check which readings contribute. On macOS, Applications and matching process details show native app icons when available. In Processes, select a heading to sort, choose **Columns** to customize the table and filter by status or safety reason. Use the arrow keys on a process name and press Enter to inspect it.

> Press **Command+Shift+A** on macOS or **Ctrl+Shift+A** on Windows to focus the last System Activity tab. Use Left and Right to switch tabs. See [keyboard shortcuts](docs/release/SHORTCUTS.md) for filtering, sampling and inspecting a process.

> [Process safety checks](docs/PHASE29_VALIDATION.md#sa-34--safety-testing) run with `pnpm activity:audit`. Hiding the window ends a Force Quit offer, including one that arrives after the window returns.

> After `pnpm desktop:build`, run `pnpm activity:smoke` to [check all seven System Activity views](docs/PHASE29_VALIDATION.md#sa-33--functional-testing) in a temporary desktop profile. The check previews diagnostic and history exports without copying them.

> Run `pnpm activity:bench` to measure System Activity rankings and process sorting on synthetic data. See the [performance guide](docs/release/PERFORMANCE.md#system-activity-measurements) for native CPU, memory and scrolling checks.

> [System Activity status messages](docs/release/USER_GUIDE.md#understand-system-activity-results) distinguish empty results, filters, incomplete inventories and denied access. If a process sample fails, the list and actions return after a successful sample.

> **Settings → System Activity** saves the sampling interval, optional background readings, task notifications and history limit. On macOS, choose **Activity** in Settings. Process safety checks stay enabled.

> **System Activity → History** keeps the latest 500 recorded events locally by default. Search by action or outcome, filter the list and choose **Export matches** to preview and copy JSON or CSV.

> **System Activity → Overview** shows recommendations after repeated high CPU, memory pressure, swap usage, thermal pressure or low available space. Each link takes you to the readings behind it.

> In **System Activity → Diagnostics**, choose **Capture snapshot** for a one-time reading. Select a process to inspect its parent and children or check eligible open files. **Export redacted JSON** previews the metrics you can copy to the clipboard.

> Open **System Activity → Startup Items** to review local launch definitions. Use **Open system settings** to manage login and background activity. Enabled and running states are unavailable in this read-only inventory.

> In **Processes**, filter by **Photo and video apps** to see supported editors and helpers. **Applications → Check activity** shows the write rate for a selected app. Possible catalog updates, exports, scratch activity and renders are labeled **Inferred**. Check progress in the editor before closing it.

> Open **Task Activity** for File Explorer’s current and recently finished jobs. Search by task, name or ID. Use **Pause**, **Resume** or **Cancel** where supported. The background tasks button in the status bar opens a compact view with the same controls. Folder scans, storage scans, thumbnails and previews take turns on the same volume.

> When tasks are active, Quit and closing the last window offer **Wait for tasks to finish**, **Cancel tasks and quit safely** and **Continue working**. Escape keeps the app open. Resume paused tasks before waiting.

> After an interrupted transfer, open **File operations → Operation journal**. Items needing review appear first. Keep the original and any hidden copies until you verify the destination. Opening the journal never retries a write.

> Right-click a process or press **Shift+F10** on its name to inspect it, reveal its matched application in Finder, copy its PID or take a fresh activity sample. The **Actions** button opens the same menu for the inspected process. **Sample now** keeps a paused monitor paused.

> Choose **Protected processes** in the safety filter to see recognized system, critical and security processes. The **Safety** and **Files** tabs explain why controls and file inspection are locked. There is no override.

> **Quit…** opens a native review for supported macOS applications. The initial list covers the main Google Chrome, Firefox and Notion apps installed directly in `/Applications`. Save your work first. Cancel is the default. File Explorer watches for exit for five seconds. It never escalates automatically. If a separate **Force Quit…** review becomes available, check for a save prompt first. Force quitting may lose work or damage files. For a normal quit followed by reopening, choose **Restart…** instead. File Explorer requires separate approval and verified exit. The app may stay closed if the installation changes or approval expires. Documents may not reopen.

> Process details opens on **Overview**. Choose **Resources** for CPU, resident RAM and disk history. On macOS, use **Files** and **Check open files** to inspect regular files for an eligible process owned by your account. **Safety** shows whether quit review is available and why unsaved work remains unknown.

> [Phase 28 Mac package checks](docs/PHASE28_VALIDATION.md#2826--release-validation) · [Phase 25 release decision](docs/PHASE25_VALIDATION.md) · **0.3.0 is an internal test candidate. Public release is on hold.** [Install and troubleshoot](docs/release/INSTALLATION.md) · [User guide](docs/release/USER_GUIDE.md) · [Shortcuts](docs/release/SHORTCUTS.md)

> [Phase 24 performance audit](docs/PHASE24_VALIDATION.md) · After upgrading, refresh existing folder indexes to use the new filename search format. Direct search remains available.

> After an unexpected exit, check **File operations → Operation journal** before retrying a transfer. [Phase 23 recovery guide and security review](docs/PHASE23_VALIDATION.md) covers backup restoration, diagnostic notices and outstanding release checks.

> Select a resident file in Explorer and choose **System actions** for Finder or Explorer, the default app, native preview options and permissions. See the [Phase 22 shortcut guide and test record](docs/PHASE22_VALIDATION.md) for platform differences and the `pnpm native:validate` desktop checks.

> Choose **Mounted drives** in Explorer for disks, shares and cloud providers. Select an online-only file and choose **Download…** to review it before downloading. [Phase 21 guide and validation](docs/PHASE21_VALIDATION.md).

> Select a ZIP, TAR, TAR.GZ, GZIP or 7Z file in Explorer and choose **Archives** to browse, preview or extract. Select files and folders to create an archive. [Phase 20 guide, limits and results](docs/PHASE20_VALIDATION.md).

> Open **Storage → Storage Overview** and choose **Scan for cleanup**. Review exact copies, filter by age or category, and preview an explicit selection before moving files to Trash. [Phase 19 guide and results](docs/PHASE19_VALIDATION.md).

> Open **Duplicates** to compare copies in the current folder, review similar photographs and distinguish filename conflicts from hard links. Only a confirmed, revalidated exact copy can move to Trash. [Phase 18 guide and results](docs/PHASE18_VALIDATION.md).

> Open **Search** in a folder and try `name:holiday ext:raf`. Use **Index settings and search syntax** to build a local index or enable document text. See the [Phase 17 guide and benchmarks](docs/PHASE17_VALIDATION.md).

> Open **Storage** to analyze a mounted volume or the current folder, drill into the charts and compare saved scans. See the [Phase 16 guide and benchmark results](docs/PHASE16_VALIDATION.md).

> Open **Photography** for the [Phase 15 workspace](docs/PHASE15_VALIDATION.md). Pair RAW and JPEG files, filter the contact sheet, press **F** for full screen, rate with **0–5** and flag with **P**, **X** or **U**. Marks stay local unless you explicitly export an XMP sidecar.

> Select a photo and press **Space** for the [Phase 14 image viewer](docs/PHASE14_VALIDATION.md). Press **1** for actual size, **C** to compare, **I** for metadata and histograms, or **F** for full screen.

> Select a file and press **Space** for quick preview. Use the inspector, full screen, search, zoom and playback controls. See [Phase 13 formats and limitations](docs/PHASE13_VALIDATION.md).

> Native Grid and Gallery now load thumbnails as files enter view. See [Phase 12 support and benchmarks](docs/PHASE12_VALIDATION.md).

> [Phase 11](docs/PHASE11_VALIDATION.md) · Open native directories now refresh after external edits. The drive list follows mount changes.

> Phase 10 adds **File operations** to native directories, including reviewed transfers, Trash, explicit permanent deletion and a local journal. See [usage, recovery and validation limits](docs/PHASE10_VALIDATION.md).

> Phase 08 adds the native core explorer: cancellable navigation, continuous virtualized paging, six views and saved folder preferences. See [implementation, measurements and qualification limits](docs/PHASE08_VALIDATION.md).

A local-first desktop file explorer and storage management application for macOS and Windows 11, built with **Rust, Tauri 2, React, and TypeScript**.

Browse real files, arrange your workspace, inspect directory storage usage, and collect items for review without moving or deleting them.

> **Earlier milestone:** Phase 07.3 is partially implemented. Native browsing and bounded storage analysis are connected; professional media workflows, advanced file operations, and native visual acceptance remain in progress. See the [implementation and validation report](docs/PHASE073_VALIDATION.md) for the complete inventory and limitations. Windows runtime qualification remains pending.

## Screenshots

These screenshots show the application’s shared UI in a browser with **test-only file and storage data**. They are not native Tauri captures; native screenshot capture was unavailable in the validation environment.

### Explorer — light theme

Compact details view with workspace navigation, tabs, sidebar, and metadata inspector.

![Explorer details view in the light theme using test data](docs/design/phase073/browser-fixture-explorer-light.png)

### Grid browsing — dark theme

Virtualized file grid with adjustable tile size and a shared inspector.

![Explorer grid view in the dark theme using test data](docs/design/phase073/browser-fixture-grid-dark.png)

### Storage analyzer — dark theme

Hierarchical sunburst with directory drill-down, a size legend, and review-queue actions.

![Storage sunburst in the dark theme using test data](docs/design/phase073/browser-fixture-storage-dark.png)

### Workspace layouts — light theme

Save named panel arrangements or apply a preset. These presets configure existing panels; they do not add media decoders or indexed search.

![Workspace layout controls with browser test data](docs/design/phase073/browser-fixture-layouts-light.png)

## Implemented capabilities

- Shared navigation for Explorer, Gallery, Storage, Search, Activity, and Settings.
- Real filesystem browsing with lossless native paths, bounded pages, list/details/grid views, sorting, filename filtering, keyboard selection, and dual panes.
- Tabs, navigation history, resizable panels, workspace panel preferences, and persistent light/dark appearance and density.
- Up to 20 named panel layouts, six layout presets, per-workspace dual-pane preference, and reversible content maximization.
- Background Rust storage scans with explicit limits, partial-result reporting, conservative exclusions, sunburst visualization, a proportional treemap, categories, and largest-directory ranking.
- Native volume capacity and filesystem details; paged large-file lists and heatmaps; evidence-based inactivity and Downloads filters.
- SQLite scan-summary history with the latest 100 completed scans and per-root timelines.
- Persistent review references that do not move or delete source files.
- Shared background job scheduling, cancellation, native platform adapters, SQLite persistence, and bounded cache infrastructure.
- Rust-generated TypeScript IPC contracts and runtime response validation.

Gallery filters media filenames within a directory page. Search supports direct, native and local indexed providers for one selected folder tree at a time.

## Development

Use the pinned Node.js 24, pnpm, and Rust toolchains described in the [development guide](docs/DEVELOPMENT.md). Native builds require the platform SDK and Tauri prerequisites for your operating system.

```sh
git clone https://github.com/HoangLT-lucky/File-Explorer.git
cd File-Explorer
pnpm install --frozen-lockfile
pnpm env:check
pnpm dev
```

Useful commands:

```sh
pnpm check          # TypeScript, lint, formatting, tests, contracts, boundaries
pnpm rust:test      # Rust unit and integration tests
pnpm rust:lint      # Rust linting
pnpm test:e2e       # Chromium and WebKit regression tests
pnpm build         # Production frontend build
pnpm desktop:build # Native Tauri build
```

Build the frontend before running Rust checks that embed frontend assets. Do not rebuild the frontend concurrently with those Rust checks.

## Validation

The latest recorded Phase 07.3 checks passed **80 Rust tests**, **19 frontend tests**, and **60 Chromium/WebKit checks**, along with the frontend build and native macOS ARM64 startup/responsiveness smoke test. Browser transport fixtures do not replace native end-to-end testing.

Native screenshots, Windows 11 runtime validation, screen-reader qualification, and the remaining feature acceptance gates are still open. Read the [validation evidence and remaining roadmap](docs/PHASE073_VALIDATION.md) before treating the application as production-ready.

## Architecture and documentation

The application keeps filesystem and performance-sensitive work in Rust. React presents bounded data through typed Tauri IPC, while platform-specific behavior stays behind native adapters.

- [Engineering rules](AGENTS.md)
- [Architecture](docs/ARCHITECTURE.md) and [architecture decisions](docs/adr/README.md)
- [Requirements](docs/REQUIREMENTS.md) and [roadmap](docs/ROADMAP.md)
- [Filesystem engine](docs/FILESYSTEM_ENGINE.md) and [platform layer](docs/PLATFORM_LAYER.md)
- [Background jobs](docs/BACKGROUND_JOBS.md)
- [IPC contracts](docs/IPC_CONTRACTS.md) and [database/cache design](docs/DATABASE_SCHEMA.md)
- [Design system](docs/DESIGN_SYSTEM.md)
- [Testing](docs/TESTING.md), [performance](docs/PERFORMANCE.md), and [platform compatibility](docs/PLATFORM_COMPATIBILITY.md)
- [Security](docs/SECURITY.md), [known limitations](docs/KNOWN_ISSUES.md), and [change log](docs/CHANGELOG.md)

## Project UI/UX skills

[Stageshow](.agents/skills/stageshow/SKILL.md) is available for product UI illustrations, mockups, cursor walkthroughs and motion studies. It includes its own React/CSS kit, references, examples and verification tools. Invoke `$stageshow` for a matching task; use its guidance when planning applicable UI/UX behavior.

The skill is vendored in Codex's project discovery directory, `.agents/skills`, with its license and asset notices intact. See [source revision and maintenance](.agents/skills/README.md). Its independent example project is excluded from the explorer's lint/format checks and is not part of the desktop bundle.

## Phase 09 — Tabs, windows and workspaces

Use the tab context menu to duplicate, reopen or transfer tabs. Dual pane supports horizontal and vertical splits and optional synchronized navigation. See [validation and limits](docs/PHASE09_VALIDATION.md).
