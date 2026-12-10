# Phase 02 validation evidence

Local validation date: 2026-12-04, Asia/Ho_Chi_Minh. The requested platform interfaces, native adapters, mocks and desktop composition are implemented. Native Windows and Intel macOS runtime qualification remains pending; this is not a cross-platform production release certification. No Phase 03 work was started.

## Scope and acceptance

The user's Phase 02 scope supersedes the browsing milestone in the Phase 00 roadmap. A new, non-placeholder platform crate implements six application ports. Domain values have no OS/framework dependency. Native handles are confined to adapters; the dependency allowlist now includes the platform boundary and its active native dependencies. The existing frontend commands and UI are unchanged.

| Requested capability              | Independent evidence                                                                                                                                                    | Remaining qualification                                                                           |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Home                              | macOS native probe; configured mock lookup                                                                                                                              | Windows native runner                                                                             |
| Desktop                           | macOS native probe; configured mock lookup                                                                                                                              | Redirected Windows folders                                                                        |
| Documents                         | macOS native probe; configured mock lookup                                                                                                                              | Redirected Windows folders                                                                        |
| Downloads                         | macOS native probe; configured mock lookup                                                                                                                              | Windows native runner                                                                             |
| Pictures                          | macOS native probe; configured mock lookup                                                                                                                              | Windows native runner                                                                             |
| Music                             | macOS native probe; configured mock lookup                                                                                                                              | Windows native runner                                                                             |
| Videos                            | macOS native probe; configured mock lookup                                                                                                                              | Windows native runner                                                                             |
| App data / local app data / cache | Separate macOS native probe outcomes; namespaced paths                                                                                                                  | Windows native runner                                                                             |
| Temporary directory               | Native probe and all isolated fixtures                                                                                                                                  | Windows native runner                                                                             |
| Mounted volumes                   | macOS native snapshot passed with complete=true, unavailable=0; mock failures                                                                                           | Windows mount enumeration, disconnected volumes                                                   |
| External storage                  | Native device-classification code and configurable mock snapshots                                                                                                       | Physical removable/USB/Thunderbolt/network fixtures not qualified                                 |
| Filesystem capabilities           | macOS native probe; mock success/failure                                                                                                                                | Per-directory Windows case flags; alternate filesystems                                           |
| Permissions                       | Native read-only fixture assertion and no-follow metadata                                                                                                               | Native Windows DACL/attribute test; macOS ACL presence remains unknown                            |
| Ownership                         | Native UID/GID variant assertions and metadata probe                                                                                                                    | Windows SID extraction runtime                                                                    |
| Icons                             | macOS main-thread PNG probe, nonempty bytes; wrong-thread rejection                                                                                                     | Windows native GDI raster output and legacy transparency                                          |
| Associations                      | macOS native lookup (None is valid); mock success/failure                                                                                                               | Windows executable association, packaged-app handlers                                             |
| Open                              | Successful macOS native dispatch of a newly created text fixture; missing-path rejection; mock failures                                                                 | Actual UI rendering is not asserted; Windows dispatch                                             |
| Reveal                            | Successful macOS native dispatch of that fixture; missing-path rejection; mock failures                                                                                 | Actual selection is not asserted; Windows PIDL dispatch                                           |
| Trash / Recycle Bin               | macOS exclusively created fixture moved to Trash, absence verified, restored without overwrite, contents verified and fixture cleaned; mock failure leaves state intact | Windows recycle test on disposable CI; no Windows restore token                                   |
| Clipboard                         | macOS private-pasteboard text/Unicode/file-list/empty round-trips and Cut rejection; mock retention on failed write; bounds tests                                       | Windows native formats/Copy/Cut/Busy on disposable CI; general macOS board deliberately untouched |
| Appearance                        | macOS native query and mock failure; light/dark/high-contrast paths implemented                                                                                         | Interactive theme transitions and accessibility contrast verification                             |
| Keyboard                          | Native convention query; mock Control assertion; fixed target mappings                                                                                                  | Native keyboard UX in future browsing UI                                                          |

## Path and fault coverage

Tests distinguish drive absolute/relative, rooted, UNC, extended drive/UNC and device namespaces; reject reserved Windows names, illegal characters and trailing dots/spaces; preserve unpaired UTF-16 and raw Unix path representations; separate normalization/search keys from native identity; reject relative/foreign encodings and oversized clipboard requests. Windows-native tests additionally exercise canonical extended paths and UTF-16 round-trips in CI.

