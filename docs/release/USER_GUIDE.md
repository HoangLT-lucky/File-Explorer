# File Explorer 0.3.0 user guide

These instructions describe the test candidate. Use a disposable folder with a few copies of documents and pictures for your first session. See [installation and recovery](INSTALLATION.md), [shortcuts](SHORTCUTS.md) and the [qualification report](../PHASE25_VALIDATION.md).

## Browse and organize

1. Start in **Explorer**. Choose a sidebar location, use the address field to enter an absolute path, or select a mounted volume from **Drives**. Open **Earlier folders** in a crowded address bar to see hidden ancestors. Use Back, Forward and Parent to retrace your steps. Use Refresh when files change outside the app.
2. Choose **Details** for sortable columns, **List** for names, **Compact** for tighter rows, **Grid** for thumbnails, **Columns** for folder navigation or **Gallery** for a larger preview. Pick a sort field and use the direction button. Open **More folder options** for grouping, columns, hidden files, extensions and folders first.
3. Type in the search field to narrow the current folder. Clear the field to restore the listing. For a recursive search press Enter, check the scope and use **Find files**. See below for search sources.
4. Click a file, extend a range with Shift or toggle individual entries with Command or Ctrl. Check the selection count. **Add to review** saves a reference. Removing that reference leaves the original in place.
5. Use **More folder options → Add favorite** to save the current folder. Return through its Favorites list. The sidebar has a separate set of standard places. Drag these to reorder them or use Option/Alt with Up or Down. External file drops are blocked.
6. Open a new tab with the plus button. Use its context menu to duplicate, move or close tabs. **Dual pane** opens a second browser. Click inside a pane before navigating or searching. Use **Layouts** for saved arrangements. Choose **New Window** from File to work separately. Quit normally to save the workspace.

## Change files safely

Open **File operations** and choose an action. For a transfer, choose **Copy** or **Cut**, close the dialog, open the destination, then choose **Paste**. This file clipboard lasts for the running session. Text fields use system editing commands. Check source, destination and conflicts before confirming. New folders, rename, duplicate and symbolic links also depend on provider permissions.

Prefer Trash or Recycle Bin. On macOS the checked Trash command refuses symbolic links, files with multiple hard links and targets without stable native references. Inspect the original in Finder if the app declines the request. Permanent deletion requires separate confirmation and cannot be undone in the app. After cancellation, interruption or a partial result, open **File operations** and check the **Operation journal** before retrying. **System actions** shows the focused item's native permissions, open and reveal options.

## Search and inspect

- **Search** works from the selected folder. Try `name:invoice ext:pdf`. Direct search traverses the folder. The operating system source can fall back to direct search. Refresh or rebuild the local index before using indexed queries after upgrading. Enable content indexing only for folders whose text may be retained locally. Review exclusions and partial-result messages. Save recurring queries using **Save search**.
- Select a resident file to populate Inspector. Space opens quick preview. Use Find in preview for text and page controls where available. Audio and video depend on installed codecs. Office previews show extracted content and PDF pages are rasterized. Open the original in an appropriate application for full fidelity.
- Open an image in the viewer. Try Fit, actual size, zoom, comparison and synchronized navigation. **Photography** provides a contact sheet for the current folder. Use RAW + JPEG pairing, stars, flags, labels, Filters and Collections. Check which shots are selected before batch rating. Marks live in the local catalog. XMP export writes a sidecar and refuses an existing destination. A rejected flag does not remove a photo.

## Review an interrupted operation

The journal opens automatically inside **File operations** when a result needs review. It shows up to 256 items with unresolved entries first. Reconnect missing drives before comparing files. Opening the journal never repeats a rename, transfer or Trash request.

- Check the original name and the destination. A completed item in a batch can sit next to an interrupted or unstarted item.
- Keep hidden entries whose names start with `.explorer-`. A `-partial` entry can contain an unfinished copy. A `-previous` entry can hold the displaced destination. A `-source` entry can hold the original or the remaining part of a folder.
- For an uncertain Trash result, inspect both the original folder and Trash or Recycle Bin. Verify the contents before discarding a copy. When you understand what remains, refresh the folder and review a new plan for any further changes.

## Track File Explorer tasks

