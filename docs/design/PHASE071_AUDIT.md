# Phase 07.1 audit and reconstruction plan

## Root causes

1. The gallery is a test inventory, not a working composition. Three rows and large feedback sections leave most of the viewport without browsing purpose.
2. Global `aside`, `main`, `button` and selected-state selectors leak shell styling into shared primitives. Duplicate component classes create competing ownership.
3. A single surface token does not distinguish window chrome, navigation, canvas, inspector and overlays. Heavy row separators and outlined actions flatten hierarchy.
4. Typography uses sizes without roles. Metadata, navigation labels and workspace headings compete; a full-width settings header looks administrative.
5. The shell uses Unicode symbols for navigation while the gallery has only four SVG icons. Optical weight and baseline alignment vary.
6. The shell is mostly an empty state, so no real browsing composition, selection, preview or storage workflow can be evaluated.
7. Default select/progress appearance and engine-dependent button rendering undermine consistency. Pointer/keyboard mechanics exist but are disconnected from daily workflows.
8. No column manipulation, file multi-selection, adaptive thumbnail canvas, filmstrip or contextual metadata layout exists. Tabs lack per-tab controls and reordering.
9. Browser checks cover basic behavior, not complete workspaces at desktop sizes. Native screenshots and screen-reader qualification were deferred.

## Direction: quiet precision

A continuous three-pane frame, neutral graphite/porcelain surfaces, one iris accent, 13px native system type, subtle separators, inline metadata, restrained 4–7px corners, and vector icons. The canvas gets the space; controls recede until hovered, focused or selected. Media imagery is content, not decoration. Native title bars remain native.

## Scope and acceptance

Preserve shell IPC, volume discovery, job controls, persistence, command shortcuts, offline/error recovery and bounded rendering. Reconstruct tokens, primitives and shell; add realistic Explorer, Photography, Storage, Search and Settings demo layouts. Preview actions operate on synthetic state only. Do not alter Rust engines or contracts.

Verify list/details/grid/gallery/column layouts; selections, resizable/reorderable columns, draggable/reorderable favorites and tabs (with keyboard alternatives), collapsing/resizing panels, menus/dialogs and theme/density. Validate 1024/1280/1440/1920/2560 widths, 1×/2× browser scale, both themes, native Tauri launch, screenshot review and before/after DOM/timing measurements. Native Windows/NVDA remain a separate host qualification if unavailable. Stop for visual approval after Phase 07.1.

## Reference study

- [Spacedrive](https://spacedrive.com/blog/october-alpha-release): browsing is the primary canvas; metadata and previews support it.
- [Raycast](https://www.raycast.com): compact command-oriented actions and consistent icon/text alignment; do not transplant marketing typography.
- [Finder](https://support.apple.com/guide/mac-help/welcome/mac): familiar sidebar, path context and multiple views with restrained chrome.
- [Windows File Explorer](https://support.microsoft.com/en-us/windows/experience/fileexplorer/file-explorer-in-windows): grouped commands, quick access, discoverable view/compact controls.
- [Linear](https://linear.app/now/how-we-redesigned-the-linear-ui): reduce visual noise while strengthening alignment and navigation hierarchy.
- [Adobe Bridge](https://helpx.adobe.com/ae_en/bridge/desktop/workspaces-and-panels/customize-the-workspace.html): adaptable preview, content and metadata panels; filmstrip for image review.
- [DaisyDisk](https://daisydiskapp.com/): spatial storage understanding with a readable category alternative.
- [Directory Opus](https://www.gpsoft.com.au/): dense configurable views, tabs and keyboard-oriented workflows.
- [Lucide evaluation](https://lucide.dev/guide/): coherent SVG stroke-based icons are appropriate. Use a small original typed path set for this phase, avoiding an additional dependency/download and preserving the same 24px grid, 1.65px stroke and 16px UI size. Reassess full library adoption when icon coverage grows.

These are interaction/design references, not copied interfaces. Reference pages are not evidence of native validation.
