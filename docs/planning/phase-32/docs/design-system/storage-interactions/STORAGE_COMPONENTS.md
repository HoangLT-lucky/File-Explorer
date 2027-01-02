# Storage component matrix

All entries extend MOTION-09 and INT-060–INT-066 in the system-wide package. Use its existing motion and accessibility tokens.

| ID | Component | Visual data | Motion | Acceptance |
|---|---|---|---|---|
| STO-EL-01 | Volume selector | Drive icon, label, type, mount state, capacity | Anchored menu and content swap; preserve per-volume selection (fast) | Stable volume ID; cancel or isolate previous scan |
| STO-EL-02 | Volume card | Used, available, total, filesystem and status | Selection color and focus ring (micro) | Unknown capacity shown as unknown |
| STO-EL-03 | Capacity bar | Used/available/reserved segments only when known | Bounded width interpolation; exact numbers immediate (chart_max) | No double-counting; distinguish free and available |
| STO-EL-04 | Category breakdown | Category bars, exact bytes and legend | Stable color, bar transitions and category selection (chart_max) | Unknown/unclassified remains explicit |
| STO-EL-05 | Donut chart | Nonoverlapping category distribution | Bounded arc transition; no repeated spin (chart_max) | Legend and accessible table; denominator disclosed |
| STO-EL-06 | Capacity warning | Low available space status | Static warning and optional fade (micro) | Threshold configurable or documented |
| STO-EL-07 | Storage history | Timestamped snapshots, used/available | Plot actual sample updates; no extrapolation (chart_max) | Only show history if captured; gaps explicit |
| STO-EL-08 | Filesystem details | Mount path, filesystem, encryption when available | Inspector reveal (panel) | No inferred support or security status |
| STO-EL-09 | Drive disconnection | Unavailable and reselect action | Status update; retain stale data only labeled (fast) | No destructive action on missing volume |
| STO-EL-10 | Scan scope picker | Volume, folder, exclusions, hidden files policy | Standard popover and focus (fast) | Validate authorized scope; protect system paths |
| STO-EL-11 | Scan progress | Visited count, scanned bytes, phase, elapsed | Real determinate bar or indeterminate feedback (micro) | Never invent percentage, total or ETA |
| STO-EL-12 | Scan pause/resume/cancel | Job controls and state | Instant feedback; wait for genuine acknowledgement (press) | Expose unsupported controls as unavailable |
| STO-EL-13 | Scan results status | Complete, partial, cancelled, error, stale | Meaningful icon and text change (micro) | Show inaccessible and excluded counts if known |
| STO-EL-14 | Scan activity log | Errors, permissions, skipped paths | Reveal and filter; virtualized (panel) | Redact unnecessary details in exported logs |
| STO-EL-15 | Treemap | Area proportional to selected byte metric | Stable layout, bounded transition, no decorative motion (reflow) | Exact size and share in tooltip/table |
| STO-EL-16 | Treemap selection | Hover, focus, selection and category colors | Outline and tint without shifting nodes (micro) | Labels legible in dark/light; no color-only encoding |
| STO-EL-17 | Treemap drill-down | Directory navigation and breadcrumbs | Directional content transition or instant reduced motion (standard) | Preserve path and correct parent context |
| STO-EL-18 | Treemap zoom/pan | Direct manipulation and reset | Anchor under pointer; no latency-inducing easing (instant) | Keyboard equivalent and zoom reset |
| STO-EL-19 | Treemap legend | Category filters and units | Tint/selection with keyboard focus (micro) | Stable semantic categories; filters never mutate file data |
| STO-EL-20 | Treemap tooltip | Name, path, exact metric, percent, type | Hover intent and fade (micro) | Never obscure selection; equivalent keyboard access |
| STO-EL-21 | Directory tree | Path, size, children, protected status | Chevron rotation; virtualized expansion (fast) | Do not recursively animate rows |
| STO-EL-22 | Sunburst optional | Hierarchical area view and breadcrumb | Bounded drill-down; alternate table (reflow) | Only adopt after readability/performance audit |
| STO-EL-23 | Large file table | Name, path, size, type, modified, status | Stable sort, selection and visible row updates (micro) | Virtualized; distinguish logical and allocated bytes |
| STO-EL-24 | Largest folder table | Folder aggregates and scan completeness | Stable row sorting, no mass entrance (micro) | Partial aggregate clearly labeled |
| STO-EL-25 | Duplicate groups | Group size, file paths, confidence/evidence | Expandable group and selection (fast) | Verify duplicates by content; never default-select all copies |
| STO-EL-26 | Unused file view | Last-access evidence or unknown | Filter changes without layout animation (micro) | Never infer unused from missing/unreliable access time |
| STO-EL-27 | File type filter | Category chips and result counts | Selection feedback (micro) | Counts from actual filtered results |
| STO-EL-28 | File inspector | Size, type, metadata, open/reveal actions | Slide/fade with current selection (panel) | Guard file existence; show unavailable metadata |
| STO-EL-29 | Protected item indicator | Lock icon and explicit explanation | State tint only (micro) | Backend protections mandatory |
| STO-EL-30 | Cleanup recommendation | Reason, candidate size, confidence, risk | Expandable detail; no attention-grabbing pulse (fast) | Estimate not guaranteed freed space |
| STO-EL-31 | Cleanup selection | Checkbox, count, selected bytes | Immediate selection state (micro) | No protected target or hidden automatic selection |
| STO-EL-32 | Reclaimable summary | Estimated bytes and affected count | Bounded visual bar only; exact figures update immediately (chart_max) | Deduplicate overlapping selections; note uncertainty |
| STO-EL-33 | Cleanup confirmation | Scope, candidate list, recovery method, cancel | Shared confirmation dialog (dialog) | Revalidate targets and explicit confirmation; prefer trash |
| STO-EL-34 | Cleanup execution | Actual progress and item outcomes | Real progress; no fake completion animation (micro) | Handle cancellation, partial success and failure |
| STO-EL-35 | Cleanup receipt | Succeeded/failed/skipped and observed free-space change | Status reveal after verified results (fast) | Report observed delta separately from candidate estimates |
| STO-EL-36 | Exclusions editor | Path/rule, reason, validation status | Shared input and list states (fast) | Protected paths cannot be overridden by UI |
| STO-EL-37 | Restore/trash view | Recoverable items and recovery state when supported | Shared list and confirmation interactions (fast) | No promise of restoration when unavailable |
| STO-EL-38 | Storage empty/error | No volume, empty folder, access denied, retry | Simple fade only (fast) | Explain actual cause; actionable retry or permissions |
| STO-EL-39 | Storage toolbar | Scan, refresh, filter, view, scope | Shared button/toolbar primitives (fast) | Disable unavailable actions; keep focus |
| STO-EL-40 | Storage settings | Units, display options, scan policy, thresholds | Shared settings transitions (fast) | Persist via existing preference layer |
