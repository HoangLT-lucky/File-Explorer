# Implementation roadmap

Proposed sequence; reconcile with existing project phase numbering before scheduling.

## UI-01 — Research
Verify all references, licenses, dependencies and accessibility; capture evidence and distinguish inspiration from reusable code.

Exit gate: Document implementation and evidence; Pass relevant automated tests; Review light/dark and keyboard behavior.

## UI-02 — Current UI audit
Inventory existing Rust UI stack, tokens, screenshots, components and known defects; do not assume a web frontend.

Exit gate: Document implementation and evidence; Pass relevant automated tests; Review light/dark and keyboard behavior.

## UI-03 — Foundations
Define semantic tokens, typography, spacing, contrast, density and platform overrides.

Exit gate: Document implementation and evidence; Pass relevant automated tests; Review light/dark and keyboard behavior.

## UI-04 — Components
Implement shared buttons, inputs, menus, tabs, tooltips, tables, empty states and dialogs.

Exit gate: Document implementation and evidence; Pass relevant automated tests; Review light/dark and keyboard behavior.

## UI-05 — Shell
Unify sidebar, breadcrumb, toolbar, split panes and pinned versus auto-hide toolbar behavior.

Exit gate: Document implementation and evidence; Pass relevant automated tests; Review light/dark and keyboard behavior.

## UI-06 — Explorer and Gallery
Virtualize lists and thumbnails; provide RAW preview, EXIF, ratings, color labels and comparison; preserve original files.

Exit gate: Document implementation and evidence; Pass relevant automated tests; Review light/dark and keyboard behavior.

## UI-07 — Storage and charts
Unify drive selector, treemap, large files, CPU/RAM charts, legends and accessible tooltips.

Exit gate: Document implementation and evidence; Pass relevant automated tests; Review light/dark and keyboard behavior.

## UI-08 — Smart Cleanup
Preview candidates, explain reasons, show estimated reclaimable bytes and exclusions; require confirmation and revalidate targets.

Exit gate: Document implementation and evidence; Pass relevant automated tests; Review light/dark and keyboard behavior.

## UI-09 — Process Monitor
Show process identity and resource usage; prefer graceful quit; confirm force quit, warn about unsaved data and block protected processes.

Exit gate: Document implementation and evidence; Pass relevant automated tests; Review light/dark and keyboard behavior.

## UI-10 — Settings
Group preferences, permissions, exclusions and shortcuts; validate and persist changes.

Exit gate: Document implementation and evidence; Pass relevant automated tests; Review light/dark and keyboard behavior.

## UI-11 — Dialogs and menus
Standardize focus, dismissal, destructive actions, context menus and progress.

Exit gate: Document implementation and evidence; Pass relevant automated tests; Review light/dark and keyboard behavior.

## UI-12 — Motion
Use restrained transitions; support reduced motion and cancellation.

Exit gate: Document implementation and evidence; Pass relevant automated tests; Review light/dark and keyboard behavior.

## UI-13 — Accessibility and safety
Keyboard navigation, screen reader labels, contrast and backend enforcement of protection.

Exit gate: Document implementation and evidence; Pass relevant automated tests; Review light/dark and keyboard behavior.

## UI-14 — Automated testing
Run component, integration, screenshot and real-app workflows in light/dark modes and multiple scales.

Exit gate: Document implementation and evidence; Pass relevant automated tests; Review light/dark and keyboard behavior.

## UI-15 — Final audit
Review regressions, performance, platform consistency and release readiness.

Exit gate: Document implementation and evidence; Pass relevant automated tests; Review light/dark and keyboard behavior.