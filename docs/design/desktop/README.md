# File Explorer 0.3.0

[Light](liquid-mac-grid.png) · [Dark](liquid-dark.png) · [Compact gallery](liquid-compact.png) · [Windows controls](liquid-win-list.png)

Choose Settings → Appearance → Window style → Liquid Glass or Solid. Existing glass and solid choices carry over. The active tab, navigation, location and search controls use translucent fills and a soft highlight. Files stay on an opaque surface. Selections use blue. No desktop capture, remote assets or new permissions are required.

The [window configuration](../../../apps/desktop/src-tauri/tauri.conf.json) requests regular Liquid Glass on macOS 26 and newer, sidebar vibrancy on earlier supported Macs, and Mica on Windows 11. New and restored windows inherit the main window configuration. The webview controls use CSS. Selecting Solid covers the native background. Increased contrast, reduced transparency and forced colors also enable solid panels when reported by the webview. Reduced motion disables transitions.

The previews show sample files in WebKit and Chromium. They show the web interface, without the operating system's backdrop. Actual tint varies with the system. Native Windows rendering still needs verification.

## Borderless toolbar in 0.2.6

[Gallery toolbar](toolbar-gallery.png) · [Light](toolbar-light.png) · [Dark](toolbar-dark.png) · [Windows controls](toolbar-windows.png)

Open the menu showing the current view to switch between List, Details, Grid, Compact, Columns and Gallery. Tab and Shift+Tab move between the native view, sort and drive menus. A subtle underline shows keyboard focus. Higher contrast settings keep an explicit outline.

## Storage in 0.2.5

[Storage overview](storage.png) · [Selection in dark mode](storage-selected.png) · [Files with different risks](storage-mixed.png)

Select the Storage Overview title to switch views, open Cleanup History or edit exclusions. Scan details expands to show the folder path, duplicate groups and how the estimate was calculated. Category and Last modified filter the list. Selections persist across filters. Select a file to reveal the cleanup plan controls. The plan shows the evidence for every item before any move to Trash.

The shared warning appears only when every file on the current page carries the same caution. Different risks stay visible alongside each file. The screenshots use sample data.

## File icons in 0.2.4

[Light icons](icons-light.png) · [Dark icons](icons-dark.png) · [Gallery](movies.png) · [Compact gallery](movies-small.png) · [Windows details](icons-windows.png)

The gallery places Quick preview beside the filename and size. A real image thumbnail gets a dedicated row when space permits. File types share a folded page silhouette, with simple symbols for playback, audio, photos, code and other formats. Plain folders are the default. Choose Initial or a symbol under Folder icon to mark individual folders.

## Earlier glass design in 0.2.3

[Glass in light mode](glass-light.png) · [Glass in dark mode](glass-dark.png) · [Windows controls](glass-windows.png)

Frosted glass blends a soft backdrop inside the app window. File rows, thumbnails and the grid keep an opaque background. The app does not capture the desktop. Choose Settings → Appearance → Window style → Solid to turn it off. The choice persists locally under `explorer.material.v1`. A request for reduced transparency, increased contrast or forced colors takes precedence when supported. The glass captures use WebKit on macOS and Chromium for simulated Windows controls.

## Solid surfaces

[Light grid](macos-grid.png) · [Dark grid](macos-dark.png) · [Light details](macos-list.png) · [Dark details](windows-list.png) · [Profile options](avatars.png)

## What the four references contribute

**1 and 2 — One layout, two palettes.** In each window, navigation takes roughly 22% of the width. Headings, icons and a small selection marker make the groups easy to scan. The path sits above actions, and filenames sit below large folder silhouettes. Most of the dramatic color comes from the desktop around the window. File Explorer keeps that separation with a neutral canvas and a subtly different sidebar. The same folder changes from gold to cobalt. A theme switch preserves the folder's position, label and custom mark.

**3 — A gallery built around content.** A wide, quiet search field and paired view buttons make browsing quick. The mountain banner works for a curated album but uses valuable vertical space in a general file manager. Our layout gives that space to files. Wide panes offer direct grid and details buttons. The six-mode menu remains available even in narrow panes. Real previews retain their original colors.

**4 — A clear selection and a readable inspector.** The line between rows helps the eye track a filename across dates and sizes. The large folder and name in the inspector confirm which item owns the properties below. We use one local profile portrait in the sidebar footer, since repeating it on every row would imply ownership information. The gear beside it opens Settings.

## Color and legibility

| Element                | Light              | Dark               |
| ---------------------- | ------------------ | ------------------ |
| Canvas                 | #FFFFFF            | #101013            |
| Sidebar                | #F6F6F8            | #19191D            |
| Main text              | #1C1C22            | #F5F5F7            |
| Selection text on fill | #5144C4 on #EFEDFF | #B5ACFF on #302D4C |
| Folder mark on face    | #764100 on #FFD074 | #FFFFFF on #4269DF |

Calculated contrast for the selection text is 6.13:1 in light mode and 6.42:1 in dark mode. Folder marks measure 5.75:1 and 4.86:1. A visible outline, edge marker or heavier label also indicates selection. These measurements cover the listed colors only.

## Identity

The [launcher](../../../apps/desktop/src-tauri/icons/source.svg) combines a sky-blue folder, a white paper edge and a smiling two-tone face. Nova, Milo and Iris join the existing portraits and initials in Settings. The choices are stored locally. Existing profile choices are preserved.

The screenshots use a synthetic directory in Chromium. [Windows light](windows-light.png) and [Windows dark](windows-grid.png) show the Windows controls in simulation. [Compact layout](small.png) shows the sidebar and inspector collapsed.
