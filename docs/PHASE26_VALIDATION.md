# Phase 26 — Desktop UI/UX modernization and quality assurance

Status: **in progress; foundational visual acceptance is open**. Baseline: commit
`e512765` (Phase 25 checkpoint, 2026-12-19). This phase supersedes the
numbering of the supplied modernization brief, not the existing Phase 17 Search and Indexing.
No Phase 25 source changes were discarded. No remote push or publication is implied.

## 26.0 — Audit and reference analysis

### Architecture inventory

| Layer        | Existing implementation                                                                       | Preserve                                                                 |
| ------------ | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Desktop host | Tauri 2, native window decorations and platform-specific window effects                       | Native menus, capabilities and window lifecycle                          |
| Presentation | React 19, TypeScript, Vite; `App.tsx`, feature workspaces                                     | Existing framework and safe command routing                              |
| State        | ShellController, external-store subscription, session serialization, local stored preferences | Independent tab/pane navigation and native snapshots                     |
| Components   | `packages/ui` tokens, Button, IconButton, Menu, Dialog, virtual grid, controls                | Extend this library rather than introduce another UI stack               |
| Rust         | Domain, application, infrastructure, platform and Tauri adapter crates                        | Typed IPC, job scheduling, path identity, deletion plans and permissions |
| Testing      | Vitest, Playwright Chromium/WebKit, Rust tests, native smoke and benchmarks                   | Explicitly separate fixture, native runtime and cross-OS evidence        |

### Baseline evidence

Launched the bundled macOS File Explorer 0.3.0 application from
`target/release/bundle/macos/File Explorer.app` and inspected its native
accessibility tree and screenshots for the restored Explorer gallery mode,
Settings and Storage Overview. No cleanup scan or filesystem mutation was
performed. The screen captures remain in the task interaction; they contain
real local filenames and are not committed. Existing fixture comparisons under
[design/desktop](design/desktop/README.md) are not native screenshots.
The Phase 25 [validation](PHASE25_VALIDATION.md) is historical evidence, not a
fresh result for Phase 26.

| Area                               | Observed finding / source-based risk                                                                                                                                              | Proposed change                                                                                                                                                                       | Severity / evidence                          |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Explorer / Gallery                 | Native gallery uses large empty canvas around small preview and repeated file toolbars. Video tiles use file icons rather than thumbnails in inspected folder.                    | Adaptive preview/filmstrip, better fallback states, density and view-mode controls. Preserve virtualization and independent panes.                                                    | P2, native                                   |
| Sidebar                            | Workspace navigation, Favorites, Drives, Tools are distinct; decorative local avatar is prominent although no account is required.                                                | Retain optional profile preference, make it subordinate to navigation, no new identity model.                                                                                         | P3, native                                   |
| Settings                           | Native settings inherits folder tab, address and file search; horizontal headings/controls collide visually. No searchable category navigator.                                    | Dedicated settings context, searchable navigation and aligned rows of real persisted controls.                                                                                        | P2, native                                   |
| Storage Overview                   | Multiple APFS system mounts show the same capacity, each with full-width bars and repeated actions. Existing caveat warns against aggregation but is below the repeated sections. | One selected volume capacity summary, explicit shared-container scope, expandable technical mounts, concise recommendations. Never sum shared capacities or invent reclaimable bytes. | P1, native                                   |
| Storage detail                     | Separate view menu and folder-to-review scope; native scan routes already exist.                                                                                                  | Shared scope selector and actionable detail pages, retain chart drill-down and history.                                                                                               | P2, source review; native drill-down pending |
| Applications / System Monitor      | Monitoring module exists; these experiences are not exposed as distinct first-class workspaces in the inspected navigation.                                                       | Audit existing routes and supported native metrics before surfacing them; no simulated metrics in production.                                                                         | P2, native navigation/source                 |
| Menus / dialogs                    | Shared base primitives exist but multiple feature-specific styles and command routes remain.                                                                                      | One command registry, logical groups, icon alignment, shortcut labels, focus restoration.                                                                                             | P2, source; exhaustive native audit pending  |
| Search / Duplicates / Review Queue | Existing workspaces and safe plan contracts, not freshly traversed in native audit.                                                                                               | Regression-check every action, selection and failure state before adapting shell.                                                                                                     | Open                                         |
| Accessibility                      | Native names for major navigation, tabs and controls were exposed. Full screen-reader, scaling and keyboard walkthrough not performed.                                            | VoiceOver and Narrator checks, minimum contrast, reduced effects, keyboard-only tests.                                                                                                | Open                                         |
| Performance                        | Phase 25 reports variable folder latency and idle CPU; no new timing qualification yet.                                                                                           | Compare isolated identical fixtures before/after; don't infer performance from styling.                                                                                               | Open                                         |

### Reference interpretation and resource review

The supplied desktop file browser images prioritize a quiet list/grid, independent
panes, metadata inspector, short toolbar and compact tabs. Borrow those functional
patterns, not identical branded appearance or layouts. The storage reference makes
capacity and review effort clear; its classifications must not be applied to files
without evidence. The dashboard and mobile glass examples demonstrate surface
hierarchy, not a desktop layout. The main file canvas must stay opaque. The Adobe
Bridge reference is for media workflow only: metadata, comparison, filmstrip,
ratings and RAW preview.

All eight requested Setproduct URLs resolved during the web review. They are
reference material, not imported assets:

