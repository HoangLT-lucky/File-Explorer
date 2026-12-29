# Phase 27 — Storage redesign

The goal is an original, clear, sidebar-first storage workspace using the
shared System Monitor typography, icons, charts and opaque surfaces. Do not
present observed logical bytes as available or guaranteed reclaimable space.
No change may weaken existing protected-path, identity, preview, confirmation,
or Trash-only cleanup rules.

| Milestone | Scope                                                    |
| --------- | -------------------------------------------------------- |
| 27.1      | Storage overview and navigation                          |
| 27.2      | Drive selection and disk usage                           |
| 27.3      | Large files and folders                                  |
| 27.4      | Duplicate files                                          |
| 27.5      | Old and unused files                                     |
| 27.6      | Developer storage and caches (read-only discovery first) |
| 27.7      | Cleanup review and exclusions                            |
| 27.8      | Performance and automation                               |
| 27.9      | Final UI/UX and runtime audit                            |

## 27.1

- One left-hand storage section list, grouped by Analysis, Find files and
  Cleanup; shared icons and explicit current selection. Removed the hidden
  title-select menu. Compact rail has an accessible Open storage sections
  action; narrow drawer closes when a destination is selected.
- Overview retains real mounted-volume capacity, explicit analysis scope,
  latest scan coverage/distribution, and read-only navigation shortcuts.
  The Cleanup Review workflow now has its own page, separate from the
  reference-only Review Queue. Queue count is not a reclaimable estimate.
  Selection of a volume does not launch a scan or retarget cleanup.
  Storage History does not display scan controls.
- Existing scan identity, mount checks, cancellation, exclusions and
  cleanup confirmation functions remain unchanged. No new native commands
  or file mutations were introduced.
- Updated unit and integration coverage for sidebar, collapsed rail,
  overview shortcuts, independent cleanup scope and storage section
  switching. TypeScript, scoped ESLint, 159 frontend tests (44 files),
  contract check, dependency boundaries and Vite build passed.
  Vite reported the existing main chunk size advisory (507.83 kB).
  Updated Playwright navigation fixtures and added a narrow-width case.
- Native build and runtime visual checks pending.
- Native release compiled in 1m 38s, installed with restart approval,
  signature verified. Wide macOS Light and Dark views visually checked.
  Inventory showed 11 mounts (4 primary, 7 technical); choosing Common
  updated the capacity to 200 GB total, 97.6 GB available, and 51.2% used,
  with background tasks idle. Cleanup Review shortcut opened the original
  current-folder scope, not Common volume, and no scan was triggered.
  Compact rail restored the sidebar, Duplicate Files opened its own scope,
  and returning to Overview retained Common as the analysis target.
  Original Light mode restored; Overview left open. No files were moved
  or deleted.
- Narrow-width Playwright and duplicate-scope tests attempted on Chromium
  and WebKit; all four blocked at browser launch (Mach-port permission
  and abort errors). Narrow native window and Windows runtime remain
  unverified. At the current sidebar width the longest exclusions label
  is ellipsized; shorten/polish it and singular queue copy in 27.2.
  Existing unrelated glass/design-system worktree changes remain unstaged.

## 27.2 — Drive selection and disk usage

- Mounted-volume rows show verified utilization, available capacity and
  mount type; stale or unavailable capacity remains unknown. Capacity
  preview and current-folder scan target remain separate, and changing the
  target does not trigger a scan.
- Disk Analyzer has explicit focused folder and path, Parent and Scan root,
  a grouped chart switch, page-local chart/list colors from the shared
  System Monitor chart palette, directory logical-size shares and a neutral
  remainder for direct files and directories outside the displayed page.
  Empty scans have a distinct state. Category and age distributions are
  sorted by bytes and arranged responsively.
- Corrected the generic failed scan label, shortened the sidebar label
  while retaining its accessible name, and corrected singular queue copy.
  No Rust scan, exclusion, identity, cancellation or cleanup changes.
- TypeScript, scoped ESLint, generated contracts, dependency boundaries,
  and 161 frontend tests (44 files) passed. Updated targeted E2E assertions.
  Six Chromium/WebKit E2E runs were blocked at browser launch by the
  environment; no successful browser E2E results are claimed.
- Native release compiled in 1m 37s, and signed preview installed with
  approval. Light Overview showed 11 mounts (4 primary, 7 technical).
  Common selection showed 97.6 GB available, 51.2% used, and did not start
  a scan. In a separate test tab, the existing shell fixture returned
  101 B logical, 12.3 KB allocated, 3 files, 2 folders, zero errors.
  Sunburst and Treemap each showed 36 B / 35.6% for each child, plus 29 B
  direct files. Drill-down and Scan root worked; Dark chart palette and
  matching legend verified. The original tab and Light mode were restored.
  A saved test scan was added to local history; no files were moved or
  deleted. Dark Treemap text on light tile colors needed higher contrast
  and root path was repeated; a follow-up polish adjusts both.
- Native narrow-window, Windows runtime, and physical drive disconnect
  remain unverified; existing safety regressions ran in frontend tests.
- Follow-up polish passed TypeScript, scoped ESLint, all 161 frontend tests
  and Vite release build (existing 507.90 kB main chunk advisory).
  Signed native release rebuilt in 1m 37s and installed with fresh
  approval. Repeated the fixture scan and visually verified dark text
  on bright Treemap tiles, light text on the neutral tile, and a single
  focused path with "Analyzed folder" label. Restored Light, original
  CV tab, and Storage Overview. Test scan history now includes two
  fixture runs; the previously scanned target is explicitly labeled.

