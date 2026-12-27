# File Operations improvement plan

**Draft for macOS and Windows 11.** This plan covers the desktop directory browser. The observations below come from the source code and project documentation. Reproduce the reported issues in the native app before implementing fixes.

## Two workflows to get right first

1. **Move files to a known destination.** Select three files in Downloads and choose Cut. Each file shows a pending move indicator, and the status bar reads “3 items ready to move · Downloads”. Open an empty folder in another tab, choose Paste, review both locations and confirm Move. After success, exactly those three files leave Downloads. The destination shows and selects them, and all views clear their pending move indicators.
2. **Choose a destination immediately.** Select files, choose Move to…, pick the other pane, a favorite or a recent folder, then review and confirm. Keep the source tab open and preserve the existing clipboard. Copy to… uses the same picker.

## Current behavior and reproduction steps

| Evidence in the repository                                                                                                                                                                                                                                   | What to verify in the desktop app                                                                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [NativeDirectory](../apps/desktop/src/workspaces/NativeDirectory.tsx) handles file shortcuts on `.file-canvas`. Empty folders render `.empty-state` in its place.                                                                                            | Cut in A, open an empty B and try Paste using the keyboard and the button. Repeat with a populated B, immediately after switching tabs and after clicking the file list. Record focus and whether Rust receives the command. |
| [file-keys](../apps/desktop/src/shell/file-keys.ts) maps Cut, Copy and Paste on both platforms. The [context menu](../apps/desktop/src/features/FileContextMenu.tsx) lacks Cut and Paste.                                                                    | Test physical keys and context menus on files, folders and empty space. Record any keys intercepted by the WebView or native menu.                                                                                           |
| [FileOperations](../apps/desktop/src/features/FileOperations.tsx) opens a modal for Cut and Copy. Its feedback stays inside the modal. Paste checks write access without checking clipboard contents. Refresh after execution depends on closing the modal.  | Close the modal, change views, sort, switch panes and switch windows. Check pending move indicators, Paste availability and when each view refreshes.                                                                        |
| The [Rust bridge](../apps/desktop/src-tauri/src/operations.rs) stores the clipboard in process and has a test for Cut in A → Paste in B → Execute → Undo. The [E2E fixture](../tests/e2e/unified-workspace.spec.ts) returns a fixed Copy conflict for Paste. | Use real temporary files to distinguish lost keystrokes, incorrect destinations, permission errors, changed sources and external clipboard issues. Add a stateful fixture for the full workflow.                             |

## P0 · Reliable Cut, Copy and Paste within the app

### 1. Route commands consistently

- [ ] Write a regression test for each reproduced issue before fixing it. Record the OS, command entry point, test source and destination, focus, last successful step and error code. Keep personal paths out of logs.
- [ ] Share command handling across shortcuts, the toolbar, context menus and File Operations. Determine availability from the active pane, selection, source and destination permissions, clipboard and active operation. Explain why a command is unavailable. Never redirect a failed command to the journal.
- [ ] Make empty folders focusable. Restore file browser focus after navigation unless the user has started editing text. Preserve text editing shortcuts in search, the address bar, rename fields, dialogs and during IME composition.
- [ ] Keyboard, toolbar and background Paste target the current directory even when a child folder is selected. Offer **Paste into “Folder name”** on a child folder's context menu. Support the background menu in empty folders. Show the actual destination before execution.

### 2. Make pending moves visible

- [ ] Once Rust accepts Cut or Copy, close the operations modal if open and restore file list focus. Cut leaves the source intact. Dim its icon slightly, add a scissors badge and expose “Pending move” to screen readers in every view. Keep names legible and selection visually distinct. Copy leaves source items visually unchanged.
- [ ] Show **3 items ready to move · Downloads** in the status bar with **Paste here**, **Move to…** and **Cancel cut**. For Copy, show the item count and **Paste here**. Disable Paste and explain why when no valid items are available.
- [ ] **Cancel review** preserves the clipboard so the user can choose another destination. **Cancel cut** clears the pending move. Esc in the file browser cancels Cut after menus, dialogs and other active modes have handled dismissal. Replace the previous clipboard only after a new Cut or Copy succeeds.

### 3. Synchronize views and protect data

