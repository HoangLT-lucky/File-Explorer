# Platform compatibility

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
