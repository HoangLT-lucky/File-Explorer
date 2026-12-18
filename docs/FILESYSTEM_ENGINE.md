# Filesystem engine

> [Phase 24](PHASE24_VALIDATION.md) · Desktop browsing uses start_snapshot with a shared cancellation signal. Only start emits provisional batches. Both modes publish after sorting and identity checks. The reservation counts two rows, both name buffers, key capacity and 128 extra bytes per entry under the existing global cap.

Phase 03 provides a non-recursive Rust directory engine, native adapters, deterministic mock providers, synthetic fixtures and a reproducible benchmark executable. See [ADR 0010](adr/0010-bounded-filesystem-snapshots.md) and [validation evidence](PHASE03_VALIDATION.md).

```mermaid
flowchart TD
  Consumer[Rust application consumer] --> Admission[Bounded admission]
  Admission --> Workers[Dedicated filesystem workers]
  Workers --> Port[FilesystemProvider]
  Port --> Mac[macOS stat / Foundation]
  Port --> Win[Windows stat / handle queries]
  Port -. tests .-> Mock[MockFilesystem]
  Workers --> Batches[Two queued provisional batches]
  Batches --> Consumer
  Workers --> Sort[Sort bounded observations]
  Sort --> Snapshot[Immutable snapshot with expiry]
  Consumer --> Pages[Cursor pages: at most 256 entries / 1 MiB]
  Pages --> Snapshot
```

## Native facts

`FilesystemProvider::inspect` returns no-follow file/directory metadata. `read_directory` lazily yields immediate children and their independently fallible metadata. Both are blocking interfaces and belong on dedicated workers. The engine calls them exclusively from its pool.

| Fact                         | macOS                                                        | Windows                                                                              |
| ---------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| Type                         | Regular file, directory, symbolic link, other                | Regular file, directory, symbolic link, junction, other/reparse                      |
| Logical size                 | File/link metadata length; None for directories              | Same; None for directory metadata                                                    |
| Allocated size               | `st_blocks × 512`, checked for overflow                      | `FileStandardInfo.AllocationSize` where the no-follow handle query succeeds          |
| Creation / modification      | Native birth time / modification time through Rust metadata  | Native creation / modification time through Rust metadata                            |
| Permissions                  | Read-only mode observation, POSIX mode; ACL presence unknown | Read-only attribute; effective rights/ACL presence unknown in this fast listing path |
| Hidden                       | Dot prefix or native `UF_HIDDEN` flag                        | Native hidden attribute, not a dot-prefix assumption                                 |
| Package / application bundle | Foundation resource keys for directories                     | No macOS package/bundle semantics; both No                                           |
| Native identity              | Device and inode                                             | Volume serial and 128-bit file ID where supported/readable                           |
| Filesystem boundary          | Child and root volume IDs compared                           | Same; Unknown when either identity is unavailable                                    |

Native allocation is not exclusive/reclaimable storage: sparse files, compression, clones, hard links and shared extents matter. Directory allocation describes the directory object, not descendants. Creation time can be absent; it is never replaced with Unix change time. Timestamps preserve signed seconds and nanoseconds, including dates before 1970.

Inaccessible roots fail with a typed error. A child whose metadata becomes inaccessible remains in the listing with its own error. The engine does not open every child directory to test effective access during ordinary navigation; access failure is detected when that directory is opened. Permission bits are not an authorization decision.

