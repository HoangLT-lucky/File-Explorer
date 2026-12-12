# Phase 11 · Filesystem monitoring

Opening a native directory registers a nonrecursive watch before the job manager starts the directory scan. The Rust platform adapter uses notify 8.2 with FSEvents on macOS and ReadDirectoryChangesW on Windows. Up to four retained snapshot leases and two active scans share a maximum of six roots. Releasing, cancelling or evicting a snapshot or closing a window releases its lease. Idle watches survive eight monitor ticks to bridge refreshes and can be reclaimed sooner under pressure.

## Delivery and recovery

- Native callbacks increment an atomic counter. One monitor checks every 50 ms, waits for 100 ms of quiet and reconciles after at most 600 ms of accumulated activity, subject to I/O. Native loss flags, errors or 1,024 pending hints force reconciliation.
- Each scan compares immediate children by native name, metadata and available identity. A matching volume and file ID plus creation time can pair a removal with a creation. Cross-root moves can appear as separate events. Snapshots represent net changes. A transient file created and removed inside one batch can disappear from the result.
- Above 4,096 entries or with restricted child metadata the adapter uses an order-independent digest and refreshes the root on change. Reconciliation still enumerates the directory. A slow device can delay other roots. Small directories and failed registrations get a two-second safety scan. Larger watched directories get a 15-second safety scan.
- A separate thread compares native mount lists every two seconds. Partial lists preserve previously seen mounts. Changes to a drive between samples at the same mount path can be missed.
- The storage worker invalidates parent and child keys, including both rename endpoints. Cache keys use Unix bytes or Windows UTF-16LE. Path-matched file metadata, thumbnail metadata and search index observations expire together. Lost detail, mount changes, more than 256 affected paths or failed storage submission trigger a full derived-cache reset. User tags, saved searches, history and original files remain untouched.
- The desktop targets the owner with a directory-changed event containing up to four decimal snapshot IDs. It retries stale IDs every two seconds until release. The renderer defers changes during modal operations and reloads through the normal cancellable DirectoryScan job with the current filters. Row selections reset because ordinals can change. A volumes-changed event has no path payload and refreshes the drive lists. No new command or filesystem permission is required.

## Local evidence and remaining work

On Apple silicon macOS, 104 Rust tests, 34 frontend tests and eight Chromium/WebKit core explorer checks passed. The desktop smoke test exercised two windows. The live filter browser test uses a fixture. The smoke test measures startup and responsiveness, not native change delivery.

Run `cargo test --locked -p explorer-platform --test monitoring -- --nocapture` with native events enabled. One debug run took 157 ms from starting 100 writes and one mkdir to the first observed batch. It also covered 100 renames, repeated writes, removals and missed-event recovery. The restricted sandbox exercised the two-second fallback. These timings exclude UI rendering.

Mount transitions use synthetic provider snapshots and a disposable disappearing directory. Windows x64 platform library Clippy passed via cross-compilation. The test build requires a Windows SDK header (malloc.h) unavailable on this Mac. Physical unplug, network outages, Windows and Intel macOS remain unverified. The existing [native CI matrix](../.github/workflows/validate.yml) runs workspace tests on Windows x64 and both macOS architectures. Validate with disposable removable storage on each target. Open a filtered pane on the device, change files externally, disconnect, check the unavailable state and drive list, reconnect and verify the refreshed listing.

Search integration covers persisted index-state invalidation and active filename filters. The project has no full-text indexing producer or thumbnail decoder yet. Monitoring covers retained browse roots only. Large-directory scans add an initial enumeration and need further profiling on slow devices.
