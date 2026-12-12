# Phase 09 — Tabs, windows and workspaces

Use Command on macOS or Control on Windows with T for a new tab, W to close, Shift+T to reopen, N for a new window and Shift+W to close a window. Drag tabs or use Alt+Left/Right while the tab strip has focus. The tab menu offers duplicate, close others and transfer to a new or existing window.

Dual pane opens an independent browser. Choose side by side or top and bottom. Synchronize browsing mirrors subsequent destinations in both directions. Each pane keeps its own history, view, sorting, visibility, selection and scroll offset. Search belongs to the tab. Layouts saves a named snapshot of the current window, including tabs and panels. Automatic recovery covers all open windows.

## Evidence on macOS arm64

- The full Playwright suite passed 78 tests across Chromium and WebKit. The 32 frontend tests and 84 Rust workspace tests passed. Type checking, linting, formatting, contract generation checks, dependency boundaries and builds passed.
- The [native test](../scripts/session-smoke.mjs) uses an isolated directory. After transferring a tab between two windows it kills the desktop process with SIGKILL after a committed checkpoint. The next launch restored eight tabs in the primary window and two in the other. After a successful process exit the next launch restored three windows and opened a fourth. The maximum observed frame interval was 21 ms over three 120-frame samples. See [native results](benchmarks/phase09-native.json).
- With 256 tabs, one single-pane directory stayed mounted. The browser fixture took [260 ms in Chromium](benchmarks/phase09-chromium.json) and [232 ms in WebKit](benchmarks/phase09-webkit.json) to create 255 additional tabs and display the active grid. Chromium heap grew about 3.8 MiB without forced collection. These measurements cover the renderer with simulated IPC. WebKit heap and native process memory at 256 tabs remain unmeasured.
- Reproduce with `pnpm check`, `pnpm rust:test`, `pnpm test:e2e`, `pnpm desktop:build` and `node scripts/session-smoke.mjs target/release/explorer-desktop`. The native CI matrix also runs the recovery harness on Windows x64. Windows runtime results remain unverified locally.

## Persistence and limits

The renderer coalesces changes at 250 ms intervals and serializes automatic checkpoints in a worker. SQLite commits window records and the manifest together. A crash can lose edits since the last successful commit. A transfer interrupted between destination and source commits can leave a duplicate. The receiver confirms persistence before the source removes a tab. Named layouts use asynchronous IndexedDB transactions. Each window fetches only layout names until a layout is selected. The browser suite checks concurrent saves, cross-window removal, migration and failed writes.

Limits are 16 windows, 256 open tabs per window, 20 recently closed tabs, 100 history entries per pane and 10,000 individual selection toggles. A window record must fit the existing 1 MiB SQLite limit. A failed save retains the earlier checkpoint and shows an error. Selection uses row positions, so changes to directory contents can change the selected items. Follow-up qualification should cover changing directories during recovery, native high-tab memory and Windows runtime behavior.
