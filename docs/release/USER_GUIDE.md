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

Prefer Trash or Recycle Bin. On macOS the checked Trash command refuses symbolic links, files with multiple hard links and targets without stable native references. Inspect the original in Finder if the app declines the request. Permanent deletion requires separate confirmation and cannot be undone in the app. After cancellation, interruption or a partial result, open **View journal** and inspect each destination before retrying. **System actions** shows the focused item's native permissions, open and reveal options.

## Search and inspect

- **Search** works from the selected folder. Try `name:invoice ext:pdf`. Direct search traverses the folder. The operating system source can fall back to direct search. Refresh or rebuild the local index before using indexed queries after upgrading. Enable content indexing only for folders whose text may be retained locally. Review exclusions and partial-result messages. Save recurring queries using **Save search**.
- Select a resident file to populate Inspector. Space opens quick preview. Use Find in preview for text and page controls where available. Audio and video depend on installed codecs. Office previews show extracted content and PDF pages are rasterized. Open the original in an appropriate application for full fidelity.
- Open an image in the viewer. Try Fit, actual size, zoom, comparison and synchronized navigation. **Photography** provides a contact sheet for the current folder. Use RAW + JPEG pairing, stars, flags, labels, Filters and Collections. Check which shots are selected before batch rating. Marks live in the local catalog. XMP export writes a sidecar and refuses an existing destination. A rejected flag does not remove a photo.

## Analyze storage

- **Storage** shows mounted volumes. Select **Analyze current folder** for a scan. Review excluded entries and errors before interpreting totals. Compare logical and allocated sizes. Open a child folder or the treemap to drill down. Use the view menu for file lists and history. Inactivity is inferred from available timestamps.
- **Duplicates → Scan folder** groups matches. Compare both sides and verify a keeper before reviewing a removal. Treat visually similar images as suggestions. **Scan for cleanup** in Storage has its own selection, preview and confirmation. No cleanup recommendation runs automatically. Recheck Trash and rescan after a partial operation.
- **Activity** lists background jobs and available cancellation controls. A blocked OS operation can finish after cancellation is requested.
- For removable storage, connect and mount it in the OS first. Wait for jobs to finish before ejecting through the OS. After reattachment, verify the volume identity and refresh. Review the explicit download prompt before accessing online-only items.

## Work with archives

Select an existing archive, open **Archives**, review limits, enter a password if required and choose **Open archive**. Preview a member, select the required paths, then choose **Extract selected** and a new destination name. To create an archive, select source items and choose **Create**. Folder selection can include hidden items. ZIP, TAR, TAR.GZ, single-stream GZIP and a subset of 7Z are supported. ZIP encryption leaves file names visible. See [format and resource limits](../PHASE20_VALIDATION.md).

## Adjust the workspace

**Settings** changes the local display name, avatar, theme, density, material and panels. These settings apply on this device. Solid panels are used for applicable accessibility preferences. Drag the panel dividers or focus a divider and use arrow keys. On small windows open panels from the toolbar. Scroll the sidebar to reach lower places. Use **Restore default layout** to recover panel placement.