macOS package detection uses [Foundation package resource keys](https://developer.apple.com/documentation/foundation/urlresourcekey/ispackagekey?language=objc). Windows allocation and identity use [FILE_STANDARD_INFO](https://learn.microsoft.com/windows/win32/api/winbase/ns-winbase-file_standard_info) and [FILE_ID_INFO](https://learn.microsoft.com/windows/win32/api/winbase/ns-winbase-file_id_info). Unsupported optional facts remain None/Unknown rather than failing otherwise readable metadata.

## Scan lifecycle

1. Construct one application-owned `FilesystemEngine` with an `Arc<dyn FilesystemProvider>` and validated `EngineLimits`.
2. `start(root, options)` admits a scan or returns Busy. It does not run filesystem I/O on the caller.
3. Drain `ScanHandle::recv_timeout` from a consumer worker. Each batch is provisional discovery order, limited by entry count and an estimated byte ceiling. Do not append all batches to frontend state: replace a bounded provisional window or discard rows after updating progress.
4. After channel disconnection, `completion()` returns the terminal error or immutable `SnapshotSummary`. Completion is set before disconnection. A slow consumer intentionally blocks further enumeration after two queued batches.
5. `first_page(id, limit)` and `page(cursor, limit)` read only the frozen, sorted observations. The cursor binds the snapshot and offset; query options cannot be changed mid-pagination. Start a new snapshot to change sorting/filtering or refresh filesystem state.
6. Release the snapshot on navigation away. Expired or released cursors return NotFound. Dropping the scan handle cancels unfinished work; it does not release an already completed snapshot.

`recv_timeout` blocks and must not run on the UI or an asynchronous executor thread. No new frontend commands are registered in this phase. Direct Rust page consumers can retain copies; the future IPC/UI adapter must enforce the existing visible-window budget rather than accumulating pages.

## Sorting and filtering

Sort by name, logical size, creation time, modification time or kind; choose ascending/descending and directories-first independently. Missing scalar facts sort before known facts ascending and after them descending. Name ordering is Unicode display ordering with optional simple lowercase comparison, then native bytes/UTF-16 units and discovery ordinal as deterministic tie-breakers. This is not locale-aware natural sorting or an identity/collision comparison.

Filter by hidden state, file kind and bounded name substring. Inaccessible metadata remains visible even with type/hidden filters, because its attributes are unknown. Name filtering can still exclude a known name. Names remain native and lossless; display replacement characters never alter the path used for native operations.

## Limits, errors and snapshots

| Resource                   | Default / hard per-response bound                                   |
| -------------------------- | ------------------------------------------------------------------- |
| Blocking workers           | 4, configurable 1–16                                                |
| Pending queue              | 16; admission is also constrained by snapshot slots                 |
| Snapshot slots             | 8, including admitted scans and completed snapshots                 |
| Global snapshot accounting | 128 MiB; shared across workers and retained snapshots               |
| Entries in one snapshot    | 200,000; memory budget may truncate earlier                         |
| Snapshot TTL               | 300 seconds; lazily reclaimed on later admission/page/stats calls   |
| Batches / pages            | At most 256 entries and 1 MiB estimated entry payload               |
| Progress channel           | 2 batches per active scan, plus one producer batch                  |
| Entry                      | At most 128 KiB estimated payload; native name input at most 64 KiB |
| Error examples             | At most 64; total error count continues increasing                  |

Queue/root buffers, native framework allocations, allocator retention, sort temporary stack, caller-owned page copies and the webview are outside snapshot accounting. Row/vector slack is conservatively charged; this is not a claim that the entire process fits in 128 MiB. Memory pressure can be handled by cancelling scans and releasing snapshots; automatic OS pressure notifications are not implemented here.

A cap reached during enumeration publishes the retained prefix as `truncated=true` with a LimitExceeded issue. Sorting that prefix does not produce the global top results of a larger directory; consumers must label it incomplete. Iteration errors and metadata errors increment `error_count`, including errors on subsequently filtered observations. Cancellation discards the incomplete snapshot and releases its budget. Provisional IDs from a cancelled scan are no longer pageable.

`changed_during_scan=Yes` means root identity or modification changed. Unknown means no change was proven, not that the listing was atomic. Native object IDs can be unavailable or recycled; only snapshot entry IDs distinguish hard-linked directory entries. There is no watcher, persistence, recursive size scan, recursive link following, copy/move/delete engine or content-type decoder.

Native calls may block on an unresponsive volume. Cancellation stops admission/iteration between calls and breaks backpressure promptly; it cannot terminate an OS call already in progress. Sorting is bounded by the snapshot cap and checked before/after, not forcibly interrupted mid-comparison. Engine shutdown cancels and detaches workers so a blocked device cannot hang the UI; worker state is reclaimed when those calls return.

## Fixtures and reproducibility

`crates/platform/tests/support/mod.rs` exclusively creates and cleans its own temporary roots. The corpus includes nonempty directories with 100, 1,000, 10,000 and 100,000 files, 64 nested directory levels, Unicode and decomposed names, a 234-character filename, a path longer than 450 characters, broken/cyclic links, an application bundle, and a permission-restricted directory. Native tests additionally create a sparse file. Windows link creation requires the test runner to have Developer Mode or symlink privilege; fixture failures fail validation rather than silently skipping coverage. Windows restricted fixtures use `icacls` only on the exclusively created test directory and reset that ACL before cleanup.

- `pnpm rust:test`: engine policy and native fixture tests.
- `pnpm fs:bench`: all four sizes; 3 fresh-process samples, 5 warmups and 30 warm samples per size; validates complete counts, stable sorted paging, no scan errors and released budgets.
- `pnpm fs:bench -- --quick`: full corpus, 3 warm samples per size for native CI.
- `pnpm fs:bench -- --smoke`: only 100/1,000 files, 3 warm samples.
- `pnpm fs:bench -- --synthetic`: ten generated 100,000-entry scans to isolate allocation behavior from native I/O.

The benchmark writes JSONL on stdout and progress on stderr. Run the built `target/release/fs-bench` executable directly when saving pure JSONL, since package managers may also print script announcements. macOS records peak process RSS and rejects more than 32 MiB additional high-water growth after warmup; Windows currently records RSS as null and requires a native working-set profiler. Fresh-process runs are explicitly labeled `process_cold_os_cache_uncontrolled`: creating fixtures warms OS metadata, and no privileged cache flush or volume remount is performed. These are not cold-device measurements.