Choose **System Activity** then **Task Activity**, or open the background tasks button in the status bar and choose **View all tasks**. The compact view shows up to four jobs. Use **Active** for unfinished work, including paused jobs. **Finished** includes successful, failed and cancelled jobs that File Explorer still retains. Search by task, displayed name, status or ID.

A scan, preview or thumbnail may stay **Queued** while another job uses the same volume. A job marked **Cancelling** is still stopping. File Explorer waits for that step to return before giving the next job its turn. Older preview and thumbnail entries can disappear when the list fills. Removing a task entry leaves your files untouched.

When a job reports a total, its bar shows how much work it has counted. Folder and storage scans can keep finding entries as they run. **Total unknown** means the final count is still unavailable. The status badge tells you whether a task has finished.

Choose **Pause** where available. **Pausing** means File Explorer is waiting for a safe point. Choose **Resume** once the task is paused. **Cancel** asks the job to stop. It cannot undo work already completed. If updates fail, controls are disabled until a fresh reading arrives. Choose **Refresh** to try again.

## Quit File Explorer while tasks are running

- **Continue working** or Escape leaves your tasks alone. Choose this to resume a paused job or answer a prompt.
- **Wait for tasks to finish** keeps File Explorer open until its tasks finish. You can still choose **Continue working** while waiting.
- **Cancel tasks and quit safely** applies across windows. Each window saves first. The app then asks tasks to stop and waits for workers to finish. Completed changes remain. An operating system request can take time to return.

Closing one of several windows during activity offers only wait and continue. If a save fails, check available storage and try again. If the operating system forces the app to close, reopen **File operations** and review unfinished journal entries before retrying. File Explorer does not automatically repeat a transfer or deletion.

## Use System Activity from the keyboard

Choose **View → Focus System Activity** or press **Command+Shift+A** on macOS or **Ctrl+Shift+A** on Windows. Focus moves to your last tab, initially Overview. Use Left and Right to switch tabs, Home for Overview and End for Task Activity.

Use **Command+F** or **Ctrl+F** to reach the current filter. **Command+R** or **Ctrl+R** activates the available refresh or sample button. A single sample leaves paused monitoring paused. Diagnostics requires an explicit capture.

On an application or process name, press Enter to read details. The process inspector identifies the process, its PID and any restriction on quitting. Unsaved work is unknown. Press Escape inside the inspector to return to the selected row. If that row has disappeared, focus moves to the filter. Press Shift+F10 on a process name to review available actions. Escape dismisses the menu.

## Understand System Activity results

| Message                                  | What to do                                                                                                                                                                                        |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reading, loading or checking             | Wait for the current check to finish. A blank list during this time says nothing about how many items exist.                                                                                      |
| No matches                               | Clear the search or filters to see all returned items.                                                                                                                                            |
| No results or partial inventory          | A successful check covers the locations and processes File Explorer could inspect. A partial result may omit items. Refresh to check again. For startup items, you can also open system settings. |
| Access denied or authentication required | File Explorer could not access the requested information. Review your account permissions if appropriate, then retry. The app does not change permissions.                                        |
| Unavailable on this platform             | This check has no support on the current platform. Other views may still have readings.                                                                                                           |
| Another check in progress or a timeout   | Let other checks finish before retrying.                                                                                                                                                          |

If the first process sample fails, choose **Retry sample**. After a later failure, use **Sample now** or wait for the next automatic check. A manual check leaves monitoring paused if you paused it. Process rows and actions disappear until a successful check. A task list can show its last update with controls disabled. A failed History refresh removes the export preview. Diagnostics requires a new capture.

## Adjust System Activity settings

Open **Settings** and choose **Activity** on macOS or **System Activity** on Windows. You can also search Settings for **sampling**.

- **Sampling interval** sets a 3, 5 or 10 second delay after each completed cycle. The default is 3 seconds. Changes in Overview or Processes also update this preference.
- **Sample host metrics in the background** is off by default. Turn it on to update system readings every 10 seconds while the monitor window is hidden. Process lists stay paused. The OS may delay these readings. Choose **Pause** or leave Overview and Processes to stop sampling.
- **Show task notifications** is off by default. Turn it on for in-app notices about completed, failed or cancelled work. Check Task Activity for the full status. Safety prompts and existing errors remain enabled.
- **History retention** keeps the newest 100, 250 or 500 events. The default is 500. Export any records you need before confirming a smaller limit. Older entries are removed immediately and raising the limit cannot restore them. Other windows may need a refresh. If the limit changed elsewhere, reload it before trying again.

