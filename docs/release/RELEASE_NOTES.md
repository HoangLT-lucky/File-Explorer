# File Explorer 0.3.0 · Internal test candidate

19 December 2026 · Distribution on hold

This build retains the workspace's 0.3.0 version. It includes the current desktop design with grouped folder navigation, themed file artwork, local profiles and a choice of glass or solid panels. The release review separated development diagnostics from normal use, kept profile and settings controls visible when navigation scrolls, and corrected singular item and file counts.

**Follow-up fixes** include pointer-based favorite reordering, Shift+Tab return from the profile, collapsed ancestors in narrow address bars, deferred loading of secondary workspaces, idle worker sleep and stronger identity checks at deletion. Mac Trash refuses ambiguous links. The signed-update code is opt-in and excluded from the local candidates.

**After upgrading**, refresh or rebuild existing folder indexes before using indexed queries. Direct search remains available. Preserve the old profile before changing builds. After an interrupted transfer, check File operations → View journal and compare the source, destination and recovery bin before retrying.

**Packaging changes** include separate Mac ARM64 and x86_64 test applications, ZIPs, disk images, bundled notices and [SHA-256 checksums](SHA256SUMS). Windows installation and signing settings are prepared for native qualification. Automatic updates remain off.

**Known limitations** include unsupported external file transfers by drag, OS-dependent previews and cloud access, scan budgets, partial transfers, current-folder photography collections and limited recovery history. Native Windows, physical Intel hardware, minimum macOS, assistive technologies, live cloud and network storage, physical drive failure, production signatures and update delivery still need validation. See the [release decision and severity list](../PHASE25_VALIDATION.md).
