# Phase 06 validation — Desktop Application Shell

Implemented on 2026-12-06, macOS ARM64. Scope and architecture are documented in
[Desktop shell](DESKTOP_SHELL.md). This phase does not authorize Phase 07 work.

## Acceptance and evidence

| Requirement                                               | Implementation / verification                                                                                                                          |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Native title bar and complete shell layout                | Tauri native decorations; tabs, toolbar/address/search, left navigation, main content, preview/properties, status and background task drawer           |
| Startup / shutdown                                        | Restore and validate workspace; frontend readiness handshake; save-before-exit, cancel jobs, drain/checkpoint storage; native smoke exits successfully |
| Window size / position / state                            | Rust captures logical geometry, restores only reachable positions, retains normal geometry while maximized; validated layout persisted in SQLite       |
| Resizable / collapsible panels                            | Pointer capture and arrow-key resizing; bounded widths; persisted visibility; component and Chromium/WebKit tests                                      |
| Commands / shortcuts / menus                              | Shared registry, platform modifier conventions, native File/Edit/View/application menus, keyboard context menu with restored focus                     |
| Notifications / error boundaries / loading / empty states | Bounded notices, retryable save/connection errors, recoverable panel/root render boundaries and explicit content states                                |
| Offline / unavailable volume states                       | Browser network events; native bounded volume discovery, partial/unavailable status and retry; component tests                                         |
| Typed Rust ↔ TypeScript IPC                               | Rust schemas generate TypeScript types and CSP-safe validators; drift check; request validation and capability allowlist                               |
| No filesystem business logic in React                     | Components render controller state; native provider and storage worker own filesystem/database work; dependency boundary check passes                  |
| Responsiveness during background jobs                     | Release Tauri app: real bounded Rust CPU job, 120 frames, 8 successful React tab interactions; save/restore roundtrip                                  |

## Checks run

- `pnpm check`: TypeScript, ESLint, Prettier, 9 frontend/contract tests, generated-contract drift and dependency boundaries passed.
- `cargo fmt --all -- --check`: passed.
- `cargo clippy --workspace --all-targets --locked -- -D warnings`: passed.
- `cargo test --workspace --locked`: all Rust unit/integration/doc-test suites passed, including new workspace durability and layout bounds tests.
- `pnpm test:e2e`: Chromium and WebKit passed. Coverage includes pointer/keyboard resizing, tab creation, menu focus, offline feedback and bounded virtualization.
- `pnpm desktop:build`: optimized native application built successfully.
- `pnpm desktop:smoke`: native startup/storage/renderer/shutdown and shell probe passed. Full metrics in [native probe](benchmarks/phase06-native-smoke.json).

The initial sandboxed browser/native runs could not access localhost/macOS window services.
Reruns with those environment restrictions lifted passed. A WebKit menu focus defect found
by E2E testing was corrected before the passing rerun.

## Measurement interpretation

Final release run: 120 frames, maximum frame interval **33 ms**, eight successful tab
interactions, one active native background job, successful tab restoration, and exit code 0.
Native startup, probe and shutdown completed in 2,954 ms. Chromium and WebKit layout
screenshots were inspected; the shell panels and status bar rendered without clipping.

The probe measures requestAnimationFrame intervals and React click handling in the real
native webview while a Rust worker executes a synthetic CPU job. It also saves/restores tabs
through SQLite. The threshold is 250 ms maximum frame interval, 120 frames, at least one
active job, eight successful interactions and a successful restore. This is a responsiveness
smoke test, not a claim of a universal frame-rate or large-directory benchmark. Existing
scheduler memory/admission bounds and frontend DOM bounds remain in force.

## Security review and remaining qualification

Only the main window can invoke shell commands. Requests reject unknown fields and invalid
protocol IDs. Workspace bounds are validated; native geometry is sampled in Rust. SQLite
access runs on the existing bounded storage worker. Native volume discovery has single-flight
admission and bounded display-only output. No arbitrary file mutation, shell or network
capability was added. The probe-report command is smoke-only; simulation uses normal job
admission/cancellation limits. No user files are modified by the smoke test.

Windows execution, monitor hot-plug/mixed-DPI placement, and native assistive-technology
qualification remain unverified locally; the existing Windows/macOS validation matrix is
retained. Only the main window is persisted. File enumeration, selected-file preview,
indexed file search and separate independent windows remain integration work. The global
search currently searches workspace locations. A force kill may lose the last debounced
workspace edit. Volume refresh is explicit rather than a hot-plug subscription.