The **Always on** section explains the mandatory process checks. No preference can disable protected-process restrictions, identity checks or native confirmation.

## Review activity history

Open **System Activity → History**. The newest events appear first. Each shows the action, target, policy check, confirmation state, result, time and duration. A reason appears when a check fails. **Accepted** means File Explorer accepted a task request. Check **Task Activity** for progress.

- Use **Search history** or filter by action and result. The list shows 20 events per page. Choose **Refresh** to load new events and clear filters.
- Choose **Export matches** and select JSON or CSV. The preview includes every matching page and uses UTC. Review it before copying. If the clipboard is unavailable, select and copy the text manually.
- File Explorer keeps up to your chosen number of events locally across launches. This includes task controls, app quit and restart reviews, diagnostic captures, open file inspections and requests to open startup settings. Automatic readings are excluded. Task numbers and anonymous labels are meaningful only within a session. Names, file paths and the inspected data are omitted.

History may miss events if storage is busy or the app stops unexpectedly. Check the separate file operation and cleanup records when investigating changes to files.

## Review system recommendations

Open **System Activity → Overview**. An observation can reflect a single reading. Recommendations appear after three consecutive readings meet a threshold. Select one to inspect CPU usage, memory pressure, swap history, thermal state or the affected volume. The links only change the view.

- CPU must be at least 85% busy across the host. If process readings are available, **View CPU usage** focuses the CPU ranking. Otherwise it focuses the host chart.
- Memory pressure must be at warning or critical. Swap must be at least 80% full with the same reported capacity across the readings. The two checks are independent.
- Thermal pressure must be serious or critical according to the operating system.
- Low space requires 5% or less available on the same mount across three separate volume readings. Open **Disk details** and use **Refresh volumes** at least three seconds apart. Host sampling does not refresh drive capacity. **View capacity** selects the affected mount. APFS volumes can share space.

Pausing hides recommendations. Host recommendations clear when fresh evidence is missing. Capacity recommendations expire one minute after their last qualifying refresh. No recommendation changes a file or controls a process. A missing recommendation can also mean the device does not provide the reading.

## Capture diagnostics

Open **System Activity → Diagnostics** and choose **Capture snapshot**. The time shown is when the sample arrived. CPU, memory and network readings may refer to slightly different intervals. A dash indicates a missing reading. The **Partial sample** label means some processes may be missing.

Search by name or PID and select a process to see its resource readings and any matching parent and children. These relationships reflect the captured sample. Choose **Check open files** for a separate check of an eligible process. If the process has changed, capture a new snapshot and select it again. Windows currently shows system readings only.

Expand **Export redacted JSON** to review the exact report. Choose **Copy redacted JSON** and paste it into a text file or support request. If the clipboard is unavailable, select the preview and copy it manually. The report contains system metrics, process counts and metrics for the selected process. It excludes names, paths, identifiers and open file details. Use **Clear process selection** for a system-only report.

**Capture again** replaces the previous snapshot. **Clear snapshot**, leaving Diagnostics or hiding the document removes it from the view. Anything you already copied stays on the clipboard.

## Review startup and background items

Open **System Activity → Startup Items**. On macOS, the list covers filenames in your LaunchAgents folder and local LaunchAgents and LaunchDaemons folders. A definition can be present without being registered, enabled or running. App-managed login items and system services may be absent.

Choose **Open system settings** to manage activity. On macOS, choose **General → Login Items & Extensions**. On Windows, the button opens **Startup Apps**. Windows inventory is currently unavailable. Background permissions for supported Windows apps are under **Installed apps → Advanced options**.

File Explorer does not enable, disable, remove or run these definitions.

## Check photo and video work on macOS

In **Applications**, select an editor and choose **Check activity**. Choose **Start live** to resample. For an individual helper, open **Processes**, set the safety filter to **Photo and video apps**, then select a row. The **Overview** and **Safety** sections show the last observation.

| Editor          | Possible activity             |
| --------------- | ----------------------------- |
| Lightroom       | Catalog update or export      |
| Photoshop       | Scratch file or document save |
| Luminar         | RAW processing or export      |
| Capture One     | Catalog or session update     |
| Premiere Pro    | Render or video export        |
| DaVinci Resolve | Render or cache update        |