macOS filesystem tests cover normal metadata, read-only mode, symbolic-link targets, dangling links, self-cycles and explicit follow behavior. No recursive traversal exists. The local temporary filesystem/sandbox rejected creation of an invalid UTF-8 filename with PermissionDenied; the test verifies byte-preserving path conversion and a typed native failure in that case. Successful I/O on a non-UTF-8 filename has **not** been demonstrated here. Junctions, UNC connectivity, unusual mount aliases, live disconnects and permission-revocation races still require native fixtures.

Every mock file operation is tested for independently injected failure and success. Separate directory, volume, clipboard and appearance tests cover their configured behavior. Tests never scan or mutate user trees. Native Open/Reveal dispatch tests may leave native application windows showing the temporary fixture; they do not validate visual selection.

## Repository validation

- Rust workspace tests: **23 passed** (7 existing, 4 platform unit tests, 12 platform integration tests on macOS).
- Native macOS probe: all 11 directories, volume snapshot, capabilities, metadata, icon, association, appearance and keyboard queries passed.
- Private clipboard, isolated Trash/restore and isolated Open/Reveal dispatch probes passed outside the development sandbox, which restricts native services.
- Windows x64 and ARM64 adapter library/probe: cross-target compilation and Clippy with warnings denied passed. Full cross-target tests/benchmarks were blocked by Criterion's C dependency requiring Microsoft `malloc.h`/SDK; this Mac has no Microsoft SDK. Native CI is the validation path, not a fabricated pass.
- Workspace rustfmt and Clippy with warnings denied: passed.
- TypeScript, ESLint, Prettier, Rust-to-TypeScript contract drift and Cargo boundaries: passed.
- Frontend Vitest: **4 passed**. Production Vite and optimized Tauri builds passed on ARM64 macOS.
- Renderer E2E: **2 passed** (Chromium and WebKit). Rebuilt native startup handshake: exit 0, structured startup and real renderer-ready IPC events; final-build single sample 1,262 ms. Sandbox port restrictions required the browser test to run outside the sandbox.

CI now runs the native capability probe on macOS ARM64, macOS Intel and Windows x64, plus opt-in Windows ARM64. Windows probes use an explicitly disposable GitHub Actions session for clipboard/recycling. macOS uses a private pasteboard. Platform benchmark smoke is added to the principal native matrix. No remote workflow execution is claimed.

## Performance and security review

Criterion's local metadata baseline is 5.6671–5.7723 µs; short-string normalization is 447.38–453.56 ns. See [performance interpretation](PERFORMANCE.md). No network latency, memory-soak or whole-app responsiveness claim follows from these small warm benchmarks.

The refreshed RustSec lockfile audit found **zero vulnerabilities**, with the existing informational unmaintained `chrono 0.4.45` notice (RUSTSEC-2026-0543). Evidence: `artifacts/phase02-rust-audit.json`. No advisory suppression was added.

Reviewed FFI resource ownership, buffer limits, no-shell-string dispatch, private clipboard testing, no-overwrite restoration, error redaction, target-specific dependencies and unchanged Tauri ACL. Native metadata is not an access decision; paths are not scoped capabilities. Mutation authorization and race-safe application services must precede frontend exposure. COM/native extensions and blocking OS calls require runtime qualification; FFI compilation does not prove memory safety. Windows clipboard writes can partially succeed across formats, and native icon rendering is not a preview sandbox.

## Remaining gates

Run the configured native Windows/Intel jobs, qualify physical external/network media and junctions, inspect Windows recycle behavior and clipboard formats, and add scheduler/main-thread coordination before browsing UI consumes these ports. Recheck platform release baselines and dependency notices before distribution. Detailed API limits are in [PLATFORM_LAYER.md](PLATFORM_LAYER.md). Do not advance automatically to another phase.

## Icon regression found during validation

A temporary cap on AppKit's multi-size TIFF exposed that ordinary native Retina icons can produce oversized intermediate buffers. The final adapter requests a single Core Graphics representation for a 64-point destination, checks bitmap dimensions (maximum 1024×1024), and emits bounded PNG directly. It no longer serializes every representation to TIFF. The final native icon and private clipboard probe passed after this correction.
