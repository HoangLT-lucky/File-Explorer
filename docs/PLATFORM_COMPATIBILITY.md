# Platform compatibility

> [Phase 29 · SA-34](PHASE29_VALIDATION.md#sa-34--safety-testing) The additional native dispatch guard applies to macOS. Windows keeps process control unavailable. The process audit runs 31 shared checks and adds one native guard check on macOS.

> [Phase 29 · SA-33](PHASE29_VALIDATION.md#sa-33--functional-testing) The validation workflow runs the walkthrough on macOS ARM64, Intel macOS and Windows x64 builds. Windows expects explicit unavailable states for process, application and local startup inventories. Only macOS ARM64 ran natively during local validation.

> [Phase 29 · SA-32](PHASE29_VALIDATION.md#sa-32--performance-optimization) The ranking workload uses Node. Chromium and WebKit report scrolling intervals. Chromium adds script duration and heap measurements. The native process sampler is macOS-specific. Windows and physical Intel performance remain unverified.

> [Phase 29 · SA-31](PHASE29_VALIDATION.md#sa-31--empty-loading-and-error-states) An unsupported process provider shows its platform limitation. Startup Items retains the system settings shortcut even when local inventory is unsupported. Denied requests were simulated through the transport fixture.

> [Phase 29 · SA-30](PHASE29_VALIDATION.md#sa-30--keyboard-shortcuts-and-accessibility) Command+Shift+A on macOS and Ctrl+Shift+A on Windows focus System Activity. Chromium and WebKit exercised both modifier layouts. The macOS ARM64 probe checked a synthetic Control+Option arrow. Windows execution and spoken VoiceOver output remain unverified.

> [Phase 29 · SA-29](PHASE29_VALIDATION.md#sa-29--system-activity-settings) Task notices use the in-app notification area. No OS notification permission or background service is required. Webview visibility and timer throttling can differ by platform. Native Windows behavior remains unverified.

> [Phase 29 · SA-28](PHASE29_VALIDATION.md#sa-28--history-and-audit-log) History uses the shared SQLite worker on both platforms. Recorded actions depend on available native providers. Windows layouts and shared-library builds do not verify Windows execution.

> [Phase 29 · SA-27](PHASE29_VALIDATION.md#sa-27--rule-based-recommendations) Rules use supported readings on each platform. When process readings are unavailable, the CPU link focuses the host chart. Thermal and memory pressure require reported OS state. Native Windows behavior remains unverified.

> [Phase 29 · SA-26](PHASE29_VALIDATION.md#sa-26--diagnostics-center) Diagnostics uses the existing macOS resource, process and eligible open-file providers. Windows can request available host readings. Windows process inspection remains unavailable. The selectable JSON preview provides a fallback when clipboard access is denied.

> [Phase 29 · SA-25](PHASE29_VALIDATION.md#sa-25--startup-and-background-items) macOS opens the fixed System Settings application. Windows dispatches the documented `ms-settings:startupapps` URI. Windows inventory and native Windows execution remain unverified. No private login database or deprecated registration API is used.

> [Phase 29 · SA-24](PHASE29_VALIDATION.md#sa-24--photographer-specific-monitoring) Photo and video activity requires the macOS bundle and process adapters. Windows has no equivalent process sample yet. The independent cleanup checks can recognize supported executable names on both platforms.

> [Phase 29 · SA-23](PHASE29_VALIDATION.md#sa-23--shutdown-protection) The shared host intercepts ordinary exit requests and the last window close. Forced termination and power loss can bypass the checkpoint on either platform. Windows native quit behavior still requires Windows validation.

> [Phase 29 · SA-22](PHASE29_VALIDATION.md#sa-22--file-operation-integrity) The shared transfer engine uses the existing exclusive rename, checked removal and local file readers. Native macOS and Windows differ in metadata, link and Trash support. A missing Trash receipt never authorizes a permanent delete. Windows execution remains a separate qualification gate.

> [Phase 29 · SA-21](PHASE29_VALIDATION.md#sa-21--task-lifecycle-and-scheduling) The scheduler consumes existing macOS device IDs and Windows volume serials through the shared filesystem abstraction. Unidentified volumes share one fallback slot. These values are scheduling hints only. Native Windows scheduling and removable media behavior need hardware verification.

> [Phase 29 · SA-20](PHASE29_VALIDATION.md#sa-20--task-manager-interface) Task Activity uses the shared scheduler and generated transport on both platforms. A producer supplies a name only when a displayable final path component is available. Windows path handling has portable tests. Native Windows execution remains unverified.

> [Phase 29 · SA-19](PHASE29_VALIDATION.md#sa-19--advanced-process-actions) The three macOS main applications eligible for normal quit can request restart. This requires a single instance, an unchanged fixed installation and a verified signed image. AppKit handles reopening. Windows returns unsupported.

> [Phase 29 · SA-18](PHASE29_VALIDATION.md#sa-18--protected-system-processes) On macOS the adapter uses libproc flags, credential samples, image location and Security framework signing records. The shared denial rules are portable. Windows process discovery and controls remain unavailable.

> [Phase 29 · SA-17](PHASE29_VALIDATION.md#sa-17--restricted-force-quit) The restricted force review uses AppKit and Darwin counters on the same three signed macOS products as normal quit. The action is unavailable when verification fails. An app with a hung window may still show process activity and remain locked. A sandboxed caller may be denied. Windows has no implementation.

> [Phase 29 · SA-16](PHASE29_VALIDATION.md#sa-16--graceful-termination) macOS supports review of standard Google Chrome, Firefox and Notion main executables in `/Applications` with the expected Developer ID signatures. Other locations, versions with different identities and helpers stay locked. Windows has no process inventory or quit adapter. The force review is a separate SA-17 operation.

> [Phase 29 · SA-15](PHASE29_VALIDATION.md#sa-15--context-menus-and-toolbar) Reveal application requires a current macOS bundle match. Acknowledgment covers dispatch to Finder. The final selection depends on Finder. Windows still lacks native application and process inventory. Copy PID requires clipboard access in the webview.

> [Phase 29 · SA-14](PHASE29_VALIDATION.md#sa-14--process-inspector) macOS uses the installed SDK’s libproc descriptor list and vnode metadata APIs for eligible current-user processes. Coverage varies with permissions, descriptor churn and the process lifetime. A descriptor can close or be reused during a check. The Windows provider returns unsupported for open file inspection.

> [Phase 29 · SA-13](PHASE29_VALIDATION.md#sa-13--advanced-process-monitor) The Mac process table reports the BSD state observed during the sample. Runnable includes processes waiting for CPU time. The renderer handles absent fields and unsupported providers. Windows per-process telemetry remains unavailable. Executable architecture, paths and signatures are outside this snapshot.

> [Phase 29 · SA-12](PHASE29_VALIDATION.md#sa-12--applications-monitor) macOS matches accessible executables to discovered application bundles, including nested helpers. Helpers outside those bundles remain unmatched. Windows application discovery and per-process sampling are unavailable. The Windows visual fixture exercises the layout only.

> [Phase 29 · SA-11](PHASE29_VALIDATION.md#sa-11--network-gpu-and-energy) macOS reports single-accelerator driver utilization when available, OS thermal state and Low Power Mode. Windows uses IP Helper interface counters and system power status. Windows GPU utilization and thermal state remain unsupported in this adapter. Native Windows execution is pending.

> [Phase 29 · SA-10](PHASE29_VALIDATION.md#sa-10--disk-activity-monitor) macOS reads whole-media length and per-device driver rates when IOKit exposes them. Windows requests a combined read and write rate for physical disks through PDH. Native Windows execution remains unverified. Mounted logical volumes show capacity separately on either platform. Per-volume throughput is unavailable.

> [Phase 29 · SA-09](PHASE29_VALIDATION.md#sa-09--memory-monitor) macOS reports file-backed and purgeable pages when Mach VM counters are available. Access to swap and pressure can vary by environment. Windows uses performance information for system cache and available RAM, with a fallback for physical RAM. Windows x64 and ARM64 execution awaits native CI.

> [Phase 28.26](PHASE28_VALIDATION.md#2826--release-validation) ARM64 ran natively and x86_64 ran through Rosetta on Apple silicon. Windows x64 and ARM64 library checks covered compilation only.

> [Phase 28.21](PHASE28_VALIDATION.md) macOS uses libproc for the effective user and IOKit for observed whole media. Windows uses Windows Terminal Services process enumeration filtered to the current session and a local PhysicalDisk performance counter. Windows adapters cross-compile for x64. Native Windows testing remains outstanding.

> [Phase 28.20](PHASE28_VALIDATION.md) Desktop windows coordinate through Web Locks. When unavailable, scheduling is limited to the primary native window. Quiet hours follow local time. Scheduling requires the app to be running and timers may be delayed during sleep or suspension.

> [Phase 28.19](PHASE28_VALIDATION.md) Recovery Planner uses the existing native ownership, storage, access and activity checks. macOS tests covered open files and keeper changes. Windows x64 passed application and platform cross-checks. Native Windows behavior still needs testing.

> [Phase 28.18](PHASE28_VALIDATION.md) Windows uses Cloud Files state and the pinned attribute. macOS reads iCloud transfer, conflict, error and upload properties. Finder remains authoritative for Keep Downloaded. Third-party providers may omit these properties. Live provider and Windows hardware verification remain outstanding.

> [Phase 28.17](PHASE28_VALIDATION.md) Migration reuses the macOS and Windows transfer adapters. Verification compares file data, modification times and permissions as exposed by the filesystem. Unsupported precision or permissions can prevent verification. Recheck on Windows hardware and removable media before claiming full compatibility.

> [Phase 28.14](PHASE28_VALIDATION.md) uses System Settings and Disk Utility on macOS. Windows uses Settings destinations for Storage, About and account sync. The Windows x64 platform library passed cross-checks. Live Windows handoffs await validation.

> [Phase 28.10](PHASE28_VALIDATION.md) uses Finder on macOS and delegates inventory and removal to Installed apps on Windows. Windows x64 cross-checks passed. Native Windows dispatch awaits verification.

> [Phase 28.3](PHASE28_VALIDATION.md) · Native macOS Trash and restore passed with a disposable fixture. Windows x64 and ARM64 libraries passed cross-target Clippy. USN availability, actual Recycle Bin behavior and fixed-drive classification still require native Windows testing.

> [Phase 25 compatibility results](PHASE25_VALIDATION.md) · Tested ARM64 and translated x86_64 disk-image copies on macOS 27.2.1. Native Intel and Windows 11 remain unverified.

> [Phase 23](PHASE23_VALIDATION.md) · macOS ARM64 recovery and disposable image tests passed. Windows x64 and ARM64 application and platform library cross-checks passed. Native Windows 11 behavior and physical hot-unplug remain unverified.

> [Phase 22](PHASE22_VALIDATION.md) lists platform shortcuts, preview and launch differences, mount events, privacy limits, indexed search, UNC and long paths. Windows 11 execution is still outstanding.

> [Phase 21](PHASE21_VALIDATION.md) supports OS-mounted devices and shares, macOS iCloud Drive and CloudStorage, and Windows sync roots and OneDrive. Windows library cross-checks and native macOS tests have different coverage.

> [Phase 20](PHASE20_VALIDATION.md) uses Rust archive codecs on both targets and platform-specific creation and exclusive rename. macOS ARM64 runtime checks passed. Native Windows testing remains open.

> [Phase 19](PHASE19_VALIDATION.md) uses native file IDs, allocation facts and the platform Trash adapter. macOS ARM64 validated locally. Windows x64 libraries cross-checked. Native Windows and real Recycle Bin behavior remain unverified.

> [Phase 18](PHASE18_VALIDATION.md) uses native object IDs, the preview helper and Trash or Recycle Bin. macOS ARM64 tests passed. Windows library cross-checks used pure Rust BLAKE3. Windows runtime qualification remains open.

> Phase 17 introduced Spotlight. Phase 22 adds Windows Search with direct fallback. Tantivy is shared. Native Windows search results and cloud providers still require runtime validation. [Platform evidence](PHASE17_VALIDATION.md).

> [Phase 16](PHASE16_VALIDATION.md) · APFS allocation, sparse files and full-clone signals were exercised on Apple Silicon. Windows x64 platform Clippy passed. Windows runtime, physical removable drives and mounted network shares remain unverified.

> [Phase 15](PHASE15_VALIDATION.md) uses ImageIO and Core Image on macOS and installed WIC codecs on Windows. A Sony ARW was verified on Apple Silicon. Camera support depends on model and system codec availability.

> [Phase 14](PHASE14_VALIDATION.md) uses ImageIO and bounded TIFF strip reads on macOS, and WIC clipping, scaling and color contexts on Windows. Only the ARM64 Mac runtime has been exercised locally.

> [Phase 13](PHASE13_VALIDATION.md) uses ImageIO, CoreGraphics and system libarchive on macOS, WIC and Windows.Data.Pdf on Windows, and webview playback. Windows x64 platform Clippy passed by cross-compilation. Windows 7Z remains unavailable.

> [Phase 12](PHASE12_VALIDATION.md) exercised ImageIO, RAW, PDF, video and document thumbnail providers on macOS ARM64. The Windows WIC adapter was cross-checked for x64. Runtime validation is pending on Windows.

> [Phase 11](PHASE11_VALIDATION.md) · macOS ARM64 native notification delivery passed. Windows notification delivery and physical media disconnection remain unverified.

> [Phase 10](PHASE10_VALIDATION.md) · macOS exercised a local cross-volume move. Windows x64 adapter Clippy passed through cross-compilation. Recycle Bin restore is delegated to Windows. Native Windows validation remains pending.

> Phase 08 was verified on macOS ARM64 with Chromium/WebKit browser tests, native filesystem benchmarks and native debug-shell startup/IPC smoke. Windows runtime, native screen readers and a native 100k-file renderer soak are not claimed. Existing Windows CI runs the same regression suites. [Evidence](PHASE08_VALIDATION.md).

Phase 06 native validation was run on macOS ARM64; Windows remains unverified locally. Existing `.github/workflows/validate.yml` matrix runs native build, tests and smoke on Windows x64 and macOS hosts. Monitor hot-plug and mixed-DPI window placement require manual qualification.

> Phase 05 SQLite/cache tests were run on macOS ARM64. Windows path encoding has portable tests, but native Windows SQLite locking, recovery and timing remain unverified locally; the Windows CI matrix runs the same tests and benchmark.

> Phase 04: [central background jobs and task manager contract](BACKGROUND_JOBS.md) are implemented. See [validation and limits](PHASE04_VALIDATION.md). Jobs are in-memory; no durable job schema or mutation authorization is added.

> Phase 03: the [filesystem engine](FILESYSTEM_ENGINE.md) implements bounded native enumeration and immutable pagination. See [actual performance and validation](PHASE03_VALIDATION.md). No new frontend filesystem IPC is exposed.

> Phase 02 implementation: see [platform interfaces and native behavior](PLATFORM_LAYER.md) and [capability validation and remaining qualification](PHASE02_VALIDATION.md). Native APIs remain behind Rust application ports; no new frontend filesystem IPC is exposed.

> Phase 01 update: the following is the Phase 00 design baseline. See [implemented foundation](FOUNDATION.md), [development workflow](DEVELOPMENT.md) and [current validation evidence](PHASE01_VALIDATION.md) for the executable subset and current status. Historical statements about the absence of code or CI describe Phase 00.

Status: proposed support contract, not tested compatibility. Research date: 2026-12-03. Product minimums intentionally differ from framework minimums.

| Platform      | Proposed minimum / architecture | Runtime and release qualification                                                                                                                                                                           |
| ------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| macOS         | macOS 14, arm64 and x86_64      | WKWebView supplied by OS; test minimum plus latest supported stable release, native architectures, signed/notarized app and helper entitlements. Raise minimum if it is not security-maintained at release. |
| Windows       | Windows 11 25H2, x86_64         | WebView2, supported patched OS; test minimum and current supported stable feature release, standard-user install and uninstall.                                                                             |
| Windows ARM64 | Future, not qualified           | Requires native dependencies/decoder/installer tests; x64 emulation is not a support commitment.                                                                                                            |
| Linux/mobile  | Out of scope                    | No accidental compatibility promise from using cross-platform libraries.                                                                                                                                    |

Windows version lifecycle must be checked at release against [Microsoft's supported-version table](https://learn.microsoft.com/en-us/windows/release-health/supported-versions-windows-client). Platform webviews differ; see [Tauri's webview reference](https://v2.tauri.app/reference/webview-versions/). A framework supporting an OS does not establish application compatibility. Pin the tested toolchain and publish exact OS/webview versions with each release.

## Filesystem and native behavior matrix

| Concern             | macOS adapter                                                    | Windows adapter                                                    | Required behavior                                                                                 |
| ------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| Local filesystems   | APFS case-sensitive and insensitive; HFS+ compatibility fixtures | NTFS baseline; ReFS capability tests before claiming support       | Per-volume capabilities, never assume host-wide case behavior                                     |
| Removable storage   | exFAT, FAT32 fixtures                                            | exFAT, FAT32 fixtures                                              | Size/metadata limits surfaced; unplug preserves operation journal                                 |
| Network             | OS-mounted SMB; NFS best-effort until qualified                  | UNC/OS-mounted SMB; provider-specific mappings                     | Browse and mutate only permitted files, bounded work, offline/partial state; no local latency SLA |
| Paths               | Native bytes, normalization-sensitive identity                   | UTF-16 code units, long paths, UNC, reserved names, reparse points | Lossless persistence, escaped display, reject destination-invalid names                           |
| Links               | Symlinks, mount points, inode/hard links                         | Symlinks, junctions, mount points, file IDs/hard links             | Do not follow recursively by default; track cycles and volume boundaries                          |
| Permissions         | POSIX/ACLs, privacy/TCC restrictions                             | ACLs, sharing violations, read-only attributes                     | No implicit elevation; explain denied items                                                       |
| Trash               | Native Trash adapter and receipts                                | Native Recycle Bin adapter and receipts                            | No silent permanent fallback, including unsupported network/removable cases                       |
| Metadata            | xattrs, timestamps, resource forks where relevant                | alternate streams, ACLs, timestamps                                | Copy preservation policy and explicit incompatibility handling                                    |
| Notifications       | Native filesystem notifications through adapter                  | Native directory change notifications through adapter              | Watch loss/overflow triggers reconciliation                                                       |
| Open/drag/clipboard | Native URLs/pasteboard and application launch                    | Shell item/clipboard formats and application launch                | Gesture-based integration, never shell command interpolation                                      |
| Disk usage          | Clones, snapshots, sparse allocation                             | Sparse/compressed data and hard links                              | Logical/allocated estimates labeled; do not promise exact freed space                             |
| Online-only files   | Provider placeholders may hydrate                                | Cloud placeholders may hydrate                                     | Do not hydrate during background indexing/thumbnailing by default; explicit user request          |

Disk accounting counts directory entries and unique physical identity separately. Hard-linked bytes count once for a physical usage estimate; shared extents/snapshots may be unknowable with the selected API and must be labeled approximate. “Reclaimable” space is not simply the sum of logical lengths.

## Distribution and runtime policy

Default direct distribution: signed/notarized macOS bundles and signed Windows installers; store distribution is deferred because entitlements and filesystem access differ. No startup login task, global shell replacement or background service by default. Standard-user operation is mandatory. Windows WebView2 provisioning/offline installer behavior must be tested; no download is assumed available at launch. macOS webview/security updates follow OS servicing.

Native previews have a capability matrix by OS, format, provider and version. A file that is unsupported on one OS gets a clear fallback, not a silent broken preview. Baseline common image/text support is cross-platform; PDF, RAW, HEIF/AVIF and AV codecs require sample-specific qualification. ICC orientation/render tests use reference images on both platforms.

## Qualification status

The matrix lists release targets. [Phase 22 evidence](PHASE22_VALIDATION.md) covers macOS ARM64 and separates Windows cross-compilation from outstanding client tests. [TESTING.md](TESTING.md) specifies the Windows CI workflow and macOS/native test gates. CI on a server OS does not qualify the Windows 11 desktop UI; native Windows 11 hardware/VM validation remains mandatory.

## Phase 07 UI review

System fonts, vector icons, native window decorations, platform shortcut labels and semantic CSS are shared. Chromium and WebKit tests on macOS approximate renderer differences, not Windows native qualification. Renderer CI now includes Windows 2025 with screenshot artifacts. Before release, review Windows WebView2 at 100/150/200% and macOS WKWebView on Retina; verify VoiceOver/NVDA, forced colors, focus and popup geometry. Those native checks remain unverified in this phase.

## Phase 09 — Tabs, windows and workspaces

Native multiwindow recovery passed on macOS arm64. Windows validation is configured in CI and remains unverified locally. See [validation and limits](PHASE09_VALIDATION.md).
