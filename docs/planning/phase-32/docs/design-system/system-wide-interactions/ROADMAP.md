# Implementation sequence

## MOTION-01 — Audit
Inventory actual UI stack, existing tokens, component variants, states, OS support, performance baseline and screenshots.

Dependencies: none

## MOTION-02 — Foundations
Map proposed tokens to current UI stack; semantic colors, glass, typography, density, motion, focus and OS preference adapter.

Dependencies: MOTION-01

## MOTION-03 — Motion engine
Implement shared interruptible transition primitives, lifecycle cleanup, direct manipulation, reduced motion and deterministic tests.

Dependencies: MOTION-02

## MOTION-04 — Glass renderer
Shared native/soft/solid surfaces, opaque fallback and contrast tests; no fake platform-native claims.

Dependencies: MOTION-02

## MOTION-05 — Shared elements
Buttons, inputs, controls, navigation indicators, scroll areas; all component variants and interaction states.

Dependencies: MOTION-03, MOTION-04

## MOTION-06 — Overlays and feedback
Menus, popovers, tooltips, dialogs, notifications, progress, skeleton, retry and failure states.

Dependencies: MOTION-05

## MOTION-07 — Application shell
Sidebar, toolbar, breadcrumbs, tabs, split panes, inspector, status bar.

Dependencies: MOTION-05, MOTION-06

## MOTION-08 — Explorer and photography
Files, tree, search, selection, drag/drop, gallery, previews, compare and metadata.

Dependencies: MOTION-07

## MOTION-09 — Storage and operations
Drive selection, treemap, charts, scans, cleanup, copy/move, archives and job queues.

Dependencies: MOTION-07

## MOTION-10 — Monitor and settings
Live metrics, process list and safe controls; appearance, shortcuts, permissions, preference persistence.

Dependencies: MOTION-07

## MOTION-11 — Cross-platform verification
Real OS testing of scale, theme, keyboard, a11y, fallback, performance and rapid interrupted interactions.

Dependencies: MOTION-08, MOTION-09, MOTION-10

## MOTION-12 — Release audit
Component matrix coverage, visual diffs, safety invariants, no unused animations, no regression; rollout behind existing feature strategy.

Dependencies: MOTION-11
