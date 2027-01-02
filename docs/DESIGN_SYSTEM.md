# Phase 07 — Desktop design system

> [Phase 29 · SA-34](PHASE29_VALIDATION.md#sa-34--safety-testing) Hiding the window withdraws the Force Quit action. If a review offer arrives later, show the expired notice and require a new normal quit request. Keep the original target in the message.

> [Phase 29 · SA-33](PHASE29_VALIDATION.md#sa-33--functional-testing) The desktop walkthrough checks selected tabs and labelled panels, visible unavailable states and focus return to the selected process and application rows. The browser suite checks keyboard navigation and narrow layouts.

> [Phase 29 · SA-32](PHASE29_VALIDATION.md#sa-32--performance-optimization) The process table keeps its accessible row numbers, roving tab stop, sticky header and column settings as the viewport changes. Reused rows receive fresh handlers and sample data on updates.

> [Phase 29 · SA-31](PHASE29_VALIDATION.md#sa-31--empty-loading-and-error-states) Activity notices use text and an icon on an elevated surface. Loading, empty and unsupported results use a status region. Request failures use an alert. Recovery controls retain their existing workspace labels.

> [Phase 29 · SA-30](PHASE29_VALIDATION.md#sa-30--keyboard-shortcuts-and-accessibility) Keyboard activation focuses the inspector with a visible outline. Escape returns to the row or filter. The process description includes identity and safety. Only sampling state changes appear in the live region, keeping timestamp updates quiet.

> [Phase 29 · SA-29](PHASE29_VALIDATION.md#sa-29--system-activity-settings) Activity settings use the existing search, selectors, checkboxes and confirmation dialog. A lock and the text **Always on** distinguish mandatory safety checks. The compact macOS category strip uses narrower padding and retains horizontal scrolling when needed.

> [Phase 29 · SA-28](PHASE29_VALIDATION.md#sa-28--history-and-audit-log) History uses the journal icon, a searchable list and action and result selectors. The four-column event layout folds into two columns in narrow windows. Text identifies each result and confirmation state without relying on color.

> [Phase 29 · SA-27](PHASE29_VALIDATION.md#sa-27--rule-based-recommendations) Overview shows a Recommendations card only while sustained evidence is available. Each row has a metric icon, a suggested review, a text explanation and a keyboard-accessible link to the reading. Compact layouts wrap the text.

> [Phase 29 · SA-26](PHASE29_VALIDATION.md#sa-26--diagnostics-center) Diagnostics uses the existing System Activity tabs, search, metric cards and disclosure controls. At narrow widths the six tabs use icons with accessible names and tooltips. The process list and inspector stack in a narrow content area.

> [Phase 29 · SA-25](PHASE29_VALIDATION.md#sa-25--startup-and-background-items) Startup Items joins the System Activity tabs and uses existing search, buttons and table styles. The view states its read-only scope and routes management to system settings.

> [Phase 29 · SA-24](PHASE29_VALIDATION.md#sa-24--photographer-specific-monitoring) Photo and video activity uses the existing camera glyph and text labels. The write rate and the inferred task occupy separate lines in the inspector. An accent border supplements the written warning. The process safety filter uses the existing select control.

> [Phase 29 · SA-23](PHASE29_VALIDATION.md#sa-23--shutdown-protection) The modal shutdown dialog focuses **Continue working** and keeps Escape available during review and waiting. Only an app-wide review shows the cancellation action. While windows save and workers drain, the dialog explains the pending exit.

> [Phase 29 · SA-20](PHASE29_VALIDATION.md#sa-20--task-manager-interface) Task Activity uses task glyphs, status badges, search, segmented filters and buttons. Each row has a stable ID. Counts remain legible without color. At narrow widths controls flow below the status. The footer panel uses the same rows.

> [Phase 29 · SA-19](PHASE29_VALIDATION.md#sa-19--advanced-process-actions) The eligible process menu shows **Restart…** between **Quit…** and **Force Quit**. The separate dialog defaults to Cancel. The result identifies the original process and distinguishes a failed quit, a blocked reopen and an uncertain new instance.

> [Phase 29 · SA-18](PHASE29_VALIDATION.md#sa-18--protected-system-processes) **Protected processes** groups critical, security and system rows in the existing safety filter. The Files and Safety tabs use a lock, a heading and an explicit explanation. Menu commands keep their individual accessible disabled reasons.

> [Phase 29 · SA-17](PHASE29_VALIDATION.md#sa-17--restricted-force-quit) The row menu and toolbar show **Force Quit…** for the matching target only during an available review. The native alert names the target, explains write uncertainty and defaults to Cancel. An unchecked acknowledgement disables the destructive button. A persistent status reports the outcome.

> [Phase 29 · SA-16](PHASE29_VALIDATION.md#sa-16--graceful-termination) The **Quit…** item opens a separate native review. The prompt defaults to Cancel, identifies the app and PID and discloses unknown unsaved work and writes. A persistent status in the process toolbar distinguishes cancellation, rejection, a pending app and verified exit.

> [Phase 29 · SA-15](PHASE29_VALIDATION.md#sa-15--context-menus-and-toolbar) The process menu names its target and separates read-only actions from locked commands. Each unavailable command has a visible explanation linked with `aria-describedby`. Arrow keys reach locked items so keyboard users can read those explanations.

> [Phase 29 · SA-14](PHASE29_VALIDATION.md#sa-14--process-inspector) Process details uses the shared segmented control. Overview describes the sampled instance, Resources contains the charts, Files requires an explicit check and Safety explains the monitor-only restriction. The sample timestamp and tracking state remain above the control. A narrow layout places the inspector above the table. File names wrap independently of descriptor numbers and size labels.

> [Phase 29 · SA-13](PHASE29_VALIDATION.md#sa-13--advanced-process-monitor) Process rows are 38 logical pixels high. The header and process names stay visible during scrolling. The current sort uses a chevron, underline and `aria-sort`. Each mounted row exposes its position in the full filtered table. The process name stays enabled in the column layout and doubles as the inspection button. Use arrows, Page Up, Page Down, Home and End to move between names, then Enter to inspect.

> [Phase 29 · SA-12](PHASE29_VALIDATION.md#sa-12--applications-monitor) In Applications, the disclosure beside a matched app opens its process table. Selecting the app separately opens its inspector. Enter and Space operate the disclosure. Counts beside the totals indicate how many matched processes supplied each reading. The sample label describes system-wide coverage.

> [Phase 29 · SA-11](PHASE29_VALIDATION.md#sa-11--network-gpu-and-energy) Network units apply to current values, chart axis, accessible summary and the selected reading. Cards show a text reason when a sensor is unavailable and omit its chart. The power history disclosure presents the newest sample first, with a separate label for gaps. Thermal pressure levels remain categorical.

> [Phase 29 · SA-10](PHASE29_VALIDATION.md#sa-10--disk-activity-monitor) Disk activity and Disk details share one selected source. The details button opens the resource disclosure and focuses the panel. A physical device shows read and write rates and a history chart. A mounted volume shows capacity with a labeled progress bar. A disconnected selection remains visible until the user selects another source or the same identity returns.

> [Phase 29 · SA-09](PHASE29_VALIDATION.md#sa-09--memory-monitor) Physical RAM uses one selector and one trend chart. Memory details moves focus to a panel with text pressure labels, a separate swap chart and time-stamped readings. Memory counters use independent bars. The app shortcut focuses the resident RAM ranking and explains shared pages.

> [Phase 29 · SA-08](PHASE29_VALIDATION.md#sa-08--cpu-monitor) CPU details uses the existing resource disclosure and moves keyboard focus to its CPU panel. User and system history share a 0–100% scale. A selector changes the logical CPU chart and outlines the matching tile. A missing counter shows Unavailable with no progress bar. The three panels wrap to two columns and then one as space narrows.

> [Phase 29 · SA-07](PHASE29_VALIDATION.md#sa-07--system-overview) Overview places Observations and Top applications above the charts. The cards stack when the monitor is 760 logical pixels wide or narrower. Each observation uses text and an icon. Keyboard activation focuses its destination. Ranked application rows expose their expanded state and use the existing compact process table.

> [Phase 29 · SA-04](PHASE29_VALIDATION.md) The [activity view registry](../apps/desktop/src/shell/activity-views.ts) assigns one glyph per view for the expanded sidebar and tabs. Tab labels remain visible when icons hide below 560 px of tab space. Application artwork fits 32 px rows and 48 px details. All icons are decorative and keep their accompanying text.

> [Phase 29 · SA-03](PHASE29_VALIDATION.md) System Activity keeps translucent chrome around opaque lists, process tables, inspectors and charts. Tabs use primary text over glass. Search hints use secondary text at full opacity. An inset edge marks selected rows, with a system highlight border in forced colors. Status badges name each task state. Keep text contrast at or above 4.5:1 and data marks at or above 3:1.

> [Phase 28.24](PHASE28_VALIDATION.md) Opening a cleanup review puts focus on Cancel. Escape restores focus to the initiating button. A lock accompanies the protected file label and a disabled checkbox. Focusing a disk segment updates the central caption and highlights the corresponding directory.

The [reference analysis and theme comparison](design/desktop/README.md) covers the 0.3.0 material and earlier iterations. The [flat desktop proposal](design/desktop-proposal/README.md) informed the shared Explorer and Gallery shell. These captures show the implemented React interface at 1200 × 780 with synthetic entries in WebKit and Chromium. Windows paths and platform behavior are simulated. Native window controls belong to the operating system.

| Layout        | Grid                                                 | List                                          |
| ------------- | ---------------------------------------------------- | --------------------------------------------- |
| macOS, light  | [Gold folders](design/desktop/liquid-mac-grid.png)   | [Details](design/desktop/liquid-mac-list.png) |
| Windows, dark | [Cobalt folders](design/desktop/liquid-win-grid.png) | [Details](design/desktop/liquid-win-list.png) |

## Desktop navigation and identity

- Select the profile at the bottom of the sidebar to edit a local display name and choose an illustration or initials. The app stores those settings under `explorer.profile.v1`. No account or network call is involved. Settings includes the [artwork credits](../apps/desktop/src/ui-assets/README.txt).
- Folders are plain by default. The same mark appears in tabs, file views and the inspector. Select **Folder icon** in the inspector to choose from 12 symbols, a plain folder or an initial. The last 200 choices are keyed by native path under `explorer.marks.v1`. These settings never modify files. A renamed or moved directory needs its mark reassigned. Select Plain folder to clear a saved choice.
- Local SVGs distinguish audio, video, code, RAW photos, raster images, vectors, presentations, databases, packages, archives, books, Markdown, spreadsheets, fonts, disk images and settings. A real thumbnail takes priority when one is available. Icon selection never opens a file or downloads its contents.
- Each pane owns its location, search filter and history. Use ⌘L or Ctrl+L to edit the active address and Escape to cancel. Select a breadcrumb to use its native path. The More folder options menu contains history, favorites, recents, grouping, column visibility and selection commands.
- The inspector follows the active pane. Multiple selections show a count. System actions target the focused item. The operation dialog reviews the entire selection and focuses Cancel when a plan arrives. The host still owns the plan, conflict checks and execution.
- In a [640 × 480 window](design/desktop/liquid-compact.png), workspace links move above the tabs. The sidebar and inspector open one at a time without replacing saved widths. Narrow file areas stack split panes. Appearance and density remain available in Settings and in the wide status bar.

The Chromium and WebKit 100,000-entry transport fixture reached 24 mounted rows and 1,810 cached entries in each engine. This measures virtual rendering with a simulated provider. Native Windows 11, screen readers, display scaling and forced colors still need hands-on validation. The [validation workflow](../.github/workflows/validate.yml) covers Windows and macOS builds and browser tests.

The shared React package `@explorer/ui` owns presentation primitives and semantic CSS tokens. The shell owns commands, persisted workspace layout and native IPC. No UI component reads files or invokes the backend.

## Direction and tokens

Finder-like restrained chrome, Windows-style labeled actions and explicit focus, and Bridge-like metadata density guide the layout. Native window decorations remain intact. System font stacks use San Francisco on macOS and Segoe UI on Windows, with vector icons and CSS-pixel geometry for high-DPI displays.

`packages/ui/src/tokens.css` defines semantic light/dark colors, typography sizes/weights, spacing (4/8/12/16/24), radii (4/6/9), borders, popup shadows, icon sizes (16/20/32), control heights (28/34), row heights (30/38), toolbar heights (44/50), motion durations (80/140 ms), and focus width/offset/color. Compact is the default. Use semantic tokens rather than feature-specific palettes. Selection never relies on color alone: use current/selected accessibility attributes and visible text.

Appearance and density are independent controls in the shell status bar and gallery. `explorer.appearance.v1` stores validated preferences locally. System mode follows CSS media changes live; explicit light/dark overrides them. Corrupt or unavailable storage falls back to usable session defaults. Reduced-motion overrides disable transitions and animations. Forced colors retain system focus outlines.

## Components and contracts

| Component                         | Behavior                                                                                                                                                                        |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button / IconButton / Icon        | Native buttons; labeled icon-only actions; disabled and primary/danger variants; scalable SVGs                                                                                  |
| Toolbar                           | Named toolbar; arrows/Home/End navigate buttons; text input keys are preserved                                                                                                  |
| Menu / DropdownMenu / ContextMenu | Portal overlays; viewport-clamped position; disabled actions skipped; arrows/Home/End/typeahead; Escape/outside dismissal; trigger focus restored; Shift+F10 context invocation |
| Dialog                            | Native modal top layer and inert background; named title; Tab wrapping; Escape close and focus restoration                                                                      |
| Sidebar / Tabs                    | Named navigation; controlled selection; tab arrows/Home/End and linked panels                                                                                                   |
| PanelHandle / SplitPanel          | Controlled width; pointer capture; keyboard increments; min/max bounds; separator value exposed. Shell persists widths through its existing controller                          |
| DataTable                         | Semantic headers/caption; optional comparator-based sort and aria-sort; intended for bounded pages, not entire catalogs                                                         |
| VirtualizedGrid                   | TanStack Virtual row window; index-based item renderer; bounded mounted cells; row/column positions; arrows/Home/End/PageUp/PageDown; scroll-to-focus                           |
| Breadcrumbs / SearchField         | Named navigation and search input; caller owns navigation and filtering                                                                                                         |
| ProgressIndicator                 | Named native determinate/indeterminate progress                                                                                                                                 |
| Tooltip                           | Hover/focus description; Escape dismissal; supplementary text, never the only action label                                                                                      |
| Notification                      | Status/alert semantics; explicit dismissal; no forced timeout                                                                                                                   |
| EmptyState / ErrorState           | Specific explanation and optional next action or explicit retry                                                                                                                 |

Grid callers own data paging and stable index order; virtualization does not license loading millions of entries. `renderItem` should contain passive content, with activation handled at the feature layer. Fixed row heights must accommodate the content. Tables should receive bounded pages; use the grid for large visual collections. No file operations are simulated as real operations.

## Development gallery

Run `pnpm --filter @explorer/desktop dev`, then open `http://localhost:1420/?gallery`. The gallery is gated by `import.meta.env.DEV`; production builds show the shell. It includes all requested primitives, interactive states, sortable metadata, 100,000 synthetic grid items, menus, dialog, appearance/density selectors, progress, error/retry and dismissible notifications. Gallery actions use synthetic data only.

## Acceptance and validation strategy

Affected modules: UI package, shell adapters/styles, application entry, development gallery, component/browser tests, renderer CI and documentation. Primary risks are focus differences across WebKit/Chromium, stale focus after virtual scrolling, CSS interference from shell styles, and misleading native-platform claims.

Acceptance: all listed tokens and primitives are exported; shell consumes shared primitives; appearance/density persist; system theme follows OS; keyboard interactions and modal restoration pass in both engines; 100k grid mounts fewer than 60 cells at a time; gallery is unavailable in production; screenshots cover light/dark × compact/comfortable. Native Windows, VoiceOver/NVDA and real display-scale qualification are separate evidence gates. See PHASE07_VALIDATION.md.

The implementation uses native HTML semantics and the already installed TanStack Virtual. No additional overlay library or platform APIs are required. Future complex/nested menus should adopt a qualified accessibility library instead of extending ad hoc focus rules.

## Phase 26 foundation (in progress)

The shared choice primitives distinguish mutually exclusive view modes
(`SegmentedControl`, native radio group), removable selections (`FilterChip`,
labeled button), and concise passive status (`StatusBadge`, text plus semantic
tone). They consume semantic status, shape and motion tokens. The development
preview's Interaction specimens dialog exercises them. The [Phase 26 evidence
and gates](PHASE26_VALIDATION.md) document pending native visual acceptance.

Window material preferences are separate from color theme and density. The
shell resolves System default, Solid, Frosted Glass and Liquid Glass-inspired
against platform, renderer support and accessibility settings. Independent
Reduce transparency preserves the stored style while forcing opaque surfaces.
Shared material and layer tokens define chrome tint, structural blur, control
sheen, depth and stacking order. Liquid Glass uses a translucent soft white or
charcoal fill and a fine inset edge to separate the workspace from the sidebar. The file
canvas, System Monitor cards and CPU chart remain opaque. The native host
window effect is unchanged, and OS-specific visual acceptance remains open.

### macOS interaction feedback

On Mac, Appearance offers three illustrative material samples synchronized with
Window style. System default remains available in the selector. Reduce motion
is a separate local preference (`explorer.reduce-motion.v1`). Either that
preference or the OS motion setting disables the new motion. Resetting Appearance
clears the local overrides without overriding OS accessibility preferences.

Use 80 ms for row hover and button presses, 140 ms for content entry and
180 ms for panel entry and transitions between translucent materials. Entering
a directory, preview or image loading state exposes the status text immediately.
The rotating indicator waits 140 ms to avoid flashing on short reads. With
reduced motion the indicator is static. Never animate individual rows on mount
or delay navigation, cancellation or selection to finish an effect.

## Platform layout direction

[Strata Files](https://github.com/cristipufu/strata-files) guides the **entire macOS layout**.
[Glint](https://github.com/shadijhade/glint) is the reference for the **entire Windows layout** when Windows work starts.
These references cover window structure, navigation, file views, search, previews, settings, dialogs and progress states.
Preserve native system commands, selection semantics and local file safety across platforms.
The Windows redesign is deferred. The local baseline is the existing v1.0.0 tag.

### Mac workspace surfaces

In Storage History, keep the From and To markers synchronized across the plot, selectors and list. Use signed values for changes and preserve warnings about coverage. Stack selectors on narrow panels and keep the swap button reachable by keyboard.

For storage rankings below 630 CSS pixels of table width, place allocation and category or folder counts below the name. Keep logical size and actions in view. File selection highlights both the chart and table. Show usage evidence beside the list when space permits. When details appear below the table, move focus to them and return it on dismissal.

Disk Analyzer links chart and list highlights by directory ID. An outer sunburst segment highlights its parent in the directory list while the center names the child and reports its logical size. The neutral remainder is informational. Keep the directory list beside the chart at panel widths of 540 CSS pixels and above, then stack it below.

In Duplicates, identify files by their Keep and Compare copy labels so instructions remain accurate when the cards stack. Preserve focus while swapping files. In the Trash dialog keep both paths visible in a scrollable body and the Cancel action in a fixed footer. Flag the suggested keeper if it becomes the proposed removal.

In Cleanup Review, use an outline for preview, a checkmark and tinted row for selection, and a lock for protected files. Keep the caution acknowledgement and action buttons outside the scrollable details. Focus Cancel on opening a plan and restore focus to the originating control on dismissal.

System and storage dialogs use an opaque surface with a scrollable body. Keep the title and footer visible at 420 × 420. Pair capability icons with text, and use the reported free space when available. Download confirmations start with Cancel focused. Loading indicators follow the motion setting.

File Operations places group names beside actions at a dialog width of 560 CSS pixels and above. Keep the selection visible above the groups. Review dialogs focus Cancel. The permanent deletion prompt occupies its own line and wraps at narrow widths. Check the warning text and controls at 420 × 480.

The archive dialog scrolls its form between the header and action bar. Use a thin accent outline for the current preview, a checkmark and tinted background for extraction, and a separate keyboard focus ring. Keep the cancel action visible while archive operations run.

Quick Preview uses the same toolbar height as the image viewer. Keep zoom and search together above the document and allow the search field to wrap below zoom in the Inspector. At a preview width of 560 CSS pixels, arrange properties into two label–value pairs per row. The document and media backgrounds stay opaque.

Keep the photo canvas neutral and opaque. Place the active accent below the image, and repeat the A/B labels in the caption and filmstrip. At 640 × 480 the Info panel shares the row with both photos. Compact toolbars retain accessible button names when labels collapse into icons.

The macOS shell scopes workspace styling to `data-palette`. The variable definitions in `mac-workspaces.css` apply to Settings, Search, Storage, Duplicates, Applications, System Monitor, Photography, the Inspector, Activity and the dialog surfaces. The workspace inset scales from 12 to 24 CSS pixels. Related controls share a 12 px corner radius and a subtle edge. In higher contrast modes the outline becomes stronger and group shadows disappear.

- Window tint adds 2% of the chosen accent to opaque group surfaces. Turning it off keeps the accent for active controls. Keep chart metrics, photo tags, error messages and status badges semantically distinct.
- Single Settings sections use one main heading. All settings and search results retain their own main heading and a second level for each group. Keep slider values on the same line as their controls.
- Search places a collapsed location picker beside the page title in wide panes. Expanded location choices span the page. File previews and charts retain opaque backgrounds. Full-screen media keeps its dedicated viewing surface.
- The workspace fixture covers ten routes in light and dark schemes, checks control names and picker indicators, verifies contrast for Scan folder, and tests keyboard slider changes and reversible window tint.

### Mac control states

- Keep one visible picker arrow. Plain selects use the native indicator. The toolbar, earlier folders and labeled selects supply their own glyph. Show keyboard focus on the visible wrapper of transparent selects.
- Use the theme accent for selected file names, rows and menu actions. A separate inset outline identifies the active keyboard item in a range. Text selection uses a lighter tint. Reserve amber for matches in search and preview.
- Keep menus opaque even over glass. The file menu tracks pointer movement and arrow keys. Escape returns focus to the opener. Reset confirmations place Cancel first, with the primary action beside it.
- Check both color schemes with a non-default accent. Cover checked, disabled, pressed, expanded, hover and keyboard states. The native picker list and VoiceOver announcements require a host check.

### Mac workspace

- The inset sidebar separates workspaces, locations, insights and tools. Profile and Settings stay at the bottom.
- When tabs overflow, reserve space for New tab and divide the remaining width into whole tabs. Keep the active tab visible as the window, sidebar and density change. Leave room for both footer picker arrows.
- Use an 8 px sidebar inset and 12 px horizontal toolbar padding. Separate columns with short 1 px dividers. Liquid Glass uses 39% sidebar and 54% Inspector background layers over the window tint. Frosted uses 60% and 70% respectively. Leave text and the file canvas opaque. Respect system contrast and transparency overrides.
- Keep navigation and actions on one row from 725 CSS pixels of available pane width. Expand search on focus and while a query is present. Wrap tools below the path on narrower panes. Grid and Gallery share a thumbnail slider in the footer. At 660 CSS pixels or wider the path bar also offers Grid, Details, Columns and Gallery. The View mode picker retains all six choices in narrow panes.
- Gallery uses a virtualized horizontal strip. The initial preview can display the focused file without selecting it for a file operation. Selecting an item enables the existing command flow. The grid, list and gallery share selection and keyboard handling.
- The Settings toolbar presents categories horizontally. Color theme offers System, Graphite, Ocean, Sage, Violet and Rose. Window tint changes surfaces independently of accent color and material. The settings are local to the device. Reset Appearance restores System colors and enables tint.
- Search keeps scope and query controls above results. Storage keeps the chart and directory legend together on wide windows. Photography, Duplicates, Activity, Applications and System Monitor retain their specialized controls within the same shell.
- The platform webview renders these surfaces. This change adds no new native window APIs, filesystem permissions or services. Native Mac visual acceptance, Windows verification and the Windows redesign remain separate work.
