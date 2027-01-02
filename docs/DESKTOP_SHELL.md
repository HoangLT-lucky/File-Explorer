# Desktop application shell

## Phase 29 · System Activity

Choose **System Activity** in the left sidebar or the pulse icon on the collapsed rail. The first visit opens Overview. Subsequent visits return to the last selected tab. Use Left and Right to switch tabs, Home to reach Overview and End to reach Task Activity. The expanded sidebar also offers direct links. **System Monitor** opens Overview and **Activity** opens Task Activity.

Folder tabs, split panes and their histories stay in the Explorer session. System Activity replaces the location strip while open. The shell filters unavailable folder commands in its menu, native events and keyboard shortcuts. The sidebar, maximize and layout controls remain available.

The device preference `explorer.system-activity.v1` accepts only the four workspace names. If storage fails the choice lasts for the current window. Startup still opens Explorer. Returning from another workspace starts a fresh monitor. Going directly between Overview and Processes preserves the sampling interval, pause state, process filter and selection. See [Phase 29 validation](PHASE29_VALIDATION.md).

Phase 06 implements a native-decorated Tauri window with a tab strip, navigation toolbar,
address field, global workspace search, navigation sidebar, main content, preview/properties
panel, status bar and background-task drawer. The preview has an explicit unselected state;
file enumeration, file previews and indexed file search remain later integration work.

## Ownership and lifecycle

`App.tsx` renders presentation state. `shell/controller.ts` owns workspace navigation,
commands, notifications, serialized saves and lifecycle coordination. `gateway.ts` is the
only presentation IPC adapter. No React component performs filesystem operations.
Rust command adapters validate requests and marshal bounded responses. The existing native
volume provider performs discovery on a blocking worker with single-flight admission.
The existing central job manager runs the synthetic CPU workload and supports cancellation.

Startup restores a validated workspace from the Phase 05 SQLite storage worker, restores
logical window geometry, checks monitor visibility before positioning, and acknowledges
renderer readiness. Invalid or incompatible layout payloads fall back to defaults. Storage
initialization failure preserves existing data and terminates with a failure exit code.

Workspace changes and window move/resize events debounce saves by 250 ms. Saves are serialized
and use the bounded storage queue. Native geometry is sampled in Rust rather than trusted
from JavaScript. Maximized windows preserve the last saved normal geometry. Close requests,
menu Quit and the platform primary-modifier Quit shortcut route through save-before-exit.
A failed save keeps the window open and shows a retryable notification. The Rust runtime
cancels jobs on exit and joins the workers after the event loop; storage drains queued work
and checkpoints on drop. Forced termination cannot guarantee the last debounced edit.

## Interaction contracts

- At most 32 tabs; at most 100 in-session history entries per tab.
- Sidebar width 140–360 logical pixels; preview width 180–400. Pointer capture and keyboard
  arrows support resizing. Both panels can collapse; geometry and visibility persist.
- One command registry drives toolbar, native menus, application menu, context menu and
  keyboard shortcuts. Primary modifier is Command on macOS and Control on Windows.
- Context menus accept pointer activation and Shift+F10; arrows navigate, Escape dismisses,
  and focus returns to the invoking control. Native Edit menu preserves standard clipboard
  and undo behavior for text fields.
- Notifications are bounded to four visible messages and identical messages are coalesced.
- Task snapshots poll sequentially every 500 ms, never with overlapping requests. Snapshots
  are bounded by the existing job manager retention policy; the drawer can cancel active work.
- Loading, empty, unavailable desktop/location/volume, partial-volume discovery and offline
  states are explicit. Offline detection reports webview network state, not filesystem reachability.
- Global search currently filters workspace tab locations. It does not claim to search files.
- Address navigation stores location text, never converts display strings into filesystem authority.

## Limits and security

All new commands validate main-window identity, protocol version and request IDs. Rust denies
unknown request fields; generated TypeScript and CSP-safe runtime validators mirror Rust
schemas. Workspace dimensions, tab count, path-text length and active index are bounded.
The frontend has no unrestricted file, shell, HTTP or process capabilities. Volume responses
contain at most 256 display labels of 256 characters. Native menu events execute registered
commands only. Probe reporting is accepted only in an isolated `--smoke-test` run.

Window state currently belongs to the single `main` window. Separate independent windows,
full-text file search, connected file selection/previews and file listing are not implemented
in this shell phase. Native Windows behavior and monitor hot-plug need platform qualification.

