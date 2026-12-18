# Platform abstraction layer

> [Phase 22](PHASE22_VALIDATION.md) connects these ports to the desktop. Optional OS integrations and the drag-and-drop evaluation are recorded in [ADR 0024](adr/0024-native-desktop.md).

Phase 02 implements native adapters and mockable ports, with no new frontend filesystem commands. See [ADR 0009](adr/0009-native-platform-boundary.md) and [validation evidence](PHASE02_VALIDATION.md).

## Dependency boundaries

```mermaid
flowchart TD
  Shell[Tauri composition root] --> Native[explorer-platform]
  Shell --> App[explorer-application ports]
  Native --> App
  App --> Domain[explorer-domain native values]
  Native --> Mac[macOS Foundation / AppKit]
  Native --> Win[Windows Win32 / COM]
  Tests[Integration tests] --> Mock[In-memory MockPlatform]
  Mock --> App
```

`NativePlatform` selects the target implementation at compile time. Application code depends on `DirectoryProvider`, `VolumeProvider`, `MetadataProvider`, `ShellProvider`, `ClipboardProvider`, or `DesktopProvider`; `PlatformProvider` combines them. Inject the narrowest port needed. No OS object is returned to the caller. `pnpm boundaries` enforces the Cargo dependency allowlist.

The Windows adapter uses the existing windows-rs version of `windows-core` directly to implement the per-item Recycle Bin progress sink. COM objects stay inside the platform crate.

## Capability implementation

| Capability                                                   | macOS                                                        | Windows                                                                                   |
| ------------------------------------------------------------ | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Home, Desktop, Documents, Downloads, Pictures, Music, Videos | Foundation user-domain search paths                          | Known Folder API, honoring redirected locations                                           |
| Application data, local data, cache                          | Application Support / Caches with application namespace      | Roaming / Local AppData with application namespace                                        |
| Temporary directory                                          | Foundation temporary directory                               | Rust native temporary directory lookup                                                    |
| Mounted volumes and external devices                         | Mounted NSURLs; local/internal/removable resource properties | Volume GUID enumeration and mount paths, logical drives, storage bus/removable descriptor |
| Filesystem capabilities                                      | NSURL volume properties and `pathconf`                       | Volume flags and per-directory case-sensitive information                                 |
| Permissions and ownership                                    | POSIX mode, numeric UID/GID; ACL presence unknown            | Read-only attribute, DACL presence, owner/group SIDs                                      |
| Links                                                        | `symlink_metadata`, explicit follow policy, raw link target  | Reparse tags distinguish symbolic link/junction/other; explicit follow policy             |
| Icons                                                        | Native icon to bounded PNG; main thread                      | Shell icon to 32×32 RGBA with RAII GDI resources                                          |
| Associations                                                 | Default application URL                                      | Extension executable association; absent handlers are valid                               |
| Open / reveal                                                | NSWorkspace dispatch                                         | ShellExecuteEx / PIDL selection, no interpolated command lines                            |
| Trash / Recycle Bin                                          | NSFileManager Trash with resulting URL                       | IFileOperation recycle-only flags on eligible fixed volumes; no permanent-delete fallback |
| Clipboard                                                    | Text/file URLs; Copy; private test pasteboard                | Unicode text / CF_HDROP / Preferred DropEffect Copy and Cut                               |
| Appearance                                                   | Light/dark preference and increased contrast                 | App theme registry and high-contrast system setting                                       |
| Keyboard conventions                                         | Command, Return rename, Command+Backspace                    | Control, F2 rename, Delete                                                                |

Directory resolution does not create directories or imply they exist. Volume snapshots carry `complete` and `unavailable_count`; inaccessible/disconnected volumes may be omitted and explicitly counted. Storage classification can be unknown, including Windows fixed devices whose bus query cannot establish external status. The volume monitor refreshes snapshots on mount notifications and on its fallback timer.

`read_only` is an attribute/mode observation, not an effective access check. ACL inheritance, privileges, sharing locks and parent rights can change actual access. `persistent_permissions` currently describes extended-security/ACL support, not whether a particular operation is authorized. Capabilities can be unknown and are not security guarantees. Mount-point detection uses device/root information, not a persistent identity; same-device mounts, alias casing and unusual namespace paths require further native qualification.

