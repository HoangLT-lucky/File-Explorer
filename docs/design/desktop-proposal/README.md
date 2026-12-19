# File Explorer for macOS and Windows 11

**Design proposal · 15 December 2026 · For review**

[Open the interactive comparison](index.html) · [Visual guide](visual-guide.png) · [SVG assets](ui-assets.zip) · [macOS still](macos.png) · [Windows 11 still](windows.png)

**Make files easy to recognize.** Keep the sidebar quiet, use color for file types and put the selected image beside its details. Give the active pane one editable location. Move the eight workspace destinations into the sidebar. Keep tabs for folders. Give Windows a labeled command bar and macOS a compact toolbar, with the same file selection and operation rules underneath.

## Why start here

In [the earlier Explorer capture](../phase08/explorer-light.png), Back, Forward and the path appear twice. The current [app shell](../../../apps/desktop/src/App.tsx) and [folder view](../../../apps/desktop/src/workspaces/NativeDirectory.tsx) still each render navigation. The workspace strip, tabs and folder tools all compete for the top of the window. The risk gets worse with two panes, where a single path can appear to target the wrong folder.

Start with a photographer checking **Kawaguchiko.jpg** before removing a copy. Compare five views on each platform in both appearances. The grid and list share the same file selection. Preview, removal review and a small window show how that selection carries through the workflow. The sample album and metadata are fictional. No operation runs in these designs.

## Flat visual design

The file grid uses solid fills and a single folded corner on each document. Keep the browser surface flat. Use spacing to group related controls, a fine line between panes and a blue outline on the selected tile. Reserve color for the files, the avatar and the action that matters most.

- **Identity.** Place one 40 px circular avatar beside the local display name and “Local profile”. Choose an illustration, a local image or initials. Keep it on the device. No sign-in, presence indicator or cloud service is needed. The sample name and portraits are fictional.
- **Navigation.** Use 20 px two-tone icons with labels, quieter group headings and a blue active row. Keep toolbar actions at 16 px. Use a visible outline for keyboard focus. Retain text equivalents for every glyph.
- **Files.** Use blue folders on Mac and amber folders on Windows. The illustrated folder marks are optional user choices for edits, originals, prints and selects. Keep a plain folder as the default. Never infer a folder’s role from its name alone. A folded page signals a document. Distinguish PDF, ZIP and XMP with format labels in the grid. In lists, keep the filename extension and Type or Kind column legible. Use real thumbnails only when available. Prefer a recognizable fallback over a blank tile.
- **Selection.** Highlight one file with a tinted row and leading bar in the list, or a blue outline in the grid. Keep the inspector filename and Preview action prominent. Put camera and file metadata below them. Only show editable tags when local tagging is available. The two labeled tags illustrate a proposed state.
- **Light and dark.** Use a white canvas with pale blue navigation, or a charcoal canvas with a slate sidebar. Use blue for selected and primary controls. Allow the OS to override color in high contrast. The interactive guide shows the proposed palette and lets you try three avatars on the list and grid.

## Proposed layout

| Region       | What stays visible                                                                                                                    | Where the rest goes                                                                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Native frame | Window title and system controls                                                                                                      | Keep the native menu bar on Mac and window menu on Windows. Do not draw window controls in React.                                                              |
| Sidebar      | Explorer, Gallery, Photography, Search, Storage, Duplicates and Activity. Keep the local profile at the top and Settings at the foot. | Favorites and drives are collapsible. Home, recents and mounted locations live here. A workspace menu remains reachable when collapsed.                        |
| Folder tabs  | Folder name, close and new tab                                                                                                        | Tab menu retains duplicate, reopen, move to another window, close others and reorder. Preserve tab history and scroll position.                                |
| Location     | Back, Forward, Up, breadcrumbs and folder search                                                                                      | Select a crumb to travel. Click the path background or use ⌘L / Ctrl+L to edit the full path. Escape cancels. Keep refresh and history in the navigation menu. |
| File area    | Name, modified date, type and size. Sort directly from column headers.                                                                | View holds all six views, grouping, columns, density, saved layouts, maximize and dual pane. More holds selection tools, folder analysis and file operations.  |
| Inspector    | Selected item, preview, key metadata and contextual actions                                                                           | Show one summary for multiple selections. Keep system actions scoped to the focused item and label it by name. File operations use the entire selection.       |
| Status       | Item and selection counts, current job or issue                                                                                       | Activity opens task progress, cancellation, results and journal. Move appearance to Settings.                                                                  |

