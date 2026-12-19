# Phase 07 — Desktop design system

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
sheen, depth and stacking order; the file canvas remains opaque. The native
host window effect is unchanged, and OS-specific visual acceptance remains open.