- [ ] Keep the shared clipboard in Rust. Extend `file_operation` and the [gateway](../apps/desktop/src/gateway.ts) with mode (empty, Copy or Move), revision, count, source label and cancellation tied to the revision. Synchronize on window creation, clipboard changes and focus return. Match visible rows by parent directory, original name and file identity. Row indices change after sorting, and hard links can share an ObjectId.
- [ ] Bind each Paste plan to the clipboard revision, window and validated destination. If another window replaces the clipboard, reject the stale plan and request a new review. Preserve single-use tokens and their ten-minute expiry. Reading status must leave pending plans intact.
- [ ] Recheck source, destination, permissions and identities before Execute. Block moves to the same location, into the selected folder itself or into its descendants. Suggest Keep both for same-folder copies. Preserve verification before source removal on cross-volume moves.
- [ ] Return per-item results. Clear indicators for completed moves and allow repeated Paste after Copy. After a skip, cancellation or partial failure, retain only verified items still awaiting a move. Flag uncertain outcomes in the journal for manual reconciliation. Never retry automatically. Refresh every affected pane as soon as results arrive, including partial results.

**P0 acceptance** — On both platforms, keyboard and mouse users can cut and paste into empty and populated folders in the same tab, across tabs, across panes and across two windows in the same process. Cancelling before Execute leaves files unchanged. Repeated Paste commands cannot execute a move twice.

## P1 · Quick destination picker

- [ ] Add **Move to…** and **Copy to…** to the selection context menu and the Organize group. The status bar operates on the pending Cut items. Selection commands act on the current selection and preserve the existing clipboard.
- [ ] List the other pane first, then open tabs, Favorites from the [sidebar](../apps/desktop/src/shell/NavigationSidebar.tsx), up to five recent successful destinations in this session and **Browse…**. Remove duplicates, show parent paths for identical folder names and support keyboard filtering. Explain why disconnected or read-only locations are unavailable.
- [ ] Use arrow keys to select, Enter to review and Esc to go back while preserving the selection. Show the count, source, full destination, conflicts and **Change destination**. Execute only after the user confirms Move or Copy.
- [ ] Build the plan from the selection and a destination reference validated by the backend. Reuse [Plan](../crates/application/src/operations/mod.rs) and existing application storage protections. Reject arbitrary paths from the UI and snapshots belonging to another window.

**P1 acceptance** — After opening Move to…, users can select a suggested destination and confirm in two actions when there are no conflicts. The source folder stays open. Cancelling preserves the selection and clipboard. Move to… and Cut → Paste produce the same filesystem result for the same inputs.

## Proposed keyboard shortcuts

Display shortcuts beside menu commands, in tooltips and in accessible labels. Use the same definitions for display and dispatch. Check native menus, WebView behavior, system shortcuts and other workspaces for conflicts before finalizing.

| Action                          | macOS        | Windows 11                  | Scope                                                                 |
| ------------------------------- | ------------ | --------------------------- | --------------------------------------------------------------------- |
| Cut / Copy / Paste              | ⌘X / ⌘C / ⌘V | Ctrl+X / Ctrl+C / Ctrl+V    | P0 · Bindings implemented. Empty-folder focus pending.                |
| Move Here after Copy            | ⌥⌘V          | Use Cut then Paste          | P0 · Recheck move permissions and show Review Move                    |
| Cancel cut                      | Esc          | Esc                         | P0 · File browser focused                                             |
| Move to… / Copy to…             | ⇧⌘M / ⇧⌘C    | Ctrl+Shift+M / Ctrl+Shift+C | P1 · New commands                                                     |
| New folder                      | ⇧⌘N          | Ctrl+Shift+N                | Keep existing binding                                                 |
| Rename / Batch rename           | Return       | F2                          | Keep existing binding                                                 |
| Duplicate                       | ⌘D           | Ctrl+Shift+D                | P1 · Check for conflicts before enabling                              |
| Move to Trash / Recycle Bin     | ⌘Backspace   | Delete                      | Keep the review step                                                  |
| Undo when recovery is available | ⌘Z           | Ctrl+Z                      | P1 · Review the recoverable item and preserve text Undo while editing |