## Verification

See [Phase 06 validation](PHASE06_VALIDATION.md). The native smoke test performs a CPU-bound
Rust background job, 120 animation frames and eight React tab-click interactions, then saves
and restores tabs through SQLite. The acceptance threshold is a maximum frame interval below
250 ms, at least one active native job, all eight interactions and a successful restore.

## Phase 26 shell refinement

The current shell has up to 256 tabs, two independently navigable panes per
tab, native file previews and actual file search (see later phase validation
documents; the initial Phase 06 description above is historical). Each tab
can persist an optional split ratio and active-pane index. Resize the divider
by dragging, using the arrow keys, Home/End, or double-clicking to reset. Below
645 logical pixels of available browser width, panes stack without changing
the stored orientation. Automatic workspace transitions preserve tab state;
explicit layouts can restore a saved session. Storage scan scope follows the
resolved native location of the active pane. Settings and Activity do not
display the file-location toolbar or tab strip. See [Phase 26 validation](PHASE26_VALIDATION.md).

## Phase 26 settings refinement

Settings provides category search, section navigation and confirmed scoped
resets. Folder defaults apply to new panes without saved folder preferences;
existing session and folder overrides take precedence. Photography and storage
share persisted keys with their owning workspaces. Layout changes apply to the
current shell and saved Explorer/Gallery preferences. Protected-file policy is
not configurable. The development-only Settings specimen is not the production
route. See [Phase 26 validation](PHASE26_VALIDATION.md).

## Phase 26.8 left-side workspace navigation

Workspace navigation is exclusively on the left. The expanded sidebar
contains labeled workspace links, favorites and drives; Storage adds grouped
Analysis, Files and Cleanup links while active. Collapsing the sidebar
retains a vertical icon rail with accessible names and Settings. Sidebar visibility and width stay global across automatic workspace switches; explicitly applying a saved layout may still change them. The former
horizontal top navigation and Auto-hide/Hidden preference are retired; any
old `explorer.top-menu.v1` value is ignored. The location tabs and contextual
Application command menu remain separate from workspace navigation. Narrow
windows still use the existing overlaid full sidebar.

Photography now offers the same native-path mounted-volume and managed-root
picker as Explorer, plus refresh and the current folder path. It remains
available if directory browsing fails, independently of Storage scan scope.
Photography uses the first pane of the active tab; Gallery supports both panes.

Gallery remembers its own view without replacing Explorer's saved view.
Grid and Gallery offer 100–320 px thumbnail scale controls, with validated
device-local preferences and existing virtualized rendering. Changing the
scale does not change file content, preview permissions or browsing snapshots.

### Independent disk-analysis scope

Explorer's mount menu navigates by native path and observed identity; Storage's
analysis scope is a separate in-memory choice. Current folder is the default.
Selecting a mount never starts or changes a running job. Scan results and
history are labeled with their own root; unavailable/replaced mounts prevent
new explicit scans or actions on stale results. Cloud-managed roots remain
navigation-only. Capacity bars refer to individual mounted filesystems, not
aggregate physical disks. Refreshing a partial inventory is not evidence of
disconnection.

### Storage Overview (Phase 26.7)

The overview renders one capacity panel and a compact mount selector. Folder
analysis shows an explicitly labeled preview of the first nontechnical mount,
not inferred folder-to-device membership. Native capacity, observed logical
bytes, allocated/private estimate, and cleanup review are separate metrics.
Remaining capacity uses exact integer subtraction. Technical paths under
`/System/Volumes/` are collapsed for presentation only; no permission or
protection rule depends on this grouping. File type and modified age switch
between alternative observed distributions; charts retain their real scan
root and scope. The layout stacks when the storage content container narrows.

Storage detail views follow the same themed panel design: analyzer,
largest folders, file types/age, large files, inactivity, forgotten downloads,
review references, protection settings, and scan/cleanup history. The Storage
view picker keeps duplicate detection in the workspace with its existing
current-folder scan; the standalone Duplicates workspace remains available.
Disk-analysis scope controls are hidden on independent duplicate, review
queue and cleanup history pages. File list summaries distinguish page bytes
from the total match count. An optional chart compares the first 12 sizes on
the current page against the largest listed file; switching pages or inactivity
filters invalidates previous evidence and actions.
