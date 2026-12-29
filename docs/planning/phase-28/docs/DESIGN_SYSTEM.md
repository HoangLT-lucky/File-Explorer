# Design and UI specification

Reuse existing tokens first. Proposed defaults: SF Pro / Segoe UI; title 24–28 px, section 16–18, body 13–14, secondary 11–12, metrics 28–36. Sidebar 220–240 px (collapsed 56), inspector 300–360, page padding 24, card padding 16, gap 12–16, radius 12, button radius 8, dialog radius 16, rows 40–44. Minimum window 900×600; target 1440×900. Icons: one outline family, 16 px actions, 18–20 navigation, 24 cards, 32–48 empty states. Animation 150–250 ms, respect reduced motion.

Light: background #F5F6F8, surface #FFFFFF, border #E2E5EA, text #18202C. Dark: #111318, #1C2028, #303640, #F1F3F5. Semantic primary #3478F6, success #16A34A, warning #D97706, danger #DC2626; adjust for contrast. Never use color alone. Liquid Glass only for suitable navigation/toolbars/dialogs, opaque readable data surfaces. Preserve existing top menu visibility setting and disk selection across modules.

## Navigation and screens

Main sidebar: Workspace (Overview, Explorer, Gallery, Search); Storage (Overview, Disk Usage, Large Files, Duplicates, Smart Cleanup); System (Process Monitor, Applications); Preferences (History, Settings). Smart Cleanup secondary tabs: Overview, Scan Results, Optimization, History, Settings.

| Screen       | Layout and controls                                                                                                 | Icons                                         |
| ------------ | ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Overview     | Drive selector, capacity bar, scan mode, start scan                                                                 | hard-drive, scan-search                       |
| Scan         | Current stage, files scanned, elapsed, candidates, pause/cancel; indeterminate progress if total unknown            | pause, circle-stop                            |
| Results      | Summary metrics, expandable categories, sortable virtual table, risk/app/age/size filters, inspector, review footer | filter, layers, shield-check                  |
| Inspector    | Path, allocated/logical size, rule evidence, impact, protection, recovery limitations                               | info, lock                                    |
| Review       | Exact operation, selected count, skipped items, estimated recovery, confirm/cancel                                  | shield-alert, trash-2                         |
| History      | Completed/partial/failed actions, actual free-space delta, restore where supported                                  | history, rotate-ccw                           |
| Optimization | Growth chart, recovery target, advisor, migration, archive, cloud status                                            | trending-up, arrow-right-left, cloud, archive |
| Settings     | Exclusions, schedule, resource limits, low-space threshold, immutable safety policies                               | settings                                      |

States: idle, preparing, scanning, paused, cancelling, completed, partial, failed; empty, loading, permission denied, unavailable drive, unsupported capability. Context menu: reveal, inspect, exclude, review eligible action; no force delete. Dialogs show consequences and keyboard focus; Escape cancels where safe. Test 900×600 through 4K, Retina and Windows 100–200% scaling, dark/light contrast, truncation, hover/focus/disabled states, reduced motion and keyboard navigation.