## 27.3 — Large files and largest folders

- Large Files has a grouped name/type/minimum-size toolbar, page-size
  bars, type-specific icons, compact reveal/review buttons, and a responsive
  metadata evidence inspector. A filter or page change immediately drops
  the previous selection and actions; identity/offset mismatches are rejected.
  The chart continues to represent the displayed page only. Retry is explicit
  on failed observations.
- Name substring, category, and minimum logical bytes filters now run in
  the application layer over the retained scan catalog _before_ slicing the
  128-item page. Bounded optional IPC fields are validated; old requests
  remain compatible. Filtered matches from a truncated catalog are marked
  partial; the catalog is not a complete file inventory. Rank remains
  descending logical size. Changes do not initiate a filesystem scan or
  grant a new filesystem capability.
- Largest Folders has local filtering/sorting on up to 128 ranked folders,
  optional chart, logical share bars, counts, and icon actions for drilling
  into the scan or opening the folder. The UI explicitly notes overlapping
  nested folder totals; unknown allocation is not treated as zero.
- Metadata inspector is read-only; full file content preview remains in the
  existing Explorer snapshot-bound preview flow. Native file reveal continues
  through the existing serial/object-identity check. No direct deletion,
  automatic cleanup, or new file access was added. The previously observed
  metadata is not current-file verification.
- Rust disk usage tests: 11 passed, including filtered result ranking,
  combined name/type/minimum size, and pagination. Clippy with warnings
  denied for application/desktop, formatting, contract regeneration/check,
  boundaries, TypeScript, and scoped ESLint passed. Frontend: 164 tests across
  45 suites passed on rerun; first run had a transient unrelated drive
  reconnect timing failure (monitoring.test.tsx). Four targeted Playwright
  Chromium/WebKit runs blocked at browser startup (permission/abort).
  Native release and visual verification pending.
- Native release rebuilt in 1m 44s, signed, installed with restart approval,
  and launched successfully. Native fixture: 138 synthetic files, 2 folders,
  140 entries checked, zero errors/exclusions, 3.2 MB logical. Large Files
  displayed 128 of 138 first, then 129–138. Searching for the 4-byte
  needle-small.txt from the first page returned exactly one result; it was
  also verified on page two. The evidence inspector displayed the file's
  size, category, path, and filesystem timestamps. Minimum 1 MB matched two
  files; Archives plus minimum 1 MB matched only the synthetic 2 MB entry.
  Chart toggled and selection was cleared on filter changes. Dark Largest
  Folders visually showed 61.9% and 38.1% of scan bytes, separate allocated
  sizes, and 1/137 files. Allocated sort option and Media search worked;
  clicking the chart drilled into Media in Disk Analyzer. Original Light
  mode, CV tab, and Exclusions screen restored without changing scan
  preferences. A test scan is retained in local history; the isolated
  synthetic fixture remains in ignored artifacts. No user file was moved
  or deleted, and no review reference added.
- Expanded Rust application suite 57/57 passed; desktop core tests
  31 passed, 2 ignored, 2 failed (decoded bitmap comparison and isolated
  camera/tag helper). The failures are outside the changed storage modules;
  their root cause was not established. Targeted native usage tests passed.
  Investigate helper-dependent tests before closing the full regression gate.
  Browser E2E, narrow-window native, and Windows runtime remain unverified.
  Direct file content preview remains the existing Explorer flow.

## 27.4 — Duplicate Files

- Four icon-labeled match-category cards report group counts, not bytes
  that can be recovered. Exact content, similar photos, same filename,
  and hard links retain separate native matching semantics. Empty scans
  display zero counts; review-only groups have no Trash action.
- Match group navigation has direct bounded numeric jumps as well as
  previous/next; comparison members have direct index selection with the
  currently retained file excluded. Left/right swapping and optional
  previews remain native comparison requests, not client-side proposals.
- The comparison distinguishes file name, relative path, size, date,
  image dimensions, actual keep side, and advisory suggested keeper.
  The confirmation separates keep and Trash destinations with icons,
  an opaque modal surface, and the existing pair-bound proposal and
  explicit confirmation. No automatic selection, deletion, new IPC,
  relaxed protection, or filesystem mutation was introduced.
- Scan settings and keeper preferences have distinct responsive sections.
  Changing scope remounts the workspace and immediately drops all
  prior comparison and proposal state, even outside the Storage view.
- TypeScript, scoped ESLint, contracts, dependency boundaries, and 167
  frontend tests (45 suites) passed; six duplicate-specific tests cover
  options, cancellation, invalidation, direct jump, empty result and scope
  transition. Four Playwright Chromium/WebKit attempts blocked during
  browser launch before assertions could run.
- Probed an existing signed isolated macOS media helper with a small
  synthetic bitmap: signature verification succeeded, but process exited
  134 with no output in the command environment. The two helper-dependent
  regression failures from 27.3 cannot be resolved by this probe alone;
  no change to sandboxing or fallback behavior. Native comparison check
  remains necessary.
- Vite production build passed (existing main-chunk size advisory).
  Native release build succeeded in 1m 37s. Installation and native
  fixture verification await restart approval.