| Resource                                                                                    | Design decision / licensing disposition                                                                                                               |
| ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Glassmorphism guide](https://www.setproduct.com/blog/glassmorphism-design-guide)           | Dense tint, contrast on worst-case backdrop, opaque fallback. Existing platform effects and CSS are preferable to per-row blur.                       |
| [Toast design](https://www.setproduct.com/blog/toast-ui-design)                             | Review timing/stacking; critical errors need durable operation details. No code imported.                                                             |
| [Tabs, segments, chips](https://www.setproduct.com/blog/tabs-vs-segmented-control-vs-chips) | Persistent tabs are navigation; segments choose one mode; chips remove filters. No code imported.                                                     |
| [Badges](https://www.setproduct.com/blog/badge-ui-design)                                   | Concise, passive, text-labeled status. Do not turn a badge into a filter.                                                                             |
| [Avatars](https://www.setproduct.com/blog/avatar-ui-design)                                 | Use identity only where relevant; preserve initials fallback.                                                                                         |
| [Liquid Glass UI](https://www.setproduct.com/freebies/liquid-glass-ui)                      | WebGL reference; no dependency imported. Exact upstream source license and native renderer resource cost not qualified.                               |
| [Icon design skill](https://www.setproduct.com/freebies/icon-design-skill)                  | Page identifies MIT skill license, with separately licensed reused icons. Retain existing registry and attribution; no skill or icons imported.       |
| [React UseAnimations](https://www.setproduct.com/freebies/react-useanimations)              | Page identifies MIT license; React is compatible in principle, but no package imported or native performance validated. Prefer short CSS transitions. |

No new dependency, artwork, script or license obligation was introduced.

## 26.1 — Design system foundation (started, not accepted)

The design system adds `SegmentedControl`, `FilterChip`, and `StatusBadge`
in `packages/ui/src/choices.tsx`, exports them through the existing UI package,
and introduces semantic status, easing and shape tokens. Their semantics differ:
native radio group for view selection; labeled remove button for an active filter;
passive text for status. The specimens live in the existing development-only
preview (Additional actions → Interaction specimens); they are not sample
production data. Component tests cover checked/disabled choices, removal and
status semantics. A Playwright test is added for keyboard behavior and screenshots.
The badge foreground blends its semantic tone toward primary text; arithmetic
using the current solid light and dark sRGB token values gives a minimum
contrast of approximately 5.46:1 across the five tones. This is not a rendered
contrast or glass-backdrop audit.

Semantic material and layer tokens have now been introduced. Remaining foundation
work includes overlay review, component states (including loading/error) and a visual review of
every primitive in light/dark, compact/comfortable, forced colors and reduced motion.
Do not migrate all workspaces before this gate.

## 26.2 — Window material controller (started, not accepted)

The existing Settings → Appearance preference now supports System default,
Solid, Frosted Glass and Liquid Glass-inspired. Legacy `glass` and `solid`
stored values remain valid, and the default for a new profile is unchanged.
The separate Reduce transparency preference preserves the chosen style while
forcing opaque rendering. Reported forced colors, higher contrast or reduced
transparency and unsupported renderer effects also force solid rendering.
System default resolves to glass-inspired on macOS, frosted on Windows and
solid on other platforms; it is not an OS-native material selector.

Semantic chrome, blur, radius, depth and layer tokens live in the shared UI
package. Blur is limited to structural panels; file canvases remain opaque.
The new controls use the same shared Select and Checkbox primitives as the
rest of the appearance UI, with aligned rows and a fallback status message.
The existing Tauri host window effect is unchanged. This is a renderer-level
material treatment, not a recreation of Apple’s proprietary Liquid Glass.

## 26.3 — Desktop shell (started, not accepted)

The existing renderer and ShellController remain authoritative. Two optional
session fields store each tab's first-pane percentage (25–75, defaults to 50)
and focused pane (0/1, defaults to the first pane). No IPC schema or database
migration is needed; invalid values are rejected by the existing session
validator. Duplicate, reopen, move and named layout snapshots carry these fields
with the tab; older snapshots remain valid.

The shared SplitPanes component provides a pointer separator, focusable
arrow-key adjustment in five-percentage-point steps, Home/End bounds and
double-click reset. At a content width below 645 logical pixels the effective
orientation stacks vertically without overwriting the chosen orientation.
Short stacked windows scroll to preserve a minimum 200px pane height. The
layout and separator accessibility orientation use the same width measurement.

Automatic workspace switches restore only the saved sidebar/inspector
arrangement; they no longer close, reconfigure or replace the active tab's
split. Explicit named layouts retain their existing full-session semantics.
Settings and Activity use a workspace title instead of file tabs and the
folder toolbar; Storage and Duplicates retain location tabs but remove the
irrelevant folder toolbar. Search keeps its query field and its own scope
heading. The inspector toggle appears where the inspector is available.

Storage's current-folder scan now receives the current pane's resolved native
path in the tab session, rather than a shared last-inspected path. Unresolved
paths disable that action. Existing Rust permission and operation checks,
Trash behavior and system-file protections are unchanged.

## Sequential acceptance gates

| Gate  | Scope                       | Minimum acceptance before moving on                                                                                            | State       |
| ----- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| 26.0  | Native UI audit             | All workspace screenshots, control inventory, baseline limitations, before/after priorities                                    | In progress |
| 26.1  | Unified design system       | Shared primitives + semantic tokens; visual and keyboard matrix; component gallery; no duplicate library                       | Started     |
| 26.2  | Window materials            | Solid/frosted/liquid-inspired/system; OS fallback, contrast, reduced transparency/motion, opaque file canvas                   | Started     |
| 26.3  | Shell                       | Single reusable shell, independent panes/tabs, resize, layouts, focus and persistence                                          | Started     |
| 26.4  | Settings                    | Dedicated searchable desktop settings, real persisted controls, schema migrations, reset semantics                             | Started     |
| 26.5  | Top menu                    | Superseded by user-requested left-only navigation in 26.8                                                                      | Superseded  |
| 26.6  | Disk selection              | Existing volume inventory, stable IDs, independent scopes, disconnect cancellation and stale result labeling                   | Started     |
| 26.7  | Storage                     | One summary + primary distribution, interactive charts, explicit accounting; no double counting                                | Started     |
| 26.8  | Explorer/Gallery            | Existing views, RAW/video supported previews, independent panes, filters, metadata and keyboard interaction                    | Started     |
| 26.9  | Applications/System Monitor | Actual data, clear RAM vs disk distinction, supported resource metrics, shared app identity                                    | Open        |
| 26.10 | Commands/icons              | Shared command registry; context relevance, icon consistency and shortcut/focus tests                                          | Open        |
| 26.11 | File management             | Reuse Rust planning/revalidation, native Trash by default, no forced deletion of protected objects, isolated destructive tests | Open        |
| 26.12 | Motion/notifications        | Central timing, reduced motion, grouped results, persistent critical failures and job status                                   | Open        |
| 26.13 | Accessibility/performance   | Measured benchmarks and native screen-reader/scaling matrix on macOS and Windows                                               | Open        |
| 26.14 | Automated final audit       | All controls, layouts, themes, scopes, failure cases; remediate and rerun; before/after evidence                               | Open        |

### Automated visual and functional matrix

Use deterministic disposable fixtures, not user files. For each workspace,
view, dialog and context menu, test:

- 640×480, 1024×768, 1440×900 and native high-DPI/maximized; check overflow,
  clipping, focus obstruction, tab and pane resizing, no inadvertent layout shift.
- Light/dark/system × solid/frosted/liquid/system × compact/comfortable;
  reduced motion and reduced transparency; test high contrast independently.
- Keyboard-only navigation, all visible actions, disabled reasons, shortcuts,
  modal focus return and menu Escape/outside dismissal; test screen readers natively.
- Empty/loading/error/permission-denied/disconnected states; verify no stale
  data presented as current, no automatic broad scans and cancel affected jobs.
- Compare charts and legends against a known accounting oracle, including
  hard links, shared volumes, inaccessible files and unknown sizes.
- File mutations only in disposable temporary directories/volumes. Confirm
  plan identity, native Trash, failure reporting and undo where available.
  Protected system paths must never expose force deletion.
- Browser screenshots are renderer regression evidence, never Windows/macOS
  native material qualification. Store non-personal captures in artifacts/phase26
  and review screenshots, not merely pixel diffs.
- Compare cold/warm startup, idle CPU/RSS, scroll frame times, resize, preview
  latency and chart/job responsiveness on identical hardware/data. Record
  medians and p95, not unsupported 60 FPS claims.

## Initial foundation checks, 2026-12-19

- TypeScript typecheck: passed after the primitive changes.
- Targeted ESLint: passed.
- Vite production renderer build: passed (no new native bundle built).
- Full Vitest: 22 files, 69 tests passed (including two new tests).
- Actual macOS baseline: launch and three native workspace inspections succeeded.
- New Playwright browser visual/keyboard test: **not executed**. The shell
  refused Vite's localhost listener (EPERM on port 1420); normal pnpm entry
  point also unavailable in the execution PATH, with Corepack cache write denied.
- No new native binary or Windows runtime was qualified. No new Rust source
  changes. Full Rust validation, native before/after, screen-reader checks,
  benchmarks and remaining workspace screenshots are still open.

## Material checkpoint, 2026-12-19

- Full Vitest: 23 files, 73 tests passed. TypeScript, full ESLint, changed-file
  Prettier, Rust formatting, generated IPC contracts and Cargo dependency
  boundaries passed. Production renderer build passed.

- Native Apple Silicon release compilation succeeded offline. An ad-hoc signed
  separate preview bundle launched through actual macOS UI automation; the
  original installed/bundled app was not replaced. The updated release rebuilt
  successfully and signature verification passed.
- In native Settings, confirmed all four material choices and toggled Reduce
  transparency on/off, including keyboard selection. Restored the original
  Solid preference and disabled Reduce transparency. No file operations.
- Native inspection revealed crowded appearance controls; the shared aligned
  rows were visually confirmed in the rebuilt native preview. Confirmed the
  new Reduce transparency fallback message in its accessibility tree. This
  is not a full Settings redesign.
- Direct command-line smoke runner did not reach readiness in 30 seconds
  (LaunchServices error -50 and connection-invalid messages). Native UI launch
  and command-line smoke are separate evidence; do not mark smoke as passed.
- The local TCP listener restriction remains; browser visual regression tests
  are not executed here. Full light/dark/density/high-contrast visual matrix,
  native Windows effects, screen-reader and performance qualification are open.

Next: finish 26.0 inventory and captures and 26.1–26.2 visual acceptance, then
progress through the remaining sequential gates. Do not treat the entire
Phase 26 as complete.

## Shell checkpoint, 2026-12-19

- Rechecked local listener after the user granted app permission. The command
  sandbox still returns EPERM for a TCP listener on 127.0.0.1, independent of
  native app accessibility permission. Playwright remains blocked.
- Added component/session coverage for both separator axes, bounded keyboard
  resizing, reset, legacy session compatibility, per-tab independence, restored
  checkpoint state, workspace switching and current-folder storage targeting.
- Added browser regression specification for tab/workspace changes and narrow
  effective orientation. It has not been executed in this environment.
- Phase 26.0–26.2 visual acceptance is still open; this incremental shell work
  does not migrate or redesign every workspace. Full native Windows and
  narrow-window, pointer, screen-reader and performance matrices remain open.

- Full renderer suite: 24 files and 78 tests passed. TypeScript, ESLint, Rust
  formatting, Clippy with warnings denied, generated contracts and Cargo
  boundaries passed. Production renderer and offline macOS ARM64 release
  compilation passed; the separate preview bundle was ad-hoc signed and
  signature verification passed.
- Native macOS UI: created one temporary tab and navigated to distinct
  disposable Left and Right folders; saw alpha.txt and beta.txt in their
  respective panes. Keyboard divider changed 50→55%; Settings hid the file
  tabs/toolbar, and Explorer restored 55% and secondary focus. Explicit top
  and bottom orientation retained the paths and Down changed 55→60%.
  Switching to the original tab showed single-pane mode; returning restored
  stacked mode, 60%, secondary focus and both paths. Reviewed the side-by-side
  screenshot. Closed only the test tab; original tab and theme were preserved.
- Automated native smoke retry timed out after 30 seconds (LaunchServices -50,
  invalid connections); the actual macOS interactive preview connected.
- Full Rust tests failed in the two isolated image-helper unit tests
  `decoded_bitmaps_match_at_different_resolutions_but_not_reversed_gradients`
  and `camera_and_tags_from_isolated_helper`. The Phase 24 validation recorded
  decoder failures under an outer sandbox; the present failures are consistent
  with that limitation, but no native rerun of the isolated test harness was
  qualified here. The partial rerun excluding these two tests then failed
  `viewer_reports_dimensions_and_histogram_and_clips_edges_without_writes`
  and `raw_containers_extract_only_bounded_embedded_jpegs` in image_worker.
  No helper security restrictions were weakened. The complete Rust suite is
  not considered passed.
- Separate core-workspace Rust run (excluding the desktop crate) passed
  preceding application, domain, infrastructure and platform unit/fixture
  suites, then failed `search_watcher_observes_nested_writes` ("no recursive
  search notification"). Isolated rerun failed again. This is an open native
  watcher defect/qualification issue; its cause is not established. No Rust
  source was changed and no security settings were relaxed.

## Settings checkpoint, 2026-12-19

- Production Settings now uses searchable categories and shared controls. Search
  matches category titles and control keywords, not arbitrary file contents.
  Developer-only specimens remain separate from production settings.
- Added persisted defaults for new Explorer/Gallery panes; existing folder
  overrides and restored sessions retain priority. Existing photo, scan and
  appearance keys retain their formats; the new folder-defaults key is versioned.
  No database migration is required. Invalid or unavailable preferences fall
  back to application defaults.
- Photography pairing/thumbnail preferences and scan mode/exclusion names are
  shared with their real workspaces. Settings contains the live command registry
  and privacy/safety guidance; there are no fictional startup controls or
  security override toggles. Scan exclusions are bounded and validated; native
  cleanup safeguards are unchanged.
- Section reset requires confirmation. It affects only the selected preference
  group; layout reset restores default dimensions and single-pane mode without
  closing tabs. No filesystem mutation is performed by resetting settings.
- Full renderer tests: 25 files, 84 tests passed, including search, preference
  precedence, browse and scan request integration, workspace persistence and
  scoped reset. TypeScript, full ESLint, Rust formatting, generated IPC contracts,
  dependency boundaries and the production renderer build passed.
- Added Playwright specification for search, cancellation, confirmation and
  narrow layout; execution remains blocked by sandbox localhost restrictions.
  Previous native smoke, Rust decoder/watcher failures and Windows qualification
  remain open. No Rust code or security controls changed.
- macOS ARM64 release build succeeded offline; separate preview bundle was
  ad-hoc signed and strict signature verification passed. Native UI launched.
  Searching "hidden files" returned one section; toggling the preference,
  opening reset, pressing Escape and switching categories preserved it.
  Focus returned to the reset trigger. Restored the original unchecked value.
  Reviewed the native light/compact/solid Appearance screenshot; controls and
  navigation were aligned with no visible clipping at that window size.
  Existing theme, tabs and photo size were retained. No file operations.
- Rust Clippy with warnings denied passed. Local TCP bind still returns EPERM.
  Full cross-platform visual and accessibility qualification remains pending.

## Top menu checkpoint, 2026-12-19

- Application command menu and workspace navigation are distinct. The existing
  workspace rail remains visible by default when the sidebar is closed; the
  sidebar already provides equivalent navigation when open. The new versioned
  local preference `explorer.top-menu.v1` adds Auto-hide and Hidden modes.
- Auto-hide reveals a floating workspace disclosure on mouse hover; explicit
  click and keyboard access are supported in both floating modes. Hidden never
  reveals on hover. Outside click, Escape, focus leaving the disclosure and
  window blur dismiss it. Clicking a workspace navigates and dismisses. Hover
  alone does not move keyboard focus; ArrowDown focuses the first workspace.
  The floating list is absolutely positioned rather than reserving layout space.
- Settings > Workspace & layouts edits the preference and its scoped reset
  restores Always visible. The application command menu offers a direct
  Show/Hide top menu toggle and Open Settings. Tab/folder/preview commands are
  filtered for the current workspace; native command registrations and
  operating-system shortcuts remain unchanged. Generic main-area context
  commands no longer intercept child control context menus.
- Renderer tests: 26 files, 89 tests passed. TypeScript, ESLint, Rust formatting,
  Clippy, IPC contracts, Cargo boundaries and production renderer build passed.
  Added Chromium/WebKit regression spec for hidden/auto modes, no resize,
  narrow viewport and keyboard focus. Both cases are discoverable; execution
  remains blocked by the localhost listener returning EPERM.
- No Rust code or filesystem operation was changed. Existing decoder/watcher
  failures, CLI smoke timeouts, Windows and full accessibility/performance
  qualification remain open. No new performance benchmark was claimed.

- Initial macOS ARM64 release build and strict ad-hoc signature verification
  passed. Native Settings exposed all three choices, Auto-hide opened on
  explicit click, Escape dismissed it, Hidden opened on click, and the
  Settings application menu omitted the preview/tab commands and restored
  Always visible. Reviewed the actual floating-menu screenshot. The Settings
  row inherited icon-only footer styling; corrected that style and made
  explicit activation focus its trigger, so outside focus is handled by the
  same dismissal path. Native hover-only and precise geometry assertions
  remain browser-test coverage, not qualified native metrics.
- Final corrected release rebuilt successfully and strict signature verification
  passed. In native light/compact/solid Settings, Application menu > Hide top
  menu opened the collapsed workspace trigger; clicking revealed the now fully
  labeled Settings row. Visually verified the floating overlay and button
  alignment, then moved focus outside to dismiss it. Show top menu restored
  Always visible. Relaunch from Settings exposed the existing shell startup
  behavior (Explorer starts with the last shell panel dimensions); restored
  the original Explorer sidebar/inspector widths and visibility, then returned
  to the original Storage Overview, one original tab and idle status.
  No file operations or scans were initiated by validation.

## 26.6 — Disk selection (started; qualification pending)

- Explorer and Storage reuse a grouped native-mount selector. Keys combine the
  lossless path and observed filesystem object identity, not list positions or
  labels. Mounted volumes are separated from managed cloud roots; cloud roots
  are navigation targets, not whole-volume analysis targets.
- Storage defaults to the current folder and provides an independent mount
  selection scoped to the mounted Storage workspace. Selecting a drive does
  not navigate Explorer, start a scan or retarget a running scan. One global
  active scan remains the existing contract. Actual results retain their root
  and identity even if the selected target changes. Cleanup keeps its own
  current-folder/review scope.
- Missing identity disables explicit volume analysis; loading/unavailable
  inventories are not current capacity evidence. Incomplete inventories do
  not imply disconnection. Confirmed missing/replaced mounts request job
  cancellation; unverified and missing mounts disable result file actions.
  Bounded Rust scan workers recheck root identity before each job step and
  completion. A mismatch fails the job with partial evidence, never a
  completed history entry. The root directory is also checked on opening.
  This is an observed mount-session identity, not a durable physical UUID:
  transient changes between checks and native ID reuse remain possible.
- Refresh events supersede in-flight inventory reads. Capacity is per mount;
  APFS/shared volumes must not be summed. Historical path matches are clearly
  labeled as unverified device history. No deletion or permission escalation.
- TypeScript, ESLint, contract generation check and Cargo boundaries passed.
  All 93 renderer tests (28 files) and 10 focused Rust disk-usage tests passed,
  including initial mismatch and mid-scan replacement with retained progress.
  Added Chromium/WebKit selector regression; both discovered. Local listener
  is blocked by EPERM, so real browser coverage remains pending.
- Native hot-unplug, Windows, measured additional mount metadata latency and
  full performance/accessibility qualification remain outstanding. No physical
  device was disconnected and no broad scan of personal/system data was used.
  Previous decoder/watcher failures and CLI smoke limitations remain open.
- Offline production renderer and macOS ARM64 release builds passed; Clippy
  with warnings denied passed after rebuilding stale asset references.
  The preview bundle was ad-hoc signed and strict verification passed.
  Native light/compact Storage showed nine live mounts grouped by kind.
  Selecting Common changed the analysis action to “Analyze selected volume”
  while leaving the current folder, cleanup target, tab and idle task state
  unchanged. Returned to the original Explorer workspace without starting a
  scan. The native screenshot confirms the scope row is visible; repeated
  shared APFS capacity rows and the missing visible select chevron remain
  visual cleanup items for the Storage redesign. No real hot-unplug was tested.
- Playwright execution also encountered a missing pnpm executable on the
  current PATH. The separate localhost bind probe returned EPERM.

## 26.7 — Storage Overview (started; qualification pending, 2026-12-20)

- Storage Overview displays exactly one capacity visualization for a named
  mount. Choosing a volume in the compact list changes the explicit analysis
  scope without starting a job or retargeting cleanup. When current-folder
  analysis is selected, the first nontechnical mount (or first technical
  mount if necessary) is a labeled capacity preview, not an inferred physical
  volume for that folder. A missing/replaced selected mount never silently
  falls back to another volume. Refreshing or unavailable inventory does not
  display stale capacity as current.
- Available-to-user bytes and total/used bytes remain independent metrics.
  Remaining capacity is total minus used, computed using exact integer
  subtraction, not an estimate of cleanup savings. Invalid or unavailable
  values remain unknown. Shared mount capacities are never summed; physical
  container identity is not inferred from equal capacity or mount names.
- Technical mount paths beneath `/System/Volumes/` are collapsed by default.
  This is a presentation-only grouping, not a protection policy or physical
  device classification. Volumes with arbitrary user-controlled labels
  (including Recovery) are not hidden. All mounts remain selectable.
- The latest scan has its actual root, state, exclusions, errors, logical and
  allocated totals. The primary distribution toggles between file type and
  modified age with the existing native radio-based segmented control. Both
  use the same observed logical-byte denominator, not mount capacity. The
  existing Sunburst/Treemap drill-down and separate detail/history views
  remain intact. The scan's reported estimate is labeled private bytes, not
  recoverable or safe-to-delete bytes. Cleanup retains its independent scope,
  candidate review and native Trash confirmation. No Rust/IPC or destructive
  operation policy changes were made.
- The desktop design uses theme tokens, visible native select chevron, a
  container-responsive grid, and text labels for all chart quantities.
  Added tests for exact large-integer capacity, contradictory/unknown values,
  technical path grouping, chart replacement on selection, stale/missing
  inventory, one distribution at a time, and unchanged cleanup scope.
- 29 renderer test files, **99 tests passed**. TypeScript, ESLint, contract
  generation, Cargo boundaries, Rust formatting, Clippy with warnings denied,
  production renderer build and macOS ARM64 release build passed.
  Native preview bundle ad-hoc signing and strict signature verification passed.
- Local TCP bind and Vite startup now succeed. With Vite started directly
  (pnpm missing on PATH), Playwright attempted 8 Chromium/WebKit storage
  cases; both engines aborted during browser launch before a page/test could
  run. Added fixture coverage for one capacity chart, alternate mount,
  technical disclosure, dark and narrow layout. These browser assertions
  remain unqualified; no browser screenshot claimed.
- Native macOS light and dark visuals were reviewed at the existing full-width
  window size. Real mounted-volume list showed 11 mounts, 7 technical paths
  collapsed; selecting Common changed the single capacity visualization and
  analysis action while leaving the current folder and cleanup target unchanged.
  Disclosure expanded and collapsed; original light appearance restored.
  Opened the existing isolated `artifacts/phase26/shell-fixture` in a new tab,
  scanned only that fixture: Succeeded, 5 entries, 3 files, 2 folders, 101 B
  logical, 12.3 KB allocated/private, zero errors or exclusions. Overview's
  file-type and modified-age views each showed the same 101 B. Closed the
  test tab, confirmed the prior result was explicitly labeled as a different
  target, and restored original Explorer tab/layout. One real fixture scan
  summary remains in local history. No cleanup, deletion, or whole-disk scan.
- Windows, narrow native layout, complete accessibility matrix, physical
  hot-unplug and measured performance qualification remain open. Earlier
  decoder/watcher and CLI smoke gates remain unchanged.

### 26.7 follow-up — Storage detail redesign

- Extended the selected-volume visual system to Disk Analyzer, Largest Folders,
  File Types and Age, Large Files, Unused Files, Forgotten Downloads, Duplicate
  Files, Storage History, Review Queue, Cleanup History, and Exclusions and
  Protected Files. Shared semantic light/dark tokens, bounded tables, compact
  panels, selected rows, evidence, history and settings presentation.
- Duplicate Files opens inline rather than leaving Storage; it still scans the
  current Explorer folder, not the selected disk-analysis volume. The dedicated
  Duplicates workspace remains available. Review Queue and Cleanup History also
  omit unrelated disk-analysis controls. Active disk scan progress/cancellation
  remains available when switching sections. No destructive policy change:
  duplicate and cleanup actions still require existing review/verification/Trash
  flows and permanent deletion is not introduced.
- Large/unused/download results associate pages and evidence with the exact
  query (job/mode/threshold/offset). Old rows/actions cannot survive a filter
  or page change. Counts and logical byte summary are scoped and labeled;
  optional labeled, keyboard-operable size bars show up to 12 current-page
  files relative to the largest listed file, not guaranteed reclaimable space.
  Direct-directory size falls back to unknown if a paginated listing cannot
  establish it and the backend does not report direct bytes.
- Added renderer coverage for embedded navigation, independent scope,
  size chart and immediate evidence/action invalidation. 30 test files, 102
  tests passed. TypeScript, ESLint, generated-contract verification, Cargo
  dependencies, rustfmt, Clippy with warnings denied and Vite build passed.
- Added Chromium/WebKit fixture test for staying in Storage while navigating
  duplicate, large-file, review and protection views. Attempted eight browser
  cases; all aborted at browser launch before the page/test ran. Browser
  assertions are therefore not qualified. Existing platform and benchmark
  gates remain open; Phase 26.8 remains unstarted pending Storage review.
- Native macOS ARM64 release build and strict ad-hoc bundle signature check
  passed. Updated the Phase 26 preview bundle and launched it. In an isolated
  fixture tab only, scanned three files/two folders (101 B logical, 12.3 KB
  allocated/private; zero errors/exclusions), opened Large Files, enabled
  size chart, selected beta.txt and observed matching 36 B chart/table/evidence
  values. Light-mode full-width screenshot reviewed (no clipping of the visible
  table/chart; evidence extends below viewport by design). The native app
  subsequently changed view independently during inspection, so no further
  interaction or tab cleanup was attempted. Fixture tab/scan history may remain.
  No file was moved, deleted, or added to review. Other detail views, dark/narrow
  native layouts and Windows remain pending hands-on visual qualification.

## 26.8.1 — Explorer/Gallery layout and left navigation (started, 2026-12-20)

User requested retaining left menu, eliminating the horizontal workspace
menu, adding more left-menu items, and adding drive access to Photography.

- Replaced horizontal fallback with compact left icon rail; expanded sidebar
  contains full labels, places, and Storage analysis/file/cleanup subviews.
  No top workspace disclosure or visibility setting remains. An older
  persisted top menu preference is ignored without modifying it. Location tabs,
  native OS application menus, and contextual application command menu remain.
  Narrow expanded sidebar continues to use the existing overlay. Native review
  caught the old per-workspace layout collapsing the sidebar; automatic workspace
  restoration now changes preview chrome only, preserving the current global
  sidebar width and visibility. Explicit named layouts can still restore panels.
- Storage uses the same section model for the in-page picker and sidebar.
  Switching subsections does not remount the Storage workspace or reset its
  selected disk, scan lifecycle, or directory focus.
- Photography shares the mounted-drive choice renderer and native path routing,
  handles loading/error states and includes independent volume refresh. It
  remains in Photography when opening a mount; its first pane is the source,
  and entering Photography normalizes the active pane to that pane. No new
  permissions, native volume access, or destructive operations were introduced.
- Gallery has a separate persisted view mode (default gallery), independent of
  Explorer's folder view. Both Gallery panes use Gallery presentation.
  Grid/Gallery thumbnail sizes are adjustable from 100–320 px; each view's
  last saved size initializes new panes. Existing virtualization, pagination,
  thumbnail prioritization and native preview pipeline remain. Refined the
  shared detail header, selected thumbnail treatment, gallery preview and
  empty-state presentation without cloning a proprietary interface.
- Replaced retired top-menu tests with left-navigation/application-menu regression;
  added direct mounted-path navigation from Photography including inaccessible
  original folder, independent Gallery view/scale, and global sidebar
  persistence regressions. 29 renderer files, 101 tests passed (obsolete top-menu component tests were removed).
  TypeScript, ESLint, generated contracts, Cargo boundaries, Rust formatting,
  Clippy with warnings denied and Vite build passed.
- Remaining subphases: thumbnail/RAW/video decode qualification, inspector,
  multi-pane navigation and filtering/selection audit, Gallery image workflows,
  dialogs/context menus and accessibility/performance qualification.

- Playwright selected ten Chromium/WebKit cases covering both themes, gallery
  toolbar, left navigation and Photography drive selection. Both browser
  engines failed during launch before running a page assertion.
- First native ARM64 release bundle built, ad-hoc signed and verified.
  Native full-width light-mode visual review confirmed vertical collapsed
  rail, unchanged tabs and file table, expanded navigation and Gallery view
  with thumbnail scale. Photography drive picker listed live internal,
  removable, network and managed roots. Selecting Common navigated to
  that mount while remaining in Photography, with a contact sheet and
  metadata populated; no file changes or storage scan were initiated by
  this validation. Automatic workspace panel restoration was adjusted
  after the native review as documented above.
- Final ARM64 release rebuilt after the sidebar fix, copied to the Phase 26
  preview bundle and strict signature verification passed. Native accessibility
  inspection confirmed all Storage navigation sections, direct Large Files
  navigation within Storage, and the expanded sidebar remaining expanded when
  switching from Storage to Gallery and Photography. Gallery retained its
  220 px view-specific scale. Photography retained the mounted drive selector
  and /Volumes/Common as its source. Three location tabs remained; the selected
  fixture tab was navigated to Common during drive validation. No scan, file
  deletion, move, or photo edit was initiated in this final review. Windows,
  dark/narrow native visual review and outstanding decoder/performance checks
  remain unqualified.

## 26.8.2 — Format-aware thumbnail delivery and media qualification (2026-12-20)

Scope: distinguish real content from artwork, avoid needless decoder admission,
keep Gallery geometry stable while images load, apply visible/overscan priority to
Photography, and verify cache and media handling without broadening permissions.

- Shared renderer format policy across file artwork, image navigation and photo
  classification. RAW tags now use the real extension even when hidden. Grid
  and Photography use the same DPI-aware 128/256/512 px buckets. Unsupported
  types (including Windows PDF/video thumbnails) retain distinct local type
  artwork without a thumbnail IPC request. Native thumbnail jobs now return
  content only, not OS type icons that can be mistaken for decoded media.
- Failed content keeps its format icon with a Preview unavailable tooltip;
  a failed single-use resource delivery retries exactly once. No decoded URL
  is retained beyond the existing mounted tile lifecycle. Gallery keeps its
  preview stage geometry stable between pending and loaded content. Photography
  contact-sheet overscan is speculative like Explorer grid; cancellations and
  rejected tasks release queue slots. The existing four-slot admission and
  one delayed speculative request remain in effect.
- macOS video thumbnail generation tries the first frame if the representative
  0.5-second frame fails, within the same 3-second helper deadline, read budget
  and sandbox. Video cache policy version incremented. No unsandboxed fallback,
  new dependencies, path IPC, or permanent file mutations added. RAW thumbnails
  remain embedded previews, not sensor-developed images.
- 31 frontend test files, 107 tests passed; TypeScript, ESLint, generated
  contracts, Cargo boundaries, Vite production build, rustfmt and workspace
  Clippy with warnings denied passed. Three cache tests pass, including new
  memory-only negative result and source-version regression. Actual BMP and
  synthetic RAF worker subprocesses passed (128/256/512 px and malformed RAW
  offset rejection, no input mutation). New deterministic 160×96, 0.16-second
  video fixture and native regression are included for the existing macOS CI.
- The local command runner aborts the signed sandboxed helper (SIGABRT), both
  before and after the change; the short-video worker test therefore failed.
  Chromium and WebKit each failed to launch before assertions in the two
  selected scroll/image workspace tests. These are not passing qualifications.
  No security restrictions were relaxed. Windows runtime and broader camera,
  codec, high-DPI and scroll acceptance remain open.
- Release ARM64 build passed (1m41s); updated the Phase 26 preview app and
  verified its strict ad-hoc signature. Native full-width light visual review
  in a separate seven-file generated fixture tab showed real JPEG, PNG and
  embedded RAF thumbnails; damaged RAF, plain text and unsupported MKV kept
  distinct format artwork. The short MP4 also retained its video artwork, so
  video frame delivery remains unqualified in the actual app. Photography
  showed four photos, real raster/RAF thumbs, damaged RAW fallback and metadata
  processing 4/4. Closed the generated tab and restored three existing tabs and
  Disk Analyzer view. Restart reset transient workspace data; prior scan results
  were not verified after restart. No new scan, delete, move, mark or XMP edit
  was initiated. No personal image contents were changed.
- 11-entry same-corpus release benchmark (9 raster/JPEG and 2 Sony ARW entries
  from the earlier Phase 12 test corpus; disposable cache, OS cache uncontrolled).
  Baseline/final cold first-image 26.96/25.96 ms, throughput 44.60/48.30 images/s;
  both 11/11 successful. Disk-warm throughput 4,835/5,055 images/s, memory-warm
  17,033/19,074 images/s; both passes 100% hits in both builds. Final process
  peak RSS approximately 26.8 MiB, largest child 31.3 MiB. These small samples
  only confirm no obvious decoder/cache regression; no scroll latency or
  application-wide performance claim. 1,024-entry generated native scroll
  stress timed out after 30s before frontend ready (system XPC connection
  errors), so PERF-04 remains open. Local logs are in ignored artifacts/phase26.
- Status: implementation checkpoint committed, not full Phase 26.8.2 acceptance.
  Rerun the signed-helper short-video regression and scroll tests in an ordinary
  unrestricted macOS test session/CI; qualify Windows WIC and remaining codecs
  before closing video and large-library performance gates.

### 26.8.3 — Explorer & Gallery Inspector

- Redesigned the selected-item inspector around a cached image card or existing
  bounded document/media preview, compact file identity, contextual actions,
  file details and expandable location. The panel follows the active pane.
  Nonresident and preview-disabled entries retain their properties without
  requesting content or initiating a download. Native system actions still
  use the existing permission-checked command surface; the review queue does
  not initiate any filesystem mutation.
- Image selection requests only metadata, after a 100 ms admission delay.
  Selection changes cancel obsolete requests; thumbnail and metadata failures
  remain independent. Capture details reuse the Photography parser. Dimensions,
  orientation, color profile and available camera/exposure tags are displayed;
  EXIF/IPTC/XMP remain collapsible and GPS is not exposed in the summary.
  Existing isolated decoders, snapshot addressing and permissions are unchanged.
- Validation: TypeScript, ESLint, all 31 Vitest files (111 tests), contract and
  dependency-boundary checks, Rust formatting and workspace Clippy passed.
  Two targeted Rust image validation tests passed. The frontend and ARM64
  release build passed (1m34s); the preview bundle was refreshed and its
  ad-hoc signature verified. New tests cover cancellation, failure/retry,
  cloud-only properties and command availability. The monitoring integration
  test substitutes the virtual canvas so its selection contract is tested
  independently of jsdom layout.
- Playwright Chromium and WebKit each failed to launch before assertions in
  the universal preview and image workspace tests (four blocked cases).
  App relaunch succeeded, but a live user state change interrupted the
  isolated native fixture visual review; no native EXIF or narrow/dark
  Inspector visual acceptance is claimed. Further native performance and
  Windows runtime validation remain open, as do the earlier video/scroll
  gates. No personal file operations were initiated.
- Status: implementation checkpoint, pending native visual and media
  qualification. Resume with synthetic JPEG/RAW, online-only entries and
  narrow/wide light/dark Inspector checks before full 26.8 acceptance.

### 26.8.4 — Explorer & Gallery interactions and popup layering

- Fixed the reported folder-options ghosting/overlap: transient popups now use an
  opaque elevated surface in all materials, without the glass gradient or
  transparent tint. Folder options and workspace layouts use native auto
  popovers (top layer), anchored in viewport coordinates and clamped/flipped
  to available space. Opening another auto popover dismisses the previous one;
  native Escape and outside-click dismissal replace the layout-specific listener.
- Added a read-only contextual command surface for Explorer/Gallery rows and
  thumbnails (right-click, Context Menu key or Shift+F10). Right-clicking a
  selected item retains the range; an unselected item becomes the selection.
  Actions are bound to the current snapshot, index and file identity. Single
  item preview/system/review actions and permitted copy/rename/Trash commands
  reuse existing handlers; file mutation plans and confirmations remain
  unchanged. Arrow/Home/End navigate the menu. Primary-modifier grid navigation
  moves focus without toggling intervening selections where no OS shortcut owns
  the combination.
- File operations now enumerate capped selected indices without scanning an
  entire virtual directory. Tests include a sparse selection near index 100
  million, inverted range exceptions and overflow. Existing column reordering
  accepts only the internal column drag type and prevents its keyboard shortcut
  bubbling into folder navigation. Direct filesystem drag/drop is intentionally
  not introduced; it still requires an explicit, permission-checked plan and
  cross-provider qualification.
- Validation: all 33 frontend test files (116 tests) passed, including popup
  geometry, menu routing/keyboard traversal (jsdom control tests, not native
  top-layer rendering) and bounded selection enumeration. TypeScript, ESLint,
  contract/dependency-boundary checks, Rust format and workspace Clippy passed.
  Vite build and ARM64 release build passed (1m38s); preview bundle replaced
  and strict ad-hoc signature verified. No Rust code changed.
- Added browser regressions for popup top-layer/opacity/hit-testing in light
  and dark, viewport fit, dismissal and contextual multi-selection. Chromium
  and WebKit failed before assertions at browser launch in all eight selected
  cases. Rebuilt native app relaunched and exposed the updated Layouts button;
  a temporary tab was created but native automation reported a state change
  and timed out before fixture navigation. Visual popup acceptance and cleanup
  of that temporary tab were not verified. No filesystem mutation was invoked.
  The earlier video, scroll, Inspector and Windows runtime gates remain open.
- Status: committed implementation checkpoint, not full visual acceptance.
  Verify Folder options, Layouts and right-click over a synthetic gallery in
  all materials, at narrow and wide viewport sizes, then complete remaining
  Explorer/Gallery qualification.

### 26.8.5 — Reported UI issues and Explorer/Gallery QA checkpoint

- Archives: replaced the wide inline form with a viewport-bounded opaque dialog,
  mode switch, compact source summary, responsive compression/destination fields,
  collapsed advanced limits and sticky action area. Existing formats, passwords,
  archive safety limits, conflict decisions and cancellation are unchanged.
  Archive selection now uses the earlier bounded index enumeration rather
  than walking a whole virtual directory.
- Photography: replaced the wrapped shortcut sentence with grouped keycaps
  for actual contact-sheet navigation, selection, review, flags, ratings and
  color labels, including Home/End and Select all. It remains collapsible.
- Exclusions: Settings and Storage use a shared exact-name editor with a
  count, inline validation and clear distinction between the native analysis
  (255 UTF-8 bytes/name) and cleanup (128 bytes/name) limits. Invalid cleanup
  rules block new cleanup scans, while valid analysis-only names continue to
  work for disk analysis. Existing preferences and protected-location rules
  are unchanged. The latest scan exclusions section distinguishes no scan
  from no reported exclusions.
- Sidebar Drives: native mount inventory is requested at shell restore and
  refreshed on existing volume events or explicit refresh. Entries use mount
  identity and lossless native path, distinguish duplicate labels, retain a
  collapsible group for technical system mounts, expose managed roots, and
  disable stale mount navigation during refresh/failure. The Volumes entry
  still opens Storage Overview. A drive opens the active Explorer/Gallery
  or Photography pane; from non-browser workspaces it opens Explorer.
- Validation: 35 frontend test files (121 tests), TypeScript, ESLint, Rust
  format, Clippy, generated contracts and architecture boundaries passed.
  Targeted tests exercise the redesigned archive form, duplicate mount names,
  stale mounts, native non-UTF-8 path navigation and exclusion limit differences.
  Vite and ARM64 release build passed (1m40s). Ten selected browser cases were
  blocked at Chromium/WebKit process launch before assertions, including the
  narrow archive dialog and previous popup regression. Native screen acceptance,
  larger library performance, prior video decoder and Windows gates remain
  unqualified. The original app had a File operations modal open during
  deployment preparation. With user approval it was closed, the app was
  quit, the release bundle refreshed and its strict ad-hoc signature verified.
  Relaunch exposed 11 actual mounts (four in the main list, seven in the
  expandable system group), a managed iCloud root and refresh control.
  Four existing tabs were retained. Archives/shortcuts/exclusions still need
  native visual review; no file operation was executed.
- Status: implementation checkpoint; do not mark full Phase 26.8 closed until
  native screenshot review and outstanding regression/performance gates pass.

### 26.8.6 — File operations redesign and regression qualification

- Replaced the undifferentiated action grid with four semantic groups: Create,
  Clipboard, Organize and Remove. All ten actions have distinct shared vector
  icons, original labels (including batch rename and Recycle Bin), and unchanged
  capability, selection-count and single-link rules. Permanent deletion uses a
  danger treatment separate from recoverable removal.
- The opaque native modal has viewport-bounded sizing, independent body scroll,
  fixed heading and action footer. Naming forms, conflict review, deletion
  confirmation, progress, undo and journal remain inside the same dialog.
  Naming focuses the first input; plan review retains safe Cancel focus.
  Existing host-issued plans, conflict decisions, exact DELETE confirmation,
  execution guards and protected-path behavior are unchanged.
- Regression: 35 Vitest files / 125 tests passed, including icon uniqueness,
  selection gating, batch rename, Windows labels, naming-to-plan routing and
  exact confirmation. TypeScript, ESLint, generated contracts, boundaries,
  Rust formatting and workspace Clippy passed. Two targeted native Rust
  operations tests passed (cut/paste with single-use undo and interrupted
  replacement recovery). Vite production build and ARM64 release build
  (1m34s) passed.
- Added narrow-window light/dark browser checks for modal opacity, viewport
  fit, all action icons, visible footer and cancellation without execution.
  Retried 18 Chromium/WebKit cases across operations, archives and popups;
  all were blocked at browser launch, before assertions. Existing native
  media, large-folder performance and Windows qualification remain open.
- With user approval, refreshed and strictly ad-hoc signed the existing
  macOS preview bundle. Relaunch retained four tabs. Native dark-mode
  screenshot and accessibility review confirmed all four groups, ten visible
  icons, opaque modal, separated danger action, journal and visible Close
  footer above the Gallery. No file operation was executed. Light mode and
  small-window native visual acceptance remain open.
- Status: regression checkpoint, not full Phase 26.8 acceptance. Do not
  advance to 26.9 until unresolved critical regressions and native acceptance
  are verified.

### 26.8.7 — Context actions and search usability

- Reported missing right-click menu: replaced automatic popover dismissal with
  a manual top-layer lifecycle and explicit outside-pointer, Escape, Tab and
  scroll dismissal. Position is clamped to viewport edges; fallback portal
  remains usable without native popover support. Actions now have icons and
  maintain snapshot/entry identity and existing selection/capability checks.
  Added a selected-file actions button to the footer and explicit Inspector
  toggle text at desktop widths. The original native failure mechanism is
  suspected, not independently reproduced.
- Search now has one in-workspace keyword input, visible current search scope
  including subfolders, plain-language type/size/modified dropdowns, one Find
  files action and a saved/recent row. Filters compose the existing native
  grammar, not a second search engine. Advanced methods, index maintenance,
  exclusions, content opt-in and raw syntax remain available under disclosure.
  Enter from Explorer submits once after the scope resolves; direct search
  needs no index. Saved searches retain effective clauses. Stale results and
  cancellation remain labeled; old scope progress is rejected.
- 35 Vitest files / 129 tests passed, including viewport geometry, menu
  dismissal, filtered queries, saved query restore and one-time Search
  submission. TypeScript, contracts, boundaries, Rust formatting and Clippy
  passed. ESLint reported no errors and one Fast Refresh warning for the
  context geometry helper export. Vite and macOS ARM64 release build (1m32s)
  passed. Ten targeted Chromium/WebKit cases were blocked before assertions
  by browser process launch permissions. Native visual qualification pending.

### 26.9 — Pre-implementation audit

- Existing monitoring modules watch filesystem snapshots and volumes; they
  are not system CPU/RAM monitoring. Development-only storage examples are
  not an installed-application inventory. Native diagnostics include some
  benchmark process counters but no production aggregate app-resource API.
- Next work: add typed, read-only application identity/inventory and
  capability-aware resource sampling behind platform ports; distinguish
  installed bytes from live memory and disk activity. Expose separate
  sidebar destinations only when supported, include unavailable/permission
  states, and bound enumeration and refresh. Do not invent metrics, sum
  overlapping storage, or introduce uninstall/process termination actions
  without a reviewed plan. Use synthetic fixtures plus native validation.
- 26.9 implementation is not started; remaining 26.8 UI and regression
  qualification must be recorded before advancing.

### 26.9.1 — Application inventory and host resource sample

- Added first-class Applications and System Monitor sidebar views. Applications
  discovers real directory bundles in standard macOS local/system/user roots
  and one nested directory level, with 512 apps / 8,192 entries / two-second
  cooperative bounds. Inventory uses a lossless path-derived opaque key, not
  the displayed name. List filtering, location scope and 50-item paging are
  local. Selected bundle logical size is explicit and bounded (50,000 entries,
  depth 64, three-second cooperative budget); links and other devices are
  skipped, errors or limits report partial results. Logical bytes include
  possible aliases and are not physical/reclaimable size. No content reads,
  uninstall, force-quit or deletion action is exposed. This is a directory
  inventory, not authoritative Launch Services or package-manager inventory.
- System Monitor samples CPU tick deltas over 250 ms and native physical RAM
  counters (macOS Mach/sysctl; Windows GetSystemTimes/GlobalMemoryStatusEx).
  Missing counters are null and no simulated numbers are used in production.
  Sampling is single-flight every three seconds while the workspace is
  mounted and document visible; pause and stale/error states are available.
  History retains only 30 samples in memory. Mac VM fields are independent
  observations, not a summed memory breakdown.
- Typed version-1 IPC system_inventory is scoped to local authorized windows,
  validates action/key shape, and matches app keys to fresh fixed-root
  discovery before any walk; it never accepts or decodes an arbitrary target
  path. One admission permit and an eight-second response timeout bound
  blocking work. A syscall can outlast its cooperative budget, so the worker
  retains admission until it exits. Metadata enumeration uses no-follow checks
  but is not a race-proof sandbox against concurrent directory replacement;
  no destructive operation or content read is permitted.
- Validation: 36 Vitest files / 132 tests passed (new filtering, size request,
  unsupported inventory and pause cases). Three native platform tests passed
  using isolated fixtures and real read-only host samples. The live probe
  observed 107 applications (complete within configured scope, 3.52 ms), CPU
  and RAM/VM counters available (255.34 ms including sample interval). Contracts
  Rust tests (2), generated contracts, typecheck, boundaries, formatting and
  Clippy passed. ESLint no errors, one existing Fast Refresh warning. Vite
  production build passed. Both new Playwright cases blocked before assertions
  at Chromium/WebKit launch. Windows x64 application/platform cross-check
  passed with pure Rust BLAKE3; initial default check lacked ml64. Native
  Windows runtime remains unverified and existing Windows CI is required.
- Status: 26.9.1 implementation checkpoint. Windows installed-app inventory,
  process-to-app identity / CPU / RAM attribution, disk activity, cache and
  application-data mapping remain 26.9 follow-ups. They must distinguish
  exclusive/reclaimable storage from logical bytes. Prior 26.8 native
  right-click and search visual checks remain open until preview verification.
- Native desktop release built successfully, preview bundle updated and ad-hoc
  signature verified. On macOS, Applications displayed 107 applications;
  Calculator measurement returned 5 MB, 20 files, complete traversal. System
  Monitor displayed real CPU (23.2% in one sample) and physical RAM (34.4 GB,
  decimal units), native VM counters, and working Pause/Resume control state.
  Previous 26.8.7 right-click menu displayed above the Details table with icons,
  and Escape dismissed it. Search displayed folder scope, name input, three
  simple filters and collapsed advanced settings without clipping in the
  inspected full-size dark/compact window. A native search execution and the
  other Explorer view modes were not re-tested in this checkpoint.

### 26.9.1 — Search scope enhancement (follow-up)

- Search in defaults to the active pane. An inline chooser supports individual
  mounted drives, local/all-drive presets, known user folders and saved Explorer
  favorites, recent native locations, and an absolute-path/navigable folder
  browser. Selection is capped at 16; the user can clear, remove or reset
  locations. Technical system mounts are excluded from broad presets. On macOS
  the broad presets include Home with the startup volume because APFS system/data
  mount boundaries are not crossed. The presets are not a complete system-wide
  inventory or a search of protected files.
- Native path units are retained. Multi-location search obtains one window-owned
  browse snapshot at a time, searches directly with the existing cancellable
  broker, and releases it before starting the next. An inaccessible drive is
  reported per location without preventing other searches. Exact duplicate
  resolved roots are skipped; overlapping roots can still produce the same
  file in different result groups. Up to 50 hits per location, shown one group
  at a time, limit result memory to 800 hits. Pagination searches the selected
  result group again; filesystem changes can change subsequent pages.
- Direct-only shallow search is supported via optional includeSubfolders.
  Default remains recursive. Scope::for_direct_file_search permits drive roots
  for read-only search; Scope::new and cleanup still prohibit them. Existing
  path/identity, protected-name, user-excluded-name, cloud and no-follow checks
  remain intact. Native/index search and index maintenance are single-folder
  recursive only. Exclusions remain basename-based rather than per-path rules.
  Saved searches remain query/filter-only, rather than storing a scope.
- Frontend: 36 files / 136 tests passed, including multi-root snapshot and
  pagination, inaccessible scope, custom folder and nonrecursive cases.
  TypeScript, contract generation/check, dependency boundaries, formatting,
  Clippy and production frontend build passed. ESLint had no errors and one
  pre-existing fast-refresh warning. Two targeted Rust search tests passed,
  including root-policy separation and isolation of shallow traversal. The
  existing camera/image-worker test still failed under the host environment as
  documented in previous checkpoints. Four Chromium/WebKit E2E cases could
  not reach assertions because browser launch failed. Windows runtime not
  tested.
- macOS release build passed (1m 39s); updated preview was ad-hoc signed and
  verified. Interactive preview showed the real drive list, favorites,
  checkboxes, browse controls, selected locations and progress for a running
  multi-location search. The interactive isolated-fixture result check was
  interrupted by a UI automation timeout while the app was in use, so
  completion/result assertions are covered by component and native fixture
  tests, not the live UI. Windows x64 application/platform/contracts cross-check
  passed with pure Rust BLAKE3; Windows runtime remains open.

### 26.9.2 — Process activity checkpoint

- macOS uses libproc to collect up to 2,048 PIDs per snapshot with two-second
  cooperative limits, a 250 ms interval and measured per-PID elapsed time.
  CPU is a percentage of one logical core, resident memory includes shared
  pages, and read/write rates use OS process disk-I/O cumulative counters.
  A PID and native start timestamp must match before calculating a rate;
  missing/reset counters have no value. Inaccessible or exited entries and
  partial enumeration are disclosed. No command arguments or environment
  variables are read. No process control or filesystem mutation is exposed.
- Application attribution uses executable path components under a freshly
  discovered bundle's Contents directory; no process-name guessing. Paths
  are never returned for processes; the app key joins the existing inventory.
  Unmatched paths include helpers outside the bundle, inaccessible paths and
  nonstandard installations. System location is labeled OS-managed; this is
  not a generalized protection classifier.
- System Monitor samples host and process metrics sequentially, with a
  three-second delay after each cycle and a visibility/pause guard. Process
  list supports search, matched-app-only filtering, metric sorting and 40-row
  paging. Applications can check a selected app's matched process activity
  on demand. Missing data and last successful sample timestamps are visible.
- Four native process tests passed (counter deltas, PID reuse, path boundaries,
  bounded live sample). Live sample measured 641 accessible entries and 356
  unavailable in 283 ms on this machine, including the sampling delay.
  36 Vitest files / 137 tests passed. TypeScript, Clippy, generated contracts,
  dependency boundaries and Vite production build passed. ESLint had no
  errors and one pre-existing Fast Refresh warning. Chromium and WebKit E2E
  cases could not reach assertions because browser launch failed.
  Windows x64 application/platform/contracts cross-check passed with pure
  Rust BLAKE3; process inventory is explicitly unsupported on Windows.
- Remaining 26.9 tasks: native app icons, app container/data/cache mapping,
  Windows process and app inventory, and production UI/performance
  qualification. The current process sample is not an exclusive RAM total,
  full authoritative process inventory, or storage-reclamation estimate.
- Native preview (first release): actual host CPU/RAM and 643 process rows
  (344 inaccessible or exited) displayed, including matched applications and
  resident RAM / disk rate columns. A visual sanity check identified
  understated CPU rates on Apple Silicon. A controlled 300 ms busy-thread
  regression reproduced 2.4% before correction; converting the Mach timebase
  before computing rates returned 105.7% (process-wide, one core = 100%).
  All five process tests and Clippy passed after the correction.
- Corrected native release rebuilt (1m 42s), copied into the preview bundle,
  ad-hoc signed and signature verified. The reopened System Monitor displayed
  641 accessible processes, 344 inaccessible or exited, and core-relative CPU
  values above 100% for multithreaded activity, as expected. The native app
  inspector activity interaction was not re-tested; its component test passed.

### 26.9.3 — System Monitor dashboard and shared charts

- Shared `@explorer/ui` chart primitives: time-series area/line, independent
  comparison bars, common semantic palette for light/dark appearances,
  explicit units, bounded histories, accessible text summaries and legends.
  Missing data is not rendered as zero; interrupted sampling breaks the line.
- Monitor cards show host CPU utilization, physical RAM capacity and native
  free/available memory, and observed process read/write rates with coverage.
  Independent memory counters are not a stacked RAM total. Process I/O is
  not drive-wide throughput. Ranking supports CPU (one logical core = 100%)
  or resident RAM; the detailed process table keeps its separate filters.
- Responsive three-, two- and single-column card layouts; opaque data
  surfaces inside the existing material shell; pause/resume preserves samples.
  No new native permissions, process controls, or file mutations.
- Future chart consumers: storage categories, large files, duplicate
  candidates, scan/cleanup history and native network/GPU/battery metrics.
  Use the shared palette, consistent units, accessible labels and explicit
  unavailable states; add real native counters before showing any new metric.
- TypeScript, generated contracts, dependency boundaries, Vite production
  build and 141 component/unit tests passed. Added tests cover missing and
  zero values, bounded history, sampling gaps, partial disk coverage,
  multi-core CPU rankings and keyboard-selectable ranking.
- Chromium/WebKit E2E with normal and narrow viewport and light/dark
  glass checks was attempted; all six cases were blocked at browser launch
  by the environment, before any assertions.
- macOS native release build succeeded (1m 26s). Installation and native
  visual verification are pending approval to restart the running preview.

### 26.9.4 — Hardware and connectivity monitor

- Added read-only host network, battery/power, thermal pressure and GPU
  observations to the existing resource IPC. No new Tauri command, elevated
  privilege, external process, packet capture, address disclosure or file
  mutation. Sampling remains visibility/pause gated, sequential and bounded.
- macOS network uses 64-bit routing interface counters over the existing
  250 ms CPU sampling window, excludes loopback and checks for counter resets,
  changed interface sets and invalid records. The aggregate describes active
  interfaces, including virtual/VPN traffic that may be counted more than
  once; it is not unique Internet throughput.
- Battery uses IOKit power-source descriptions for an internal battery,
  distinguishes AC power from charging, and distinguishes no battery from
  unavailable measurements. Thermal uses the public Foundation thermal state
  (normal/elevated/high/critical), not sensor degrees or fan speed.
- GPU uses public IOKit registry enumeration and property-copy APIs, with a
  best-effort read of the driver's undocumented IOAccelerator
  PerformanceStatistics/Device Utilization % property. Only a single
  accelerator with a valid 0–100 value is displayed; missing/unsupported
  drivers, multi-GPU configurations and invalid values remain unavailable.
  The value is driver-reported, not a guaranteed system-wide measurement.
- Windows uses GetSystemPowerStatus for battery/AC; GPU/network/thermal
  are explicitly unavailable in this adapter. x64 application, platform
  and contracts cross-check passed (pure Rust BLAKE3); no Windows runtime.
- Shared chart primitives now cover network receive/send, GPU and battery
  history; thermal uses categorical levels. Cards reflow to four, two or
  one column. Existing CPU/memory/disk/process views remain intact.
  No Storage redesign in this phase (reserved for Phase 27).
- 12 native inventory tests passed, including network resets/interface changes,
  malformed routing record, battery/GPU bounds and live sample. Native sample
  read network, internal battery, AC, thermal and driver GPU on this Mac;
  elapsed about 258 ms. 143 frontend tests passed; TypeScript, Clippy,
  generated contracts, dependency boundaries and Vite production build passed.
  Playwright Chromium/WebKit were attempted again but environment browser
  launch restrictions prevented any assertions. Native preview visual check
  remains pending restart approval.
- Final release build including GPU completed successfully (1m 37s).
  Final Windows x64 library cross-check also passed. The build is ready
  for preview installation; the running app has not been restarted.
- Installed the signed 26.9.4 release after approval and verified the live
  dark-mode native dashboard: CPU, physical RAM, disk process I/O, network,
  GPU, battery (80%, plugged in), nominal thermal pressure and process
  rankings all rendered. Multiple samples advanced the charts. No file
  operations or additional OS permissions were performed.

### 26.9.5 — Advanced resource monitor

- Added real macOS per-logical-core busy percentages via Mach processor
  snapshots; arrays capped at 256 and kernel-returned VM buffers released.
- Shared CPU sample window now includes IOBlockStorageDriver statistics
  for whole media only (BSD device name, separate stable registry identity
  for driver and media). Physical device throughput is distinct from the
  previous per-process I/O. Reset counters, changed identities and new
  devices have unavailable rates, not invented data. Driver enumeration
  is bounded; unsupported USB/network/virtual storage may be absent.
- Best-effort swap usage/capacity and dispatch memory-pressure state through
  fixed read-only Darwin sysctls; unavailable on denied or invalid results.
  The terminal sandbox denied both on the live test machine; actual preview
  validation pending. Pressure is not inferred from RAM occupancy.
- RAM chart uses actual active pages on macOS (available on supported
  Windows), with free pages separately labeled. Independent native memory
  counters retain their non-additive warning. Advanced details are collapsed
  by default, with CPU grid, swap/pressure, and disk selector + per-device
  chart. Bounded chart histories track registry identity rather than disk
  name to prevent reconnect mixing. Chart inspection selects an actual
  timestamp and shows unavailable gaps instead of approximating.
- Sampling interval can be changed to 3/5/10 seconds after each cycle;
  all polling remains sequential and visibility/paused guarded. No Storage
  changes, file operation, new privilege or data transmission.
- 14 native inventory tests passed (including core counts and replaced disk
  identity/counter resets). Live host sample read 10 logical cores and
  independent counters for disk0 and disk4 in about 258 ms. 146 frontend
  tests passed (including historical reading inspection and device selection).
  TypeScript, Clippy, Rust formatting, dependency boundaries, generated
  contracts, targeted ESLint and Windows x64 library cross-check passed.
  Windows per-core, physical device I/O, swap and pressure remain unavailable.
  Playwright Chromium/WebKit could not launch in the environment; native
  visual verification for this newer build is pending restart approval.
- Vite production build and macOS release build passed (1m 42s). Vite
  warned that the main minified chunk is 505.75 kB, above its 500 kB
  advisory threshold; record for performance audit. The 26.9.4 preview
  remains running, while the 26.9.5 release is ready for installation.
- Installed the signed 26.9.5 build after approval. Native accessibility
  inspection confirmed 10 live core utilization readings, OS memory
  pressure Normal, swap 0 B / 0 B, live disk0 history and a disk selector
  listing disk0 and disk4. Device switching was not completed because the
  user interacted with the app; no further input was sent.

### 26.9.6 — Advanced process monitor / process details

- Acceptance scope: select a process by its keyboard-accessible name button,
  inspect CPU, resident RAM and disk read/write histories using the existing
  chart primitives, retain filtering, ranking and pagination, and close the
  inspector without changing files or processes. Split layout on wide
  windows, stacked layout on narrower windows, scroll-contained process
  table with sticky headers. Storage remains Phase 27.
- Existing read-only process IPC adds an optional local instance identity
  derived from PID and the same native start-time tuple already used to
  validate counter deltas. No executable path, environment, arguments,
  process control or new permission. Selection is not carried across
  reused or unverified identities. Missing samples insert gaps and retain
  last-observed values with a status; absence alone does not prove exit.
- Track only the selected process, at most 60 points for each of four
  metrics (240 total); selection does not trigger additional native
  sampling, and no history is persisted. Shared CPU chart can exceed 100%.
  Pause and sampling errors mark discontinuities. No process termination
  or mutation controls. Windows process inventory remains unsupported.
- 149 frontend tests and 14 native inventory tests passed, including
  retained history, PID reuse, missing identity, zero/unavailable values
  and data bound. Native process sample observed 654 accessible and 354
  inaccessible/exited processes in ~268 ms in the terminal environment;
  not a system-wide completeness guarantee. TypeScript, targeted ESLint,
  Rust formatting, Clippy, schema generation/check, architecture
  boundaries and Windows x64 library cross-check passed.
- Added targeted E2E fixture and responsiveness assertions with inspector
  open. Chromium/WebKit launch denied by the execution sandbox before
  assertions; native preview installation/visual acceptance pending.
  Vite build passed; main minified chunk 506.07 kB exceeds the 500 kB
  advisory threshold. Follow-up: 26.9.7 application activity/details,
  then remaining Phase 26 validation prior to Phase 27 Storage redesign.
- macOS release compiled successfully in 1m 50s. Installed and ad-hoc
  signed the preview after approval; strict signature verification passed.
  Native light-mode inspection: paused sampling, selected NotificationCenter,
  resumed and confirmed CPU/RAM/I/O charts advanced from one to three
  observations, with CPU changing from 32.4% to 0.0% and RAM ~73 MB.
  Visually confirmed wide two-column list/inspector, no overlapping content.
  Live sorting can move a selected process out of the current list page;
  inspector retains its instance. Native narrow/dark layout and automated
  browser assertions remain unverified. Minor chart polish: all-zero I/O
  history uses a 1 B/s fallback axis and rounds midpoint to the same label;
  address in follow-up shared chart refinement. No process was terminated.

### 26.9.7 — Advanced application monitor

- Application inventory retains its standard-folder discovery and logical
  bundle measurement. Added explicit one-shot Check activity and opt-in
  Start live / Pause live controls, 5 seconds after each sample. Polling
  is sequential, visibility-gated and stopped on workspace unmount.
  Refresh and bundle measurement are disabled during live sampling to
  respect the existing single-flight native admission.
- Exact native app-key grouping of accessible matched processes. App list
  shows observed counts and selected resource metric; filter by observed
  applications and rank by CPU, resident RAM, read rate or write rate.
  Search and location filtering remain, with page clamping as results change.
- Application inspector: observed CPU, sum of resident RAM, read/write rates,
  shared interactive charts and a bounded scrollable process list. Partial
  metric values are labeled and omitted from trend lines; missing/absent
  groups are never treated as proof that an application is closed. Resident
  sums may double-count shared pages; aggregate CPU can exceed 100%.
  History records only the selected app (60 readings per four series),
  resetting on app switch. No new IPC, privileged action, file mutation,
  termination, or persistent activity history. Existing native matching
  cannot discover arbitrary non-bundle processes.
- Shared TrendChart suppresses duplicate rounded midpoint axis labels
  without changing the scale or plotted data, including all-zero I/O.
- 154 frontend tests passed, including grouping, unknown/partial metrics,
  bounded trends, selected app switching, explicit live sampling and
  pause/unmount, and duplicate axis labels. 14 native inventory tests
  passed, with 649 accessible and 357 inaccessible/exited processes in
  ~272 ms in the terminal environment. TypeScript, targeted ESLint, Rust
  formatting, Clippy, schema check, boundaries and Windows x64 library
  cross-check passed. Windows process inventory remains unsupported.
- Targeted Playwright app inspector, sorting/filter/live and overflow
  assertions added; Chromium/WebKit launch denied before test assertions.
  Vite build passed with 506.10 kB main chunk warning (500 kB advisory).
  Native preview verification pending restart approval. Storage redesign
  remains Phase 27; Phase 26 final review and outstanding UI acceptance
  follow this activity monitor milestone.
- macOS release compiled in 1m 29s and installed after approval. Signature
  verification passed. Native wide/light view reported 107 discovered
  apps, 23 observed apps, and 28 matched ChatGPT processes. One-shot then
  live sampling produced five readings, about 2.5 GB summed resident RAM,
  variable CPU (22.9%, 11.1%, 39.2%), and observed zero I/O. Pausing
  restored the bundle measure button; observed-only reduced the list to
  23 apps and RAM sorting placed ChatGPT, Zalo and GitHub Desktop at the
  top. Verified zero-I/O axis no longer duplicates the midpoint label.
  The app was left paused. The lower inspector content was accessible
  but needed substantial scrolling, and a transient/persistent visual
  row paint overlap was observed at the bottom of the scrolled list
  (Calendar label with overlapping Zalo metadata), despite correct
  earlier accessibility ranking. Root cause not verified. Do not mark
  UI acceptance complete; reproduce and fix during Phase 26 final
  layout/scroll QA before Phase 27. Native narrow/dark and Windows
  runtime remain unverified; no process or file mutation performed.

### Phase 26.10 — final layout and popup QA (in progress)

- Application inventory uses twelve rows per page, no nested list scroll;
  the page clamps after observed-only filtering or changing sort. The
  selected inspector is divided into Details, Activity and Processes, using
  accessible radio controls. Sampling switches to Activity, bundle size
  remains available in Details when paused, and closing the inspector
  leaves the inventory and live controls intact. Narrow layouts put the
  selected inspector first and the unselected prompt after the list.
- Shared menu placement measures content and clamps to the viewport,
  flips near the lower edge, and dismisses on outside scrolling.
  Dropdown triggers toggle reliably; native anchored popovers follow
  scroll or close when the anchor leaves the viewport.
- TypeScript, targeted ESLint, 159 frontend tests (44 files), contract
  generation check, and architecture boundaries passed. Added pagination,
  inspector navigation and menu viewport/toggle regression cases.
- Targeted Chromium and WebKit Playwright tests (context menu and system
  inventory) failed at browser launch, before assertions. Vite production
  build passed with a 507.16 kB advisory main chunk size. Native release
  build and visual verification pending; the previous row paint fault is
  not yet confirmed resolved on native WebKit. No Storage changes.
- Native macOS release build completed in 1m 38s; Rust formatting check
  passed. Preview installation and native visual acceptance await restart
  confirmation. Existing unrelated glass/design-system working changes
  were preserved outside the Phase 26.10 commit.
- Native Phase 26.10 preview installed after explicit restart approval;
  ad-hoc code signature verified and application relaunched normally. On
  the wide macOS window, inventory discovered 107 apps, observed-only
  yielded 18 apps and RAM sorting placed ChatGPT (2.7 GB), Zalo (1.3 GB)
  and Luminar (919.4 MB) first. The selected ChatGPT inspector reported
  24 matched processes and CPU, resident RAM and I/O charts. Details,
  Activity and Processes switching worked. Scrolled to the bottom of
  page 1 (all twelve rows visibly distinct), then advanced to page 2
  (13–18 of 18; Next disabled). Dark mode screenshot showed Calendar
  and all adjacent rows with correct matching metadata; prior row
  overlap did not recur in this scenario. No claim of universal
  compositor correctness.
- Dark-mode Folder options and right-click File actions rendered opaque,
  above the file canvas; Escape dismissed each. Opened and closed the
  File operations and Archives dialogs and command menu without
  executing any operations. Original Light appearance and Explorer
  workspace restored. The window remained in its wide native state;
  narrow-window visual acceptance and Windows runtime are still pending,
  as are Playwright assertions previously blocked at browser launch.
  No protected files were modified. Phase 27 scope remains unchanged.