**Inferred** means the matched application and measured disk activity suggest a possible task. File Explorer cannot see the editor’s job queue, identify which file received a write or confirm a save. A partial sample can miss helpers. A zero or unavailable write rate gives no assurance that work is finished.

These processes are monitor-only. Check progress in the editor and wait for saves and exports to finish before closing it or disconnecting storage.

## Inspect a process on macOS

In **Processes**, select a name to open its details. Choose **Actions** or right-click a row. Check the PID in the menu before choosing **Copy PID**. **Reveal application** asks Finder to select the matched app. If an app cannot be matched, the menu explains why the command is unavailable.

Choose **Protected processes** in the safety filter to find recognized critical processes, security services and system or privileged processes. Open **Safety** to see the reason. These processes have no override for quitting or checking open files. Other processes can also be locked when their identity or ownership is uncertain.

**Sample now** refreshes the activity readings once, even when automatic updates are paused. For Google Chrome, Firefox and Notion installed directly in `/Applications`, filter by **Quit review available** and choose **Actions** then **Quit…** on the main process. A review requires a current-user process and a matching signed app. Save all work first. The app may close all its windows.

Verify the app and PID in the native prompt. Cancel is the default. Approval expires after 15 seconds. After **Request Quit**, File Explorer watches for exit for five seconds. If the app is still running, check it for a save prompt. If exit is uncertain, check the app before trying again. Use **Sample now** to refresh a paused list. File Explorer never retries automatically.

To reopen a supported app after quitting, choose **Actions** then **Restart…**. Save your work first. Check the application name and PID, then choose **Quit and Reopen** in the separate Mac dialog. Cancel is the default. This can close all windows. The app decides which documents to restore.

File Explorer waits up to five seconds for normal exit. If you see a save prompt, resolve it in the app. Restart stops if the app keeps running or exit is uncertain. If the installation changes, another copy starts or approval expires, the app may stay closed. Check the app before opening it manually. **Restart verified** means File Explorer found a new process for the same signed app. Use **Sample now** to locate it.

**Force Quit…** may become available in the same process menu for up to 30 seconds if normal quit failed and the host saw no new activity or writes during its checks. A frozen window can still have active background work. If the command stays locked, File Explorer could not establish the conditions for a review.

If you hide File Explorer while waiting for a response or while the offer is visible, the Force Quit option expires. Check the app before starting another normal quit request.

Check the app for a save prompt first. Force quitting can lose unsaved work or damage files. Verify the app and PID again. The separate native dialog defaults to Cancel. The Force Quit button requires you to acknowledge the risk. Confirmation expires after 15 seconds. New activity or changed identity blocks execution. Cancellation consumes that review. Check the app if exit cannot be verified.

## Analyze storage

- **Storage** shows mounted volumes. Select **Analyze current folder** for a scan. Review excluded entries and errors before interpreting totals. Compare logical and allocated sizes. Open a child folder or the treemap to drill down. Use the view menu for file lists and history. Inactivity is inferred from available timestamps.
- **Duplicates → Scan folder** groups matches. Compare both sides and verify a keeper before reviewing a removal. Treat visually similar images as suggestions. **Scan for cleanup** in Storage has its own selection, preview and confirmation. No cleanup recommendation runs automatically. Recheck Trash and rescan after a partial operation.
- **Activity** lists background jobs and available cancellation controls. A blocked OS operation can finish after cancellation is requested.
- For removable storage, connect and mount it in the OS first. Wait for jobs to finish before ejecting through the OS. After reattachment, verify the volume identity and refresh. Review the explicit download prompt before accessing online-only items.

## Work with archives

Select an existing archive, open **Archives**, review limits, enter a password if required and choose **Open archive**. Preview a member, select the required paths, then choose **Extract selected** and a new destination name. To create an archive, select source items and choose **Create**. Folder selection can include hidden items. ZIP, TAR, TAR.GZ, single-stream GZIP and a subset of 7Z are supported. ZIP encryption leaves file names visible. See [format and resource limits](../PHASE20_VALIDATION.md).

## Adjust the workspace

**Settings** changes the local display name, avatar, theme, density, material and panels. These settings apply on this device. Solid panels are used for applicable accessibility preferences. Drag the panel dividers or focus a divider and use arrow keys. On small windows open panels from the toolbar. Scroll the sidebar to reach lower places. Use **Restore default layout** to recover panel placement.
