# Add named workspace layouts and reversible content maximization

## Branch and scope

- Branch: `feature/phase-7-workspace-layouts`
- Stacked base: `feature/phase-7-storage-analysis` at `8db4a82`.
- If the storage branch is merged first, target `main` after updating the base.
- Phase 07.3 remains incomplete. This PR implements workspace panel customization only.

## Problem and resulting behavior

Users could resize panels but could not name and reuse an arrangement or temporarily maximize content while preserving the previous layout. Dual-pane browsing also leaked across workspace changes.

The toolbar now exposes a Layouts menu and a Maximize content action. For example, a user can save a dual-pane arrangement as “My comparison,” switch to Gallery, return to Explorer with dual panes restored, and reapply the named arrangement after restarting. Maximizing content hides panels temporarily; restoring them preserves their widths and visibility preferences.

## Implementation

- Six panel presets: general browsing, photography, media preview, storage analysis, advanced search and dual-pane productivity.
- Save, apply and remove up to 20 named layouts; names are trimmed and limited to 60 characters.
- Save sidebar and inspector widths/visibility and dual-pane preference. Dual panes apply to Explorer.
- Preserve dual-pane preference with the existing workspace-specific panel arrangements.
- Restore panels through the toolbar or Escape. Panel buttons, shortcuts and native panel-menu commands leave maximization before applying their changes.
- Dismiss the layout menu on Escape or outside click; Escape returns focus to the summary control.
- Reuse design tokens and constrain menu width/height for smaller windows.

## Persistence and safety

Named layouts use `explorer.named-layouts.v1` in device-local webview storage. Validation rejects malformed values, arrays, unsafe names, unexpected fields, invalid panel dimensions and excess records. Reads above 64 KiB are ignored. Legacy workspace panel arrangements without a dual-pane field remain valid.

Duplicate names produce feedback rather than overwriting an existing arrangement. Failed writes show an error and do not create a supposedly saved entry. Applying a layout copies only explicitly allowed panel fields into the shell. Layout operations do not read, move or delete source files and do not alter filesystem permissions.

No Rust, database schema, dependency or IPC contract change is required. Presentation preferences remain in the presentation layer.

## Validation

- 19 frontend tests passed, including valid legacy preferences and rejection of malformed/oversized collections.
- Complete 60-test Chromium/WebKit suite passed. The native-shell fixture suite was rerun after the final keyboard adjustment.
- Browser checks cover named-layout persistence across reload, duplicate names, removal, workspace isolation, reversible maximization, keyboard shortcuts, malformed stored data and storage-write failures.
- Light/dark menu bounds verified at 1024 × 768; both screenshots visually inspected.
- Production frontend build, type checking, lint, formatting, generated-contract parity and architecture boundaries passed.
- 80 Rust tests, workspace Clippy with warnings denied, and Rust formatting passed after the frontend build completed.

The first WebKit run exposed Escape not closing the menu when a click left focus outside it. Document-level dismissal fixed the issue, and the regression passed in both engines. Browser transport fixtures remain distinct from native end-to-end testing.

## Screenshots

These are browser test-fixture captures of the shared application UI, not native Tauri screenshots.

![Layouts in light appearance](../design/phase073/browser-fixture-layouts-light.png)

![Layouts in dark appearance](../design/phase073/browser-fixture-layouts-dark.png)

## Limitations and remaining work

- Named layouts are device/webview-local; SQLite-backed preference storage and multiwindow synchronization remain open.
- Layouts cover existing panels and dual-pane preference, not tabs, paths, custom columns, thumbnail sizes or filmstrip sizing.
- Presets do not implement photography decoding, metadata services, previews or indexed search.
- Native visual/screen-reader qualification and Windows runtime validation remain open. The earlier native UI-control tool failure is unresolved; no native visual acceptance is claimed.
- No new native latency, scan throughput or memory-soak benchmark is claimed for this presentation-only change.
- Media workflows, safe file transactions, duplicate verification and other Phase 7 gaps remain documented in the validation report. Phase 08 is not started.

## Review focus

Check saved-data validation, explicit shell-field application, failure messages, keyboard focus restoration, temporary maximization versus persistent panel preferences, and the distinction between layout presets and underlying feature availability.

## Documentation

README screenshots/capabilities, the Phase 07.3 validation report and roadmap were updated. This file is the complete PR description for the feature branch.