Keep New file, Create symbolic link and Journal accessible by keyboard through menus. Leave Delete permanently without a shortcut. Update the [shortcut guide](release/SHORTCUTS.md) during implementation.

## P1 · Audit all file operations

Run each scenario on the current build. Record **passed**, **reproduced defect** or **unverified** and add regression coverage for each defect. Immediately prioritize data loss, incorrect destinations and unintended overwrites as P0.

| Area                                     | Acceptance criteria                                                                                                                                                                                                    |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| New file / New folder                    | Focus the name field, preserve invalid input for correction and explain empty, duplicate or invalid names under the target filesystem's rules. Reveal and select the new item even in a previously empty folder.       |
| Rename / Batch rename                    | Select the base name while allowing extension edits. Show old and new names, per-row errors and entries outside the loaded virtual list. Warn about unsupported case-only changes and rename cycles.                   |
| Duplicate / Create symbolic link         | Generate a unique sibling name for duplicates. Require one source for a link, show its target and explain permission failures. Cover files, folders and broken links.                                                  |
| Conflicts                                | Test Skip, Keep both, Rename, Replace and Apply to remaining. Never preselect Replace. Warn about replacing entire directories, retain native confirmation and verify final names.                                     |
| Trash / Recycle Bin / Delete permanently | Reflect volume capabilities. A failed Trash operation must never fall back to permanent deletion. Permanent deletion requires review, typing `DELETE` and native confirmation.                                         |
| Progress / Pause / Resume / Cancel       | Show supported controls only. Distinguish cancellation requested from stopped. Report control failures, completed, skipped, failed and unstarted counts, plus locations to inspect. Report partial success accurately. |
| Undo / Journal                           | Offer Undo only for valid receipts in the originating window. Identify the item, explain one-at-a-time recovery and indicate when to use the OS Recycle Bin. Show interrupted work without automatic replay.           |

## P2 · Exchange files with Finder and Windows Explorer

The current clipboard is internal to the app. Test incoming and outgoing transfers separately from navigation between tabs.

- [ ] Integrate [ClipboardProvider](../crates/application/src/platform.rs) for two-way Copy. Validate file formats, permissions, sources and clipboard revisions. If the user copies text, prevent Paste from silently reusing an older file list.
- [ ] On [Windows](../crates/platform/src/windows/clipboard.rs), verify Copy or Move intent with Explorer and check per-item results before updating pending move indicators. The [macOS adapter](../crates/platform/src/macos.rs) currently rejects Cut writes. Use Copy with an explicit move command at the destination where supported. Label Cut as **In-app only** when Finder cannot receive the move intent.
- [ ] A clipboard change alone cannot establish that a move succeeded. Never remove source files on behalf of a receiving application. Use isolated clipboards in automated tests and verify both directions on each native OS before claiming support.

## Testing and delivery criteria

1. **Vitest** — Extend `file-keys.test.ts`, `FileOperations.test.tsx` and NativeDirectory tests for focus, background menus, permissions, changed sources, selections of 0/1/256/257 items, tab switches and Esc dismissal order.
2. **Rust** — Test the bridge, engine and journal in temporary directories. Cover expired and reused plans, two windows replacing clipboard contents, full disks, revoked access, disconnected volumes, links, Unicode names and same-volume and cross-volume transfers. Compare source and destination contents after failures. Use a simulated trash bin or disposable test volume.
3. **Playwright** — Exercise both primary workflows with mouse and keyboard. Cut three files, move one successfully, skip one and fail one. Verify that only valid unmoved items stay marked. Check accessible labels, status announcements and indicators after scrolling a virtualized list.
4. **Native desktop** — Run the P0 matrix on macOS and Windows 11. Check contrast and announcements with VoiceOver or Narrator. Run Rust tests in [Windows CI](../.github/workflows/validate.yml). Record native UI, Finder/Explorer and removable drive results separately. Measure Cut responsiveness, refresh latency across panes and memory use with 256 items. Identify unverified environments.
5. **Before closing each milestone** — Run formatting, lint, type checks, tests and applicable benchmarks per [AGENTS.md](../AGENTS.md). Update IPC contracts, shortcuts, known limitations, the changelog and validation report. Resolve critical defects before advancing.