**Dual pane.** Keep a compact breadcrumb above each file list in split mode. Bind the single editable path, history, search and inspector to the pane with focus. Give that pane a focus outline and a visible “Active” label. When the user starts a transfer, freeze the source and destination paths for review. A later focus change must never redirect it.

## How the two versions differ

Use the [Mac toolbar guide](https://support.apple.com/guide/mac-help/customize-the-finder-toolbar-and-sidebar-mchlp3011/mac) and [Windows title bar guidance](https://learn.microsoft.com/en-us/windows/apps/design/basics/titlebar-design) as references for platform controls. Retain the project's [platform commands](../../PHASE22_VALIDATION.md) and [grid key handling](../../../apps/desktop/src/shell/file-keys.ts).

| Intent                 | macOS                                                                                               | Windows 11                                                                          |
| ---------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Browse                 | Compact glyph controls with labels in tooltips and menus. Light row stripes.                        | Labeled command bar for New folder, Sort, View, Dual pane and Details.              |
| Go back, forward or up | ⌘[ · ⌘] · ⌘↑                                                                                        | Alt+Left · Alt+Right · Alt+Up                                                       |
| Open / rename          | ⌘O or ⌘↓ / Return                                                                                   | Enter / F2                                                                          |
| Inspect system actions | ⌘I, reveal in Finder, Quick Look if available                                                       | Alt+Enter, show in Explorer, offer the Explorer preview handoff only when supported |
| Preview inside the app | Space, then Escape to return                                                                        | Space, then Escape to return                                                        |
| Review removal         | ⌘Backspace, then **Move to Trash**                                                                  | Delete, then **Move to Recycle Bin**                                                |
| Restore after success  | Show a checked restore action only with an eligible journal entry. Otherwise direct users to Trash. | Direct users to Windows Recycle Bin.                                                |

Use the platform primary modifier (⌘ or Ctrl) for T, W, N, Shift+T, F, C and V. Preserve native text editing and IME composition in inputs. Put the same command names and shortcuts in menus, tooltips and keyboard help. Keep the built-in preview separate from both system handoffs.

## Interaction priorities

1. **Browse and inspect.** Single-click or use arrows to select. The inspector updates without stealing focus. Space opens the built-in preview. Escape returns to the same row and scroll offset. If no preview is available, keep the filename and metadata visible and explain why. Leave online-only files untouched.
2. **Find a file.** Typing in “Search Japan” filters names in that folder. Show “Enter to search Japan and subfolders” while the field has focus. Enter carries the query and root into Search. Label the provider, any fallback, partial results and cancellation. Opening a result's folder selects the file. Back restores the query, results and position.
3. **Review a change.** Copy, move and removal first show the affected names, paths, count, total size when known and any conflicts. Replace the generic final “Run operation” label with the exact verb. Keep the existing separate execution step. Focus Cancel initially. Escape dismisses. Revalidate changed items and destinations before execution. An unsuccessful or ambiguous result links to Activity for inspection.
4. **Recover safely.** On an unsupported volume, show “Recycle Bin is unavailable on this drive. No files were removed.” Use Trash on Mac. Offer Close and Show location when reachable. No fallback to permanent deletion. Keep permanent deletion in its own explicit confirmation flow, with no Shift+Delete shortcut. A disconnected volume keeps a visible tab with Retry and Choose location.
5. **Handle special workspaces.** Keep Gallery for quick visual browsing and Photography for RAW pairs, rating, flags and comparisons. Preserve the originating folder and selected image across transitions. Give Storage and Duplicates a shared path to Review Queue under Storage. Adding an item there only saves a reference. Keep Archives accessible from More and the selected archive's context menu.

## Window sizes and visual rules

Use the existing [semantic tokens](../../../packages/ui/src/tokens.css) and [window bounds](../../../apps/desktop/src-tauri/tauri.conf.json). The proposed thresholds use available content width. Treat the window size chosen by the user as temporary layout pressure and preserve saved panel preferences.

| Width          | Proposed behavior                                                                                                                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1100 px and up | Allow 210 px for the sidebar and 300 px for the inspector at 1200 px. Keep the file area flexible. Resize with pointer or keyboard. Restore saved widths when they fit.                                 |
| 900–1099 px    | Hide low-priority columns first. Collapse the inspector to a temporary panel before the file area falls below 480 px. Keep the toggle visible.                                                          |
| 640–899 px     | Both side panels open on demand, one at a time. Shorten middle breadcrumbs first. Move secondary toolbar actions into More. In split view, stack panes vertically if either would be under 320 px wide. |
| Short windows  | Scroll the sidebar and inspector independently. Keep status and actions reachable. Cap dialogs to the viewport with a scrollable body and visible Cancel.                                               |

- **Density.** Use 13 px file text, 12 px metadata and 16 px icons. The wide mockup uses 36 px rows, 32 px controls and 13.5 px filenames. Test these against the current 30/38 px file row presets before changing defaults. The small window retains 30 px rows. Prefer the system font on Mac and Segoe UI on Windows. Let the OS format dates and numbers.
- **Appearance.** Use light and dark surfaces, blue selection, a leading selection marker and bold selected filename. Follow system light/dark by default. Distinguish keyboard focus with a 2 px outline. Preserve selection in forced colors. Target 4.5:1 contrast for normal text and 3:1 for meaningful controls.
- **Accessibility.** Tab moves between regions, arrows move within them. Name icon-only actions, expose sort and selection, announce job milestones without reading every row, support Shift+F10 and return focus after dialogs. Keep selection anchored by stable item identity during paging and refresh. Disable decorative transitions for reduced motion.

## Delivery and acceptance

| Order                    | Change and ownership                                                                                                                           | Acceptance test                                                                                                                                                                                                                |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1 · Navigation           | Consolidate controls in App.tsx and NativeDirectory.tsx. Use NavigationSidebar, DesktopTabs, LayoutControls and the existing command registry. | One editable location per active pane. All eight workspaces and six views reachable by keyboard. Test Back, tab restore, pane changes and saved layouts. Confirm no duplicate navigation request.                              |
| 2 · Selection and search | Connect the inspector, preview, SearchWorkspace and panel focus. Reuse the existing virtualized list and bounded thumbnail requests.           | Space and Escape preserve row and scroll. A stale preview never replaces a new selection. Locate a nested file and return to the same results. Exercise 100,000 entries without mounting the full list.                        |
| 3 · Operations           | Apply platform wording in FileOperations and NativeActions. Keep the operation plan, capability checks and journal authoritative.              | Cancel performs zero writes. Disabled recovery cannot submit a destructive substitute. Test changed files, conflicting names, read-only folders and drive loss with disposable fixtures.                                       |
| 4 · Platform acceptance  | Extend unified-workspace Playwright coverage and the existing [validation workflow](../../../.github/workflows/validate.yml).                  | Capture 640×480, 1024×768, 1100×760 and 1200×780, both themes and densities. Run Chromium and WebKit plus native macOS and Windows 11. Verify 100%, 150% and 200% scale, keyboard-only use, VoiceOver, NVDA and high contrast. |

**Pilot before rollout.** Compare the existing and proposed layouts with five regular file-manager users on each OS, alternating which version they see first. Ask them to locate an image, preview it and return, search subfolders, then cancel a removal on a disposable copy. Record time, wrong-pane actions and help requests locally with consent. Aim for at least four of five on each platform completing all tasks unaided, zero unintended writes and no regression in median task time. Treat a wrong-target operation as a release blocker. These are proposed criteria. No usability study has run.

**Decision for review.** Start with navigation and focus. Test whether moving workspaces into the sidebar makes Photography and Storage harder to find when that sidebar is collapsed. If it does, surface a labeled workspace selector beside the tabs at narrow widths.

[Visual checks and scope](REHEARSAL.md)
