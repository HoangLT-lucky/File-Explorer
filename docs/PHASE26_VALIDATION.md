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

## Sequential acceptance gates

| Gate  | Scope                       | Minimum acceptance before moving on                                                                                            | State       |
| ----- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| 26.0  | Native UI audit             | All workspace screenshots, control inventory, baseline limitations, before/after priorities                                    | In progress |
| 26.1  | Unified design system       | Shared primitives + semantic tokens; visual and keyboard matrix; component gallery; no duplicate library                       | Started     |
| 26.2  | Window materials            | Solid/frosted/liquid-inspired/system; OS fallback, contrast, reduced transparency/motion, opaque file canvas                   | Started     |
| 26.3  | Shell                       | Single reusable shell, independent panes/tabs, resize, layouts, focus and persistence                                          | Open        |
| 26.4  | Settings                    | Dedicated searchable desktop settings, real persisted controls, schema migrations, reset semantics                             | Open        |
| 26.5  | Top menu                    | Always visible/auto-hide/hidden; outside/Escape; persistent toggle; no layout shift or native menu conflict                    | Open        |
| 26.6  | Disk selection              | Existing volume inventory, stable IDs, independent scopes, disconnect cancellation and stale result labeling                   | Open        |
| 26.7  | Storage                     | One summary + primary distribution, interactive charts, explicit accounting; no double counting                                | Open        |
| 26.8  | Explorer/Gallery            | Existing views, RAW/video supported previews, independent panes, filters, metadata and keyboard interaction                    | Open        |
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