## Paths and identity

- `NativePath::Unix(Vec<u8>)` and `Windows(Vec<u16>)` preserve native encoding, including non-UTF-8 bytes and unpaired UTF-16 units. Cross-OS representations are rejected by native adapters, not converted lossily.
- Native calls reject empty, NUL-bearing and relative paths. Windows device namespaces are rejected; drive-relative paths are distinct from absolute paths. Lexical helpers recognize drive, UNC, extended drive/UNC and device forms. Existing extended paths are retained without stripping prefixes.
- Filename creation policy rejects Windows reserved names, control characters, forbidden punctuation and trailing spaces/dots. Unix rejects NUL, slash, dot components and oversized names. This policy is separate from reading existing native names. Caller supplies the filesystem's component limit.
- NFC/lowercase search keys are presentation/search projections only. Lowercase is not full locale-aware case folding; neither it nor normalization may decide identity, collision or overwrite. APFS may reject invalid byte names even though transport preserves them.
- Link targets may be relative. `FollowLinks::No` inspects the link, including dangling links. `Yes` queries target metadata while retaining the original link classification. No traversal engine exists here; future traversal must detect object-ID cycles, honor mount boundaries and handle races.
- Windows reparse points other than symlinks/junctions remain explicitly classified and are not silently treated as plain files.

## Error, resource and mutation contracts

`PlatformError` contains a stable kind, operation and optional numeric native code, never the original path or localized OS message. Unsupported encoding, wrong-thread calls, cancellation, unavailable resources and unknown capability values are explicit. Native calls can fail after a successful lookup; callers must not infer authorization from prior metadata.

Clipboard writes validate before clearing. Bounds: 1 MiB UTF-8 text, 256 files, 32,768 units per path, aggregate path payload below 4 MiB. Windows native reads are capped at 4 MiB. Native frameworks may allocate data before the adapter can inspect its size. macOS Cut is rejected before mutation. Clipboard writes across multiple native formats are not transactional: a later native failure may leave partial formats. Callers must report failure and avoid deleting source files based on clipboard intent alone.

macOS selects one Core Graphics icon representation, caps bitmap dimensions at 1024×1024 and encoded PNG at 4 MiB. The selected-item IPC returns binary PNG bytes. Windows icons have fixed resolution; legacy icons without alpha use an opaque fallback. macOS's NSString icon API rejects non-UTF-8 names rather than substituting a different filename.

Open/reveal success means native dispatch was accepted, not that the destination app finished rendering or selected the item. Trash is an explicit native action, not a reversible application transaction. Windows does not yet provide a restore token. No frontend caller is authorized by the mere presence of the Rust port; application services must enforce user intent and scope before exposing it.

## Tests and operation

- `pnpm rust:test`: path policy, mock faults and isolated native filesystem fixtures.
- `pnpm platform:probe`: native directory/volume/icon/association/appearance probes; on macOS, private clipboard round-trips on the process main thread.
- `pnpm platform:probe -- --trash-fixture`: moves its own temporary file to native Trash or Recycle Bin. macOS restores through a no-overwrite hard link and verifies the contents. Windows checks the Shell receipt and leaves the fixture in the Recycle Bin.
- `pnpm platform:probe -- --shell-fixture`: opens/reveals only its temporary text fixture; can open native application windows. Do not combine this with Windows disposable recycling.
- `pnpm platform:probe -- --disposable-session`: Windows clipboard/recycling tests, restricted to GitHub Actions runners; never run on a user's interactive clipboard. Recycled test data is retained in the disposable runner's Recycle Bin.
- `pnpm platform:bench`: native local metadata and search normalization benchmarks.

`MockPlatform` has per-operation faults, configured directories/metadata/capabilities, a clipboard and call history. It never touches the real filesystem or clipboard. Its one-hop link lookup is deliberately deterministic; native tests cover OS behavior. UI-affine functionality is probed in a main-thread executable because Rust test functions run on harness threads.
