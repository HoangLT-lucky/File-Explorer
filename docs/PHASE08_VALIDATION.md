# Phase 08 — Core File Explorer

Updated 2026-12-12. Core explorer integration is implemented and locally verified on macOS ARM64. Windows runtime and native assistive-technology qualification remain open. This execution phase follows the user's Phase 08 scope; the original Phase 00 roadmap numbering remains historical.

## Scope and acceptance

The native directory workspace consumes the existing Rust filesystem engine. Back/Forward, Parent, Home, Refresh, editable addresses, native-path breadcrumbs, bounded history, favorites, mounted drives and recent locations are available. The main desktop navigation controls delegate to the active primary directory. Search changes preserve its current folder. Independent secondary panes retain their own selection and navigation.

Six views share virtualized rendering: list, details, grid, compact, column and gallery. Column mode retains one navigable, virtualized ancestor pane; newly visited folders inherit the active view unless they have saved preferences. Gallery presents file icons and selected-file metadata; media decoding is outside this phase. Details supports configurable/reorderable/resizable Name, Type, Size, Created, Modified, Extension, Permissions, Tags and Rating columns. Unix mode bits are displayed when known; other platforms use observed read-only information. Tags and ratings explicitly show unavailable values, and sorting those unsupported values is disabled.

Global sorting, substring filtering, hidden visibility, folder-first ordering and grouping by type/extension run in Rust before pagination. Grouping preserves the selected secondary sort and uses an explicit group label in each row. Selection supports click, modifier toggles, Shift ranges, keyboard movement, Select all and Invert. Range/complement selection avoids allocating a 100,000-element set. Extension visibility does not change identity or directory navigation. Per-folder view/column/sort/group/visibility preferences, 30 favorites and 30 recent locations persist in validated local storage; history is bounded to 100 locations per mounted pane.

## Architecture, cancellation and limits

- Native-path byte/code-unit arrays remain authoritative, including breadcrumb ancestors. Display labels never reconstruct observed paths.
- Scans run on existing bounded workers, behind a read-only Tauri adapter. Two browse operations may be active; scans have a 30-second deadline.
- `cancel_browse` signals the request-specific token, checked at the bridge's 50 ms polling boundary. Navigation, query changes, refresh and unmount abort obsolete work. Generation checks reject late completions, even if the transport still responds after abort.
- `release_browse` releases retired snapshots before replacement navigation. Late obsolete completions release their newly created snapshots. Column mode retains at most one ancestor; pane teardown releases it.
- The native engine retains its existing global 128 MiB accounting budget, 200,000-entry cap and snapshot expiry. Partial results remain labeled. Concurrent large panes/ancestor snapshots can exhaust the shared budget and return partial results; there is no disk-backed overflow implementation.
- Each viewport retains at most 12 buckets of 256 entries (3,072 entries), with only visible rows plus overscan mounted. One outstanding page request per viewport coalesces rapid scroll destinations. The cache accepts byte-limited short pages and responses spanning buckets; it never assumes every native page contains 256 entries.
- Count bounds are not a fixed byte bound for serialized paths. Long native paths cost more per cached entry. Full-directory metadata never crosses IPC in one response.
- Selection is scoped to a snapshot and reset after sort/filter/refresh. There are no new file mutation commands.

## Verification

- TypeScript, explorer-scoped ESLint/Prettier, generated contract consistency, architecture boundaries and production frontend build passed. The full `pnpm check` passed before an unrelated untracked `skills/stageshow` tree appeared. On the final run, repository-wide ESLint reported 63 errors and 21 warnings in that tree; those files were left untouched. Final code lint/format checks exclude only that unrelated directory.
- 26 frontend unit/component tests passed, including native-path breadcrumbs, Windows drive/UNC handling, malformed preferences, short-page caching, 100,000-entry selection/cache bounds, cancellation IPC identity and snapshot release.
- 82 Rust unit/integration tests passed. New tests verify grouping with secondary sort/hidden filtering and repeated 100,000-entry navigation, descending sorting, filtering, last-page access and zero accounted memory after release.
- All 66 browser tests passed. The 60 existing browser regression tests passed in Chromium and WebKit after adapting the native workspace checks to continuous scrolling and the view selector. Six core explorer cases cover the 100,000-entry viewport, rapid navigation/stale responses, favorites/preferences, all view modes, column drill-down, cancellation and configurable columns. Subsequent transport pages deliberately contain only 37 entries to exercise short-page handling.
- A real disposable 100,000-file filesystem benchmark passed. Full scan plus global name sort took **533.99–641.81 ms** across recorded warm/process-cold samples; all-page traversal took **12.54–14.19 ms**. Maximum process RSS was **53,854,208 bytes (51.36 MiB)**; accounted snapshot reservation was **112,004,096 bytes**. Every release asserted zero accounted bytes; warmed repetitions did not increase peak RSS. OS caches were not forcibly cleared. [Raw evidence](benchmarks/phase08-native.json).
- Renderer measurements are recorded separately in [phase08-renderer.json](benchmarks/phase08-renderer.json): maximum 22 mounted file rows and 1,810 retained entries during the measured scroll sequence (3,072-entry cache cap). Chromium heap grew from 8,335,604 to 31,246,508 bytes without forced GC; this includes the injected fixture transport. The browser transport is injected and synthetic; it is not evidence of real native 100,000-file UI latency. Chromium heap measurements do not force GC and are not process-tree RSS. WebKit does not expose that heap counter.
- Native macOS debug-shell smoke passed: 120 frames, eight scripted interactions, workspace restoration and an active background job; maximum observed frame gap 28 ms. [Smoke evidence](benchmarks/phase08-native-smoke.json). This smoke is a startup/IPC test, not a 100,000-file native UI soak.
- Browser fixture screenshots were visually inspected for legibility and overflow. No native screen-reader audit is claimed.

## Security and remaining qualification

IPC versions, main-window identity, request IDs, sorting/grouping values and absolute native paths are validated. The new commands only cancel/release in-memory reads; they cannot mutate filesystem contents. Directory names and local preferences render as text. No decoder, external upload, remote image fetch or arbitrary script execution is introduced. The diagnostic transport route is development-only; production builds eliminate it.

Windows runtime remains unverified here. `.github/workflows/validate.yml` runs native Rust/build/smoke/filesystem benchmarks on Windows x64 and browser tests on Windows; optional Windows ARM64 remains separately gated. Native screen-reader checks, a real native 100,000-file renderer/process-tree soak, media previews, catalog-backed tags/ratings, full ACL rendering, disk-backed snapshots and durable per-tab history are remaining qualification/integration work. Cancellation cannot forcibly interrupt an operating-system filesystem call that is already blocked. Local storage preferences are device/webview-local and fall back to session state when storage is unavailable.

## Follow-up: project skill placement — 2026-12-12

At the user's request, the previously untracked Stageshow checkout was preserved under ignored `.tooling/skill-sources/benjitaylor-skills`. Its 372 tracked skill files were vendored unchanged into `.agents/skills/stageshow`, with license/notices and source revision recorded. The separate skill examples now have explicit lint/format exclusions; the explorer's checks retain their existing scope and rules. The earlier lint conflict above describes the pre-move validation run.

After relocation, the full `node scripts/run.mjs pnpm check` passed: TypeScript, repository-wide ESLint/Prettier, all 26 frontend tests, generated contract consistency and architecture boundaries. Skill-file integrity was verified against the original checkout; no nested Git repository is included in the commit.
