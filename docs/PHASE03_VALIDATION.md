# Phase 03 validation and measurements

Validation date: 2026-12-05, Asia/Ho_Chi_Minh. This report covers the filesystem engine requested by the user, not the original roadmap's Phase 03 mutation engine. No later phase is started.

## Implementation acceptance

| Requirement                   | Implementation and evidence                                                                                                                                                                           |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Directory/file enumeration    | Lazy native immediate-child iterator on dedicated workers; 100, 1,000, 10,000 and 100,000 nonempty-file corpora enumerated with exact counts                                                          |
| File/directory metadata       | Native no-follow metadata, logical size, optional allocation, creation/modification timestamps, permission observations, type, hidden attributes, package/application flags and native IDs            |
| No recursive size calculation | Directory logical size is None; sparse-file tests distinguish allocation from logical length; deep descendants never appear in a parent scan                                                          |
| No recursive link following   | Broken links are reported as links; cyclic/root links are not traversed; Windows reparse points are classified or rejected as scan roots                                                              |
| Progressive bounded results   | At most 256 entries / 1 MiB per batch, channel capacity two; slow-consumer test proves enumeration stops at the bounded outstanding batches                                                           |
| Stable pagination             | Frozen observations sorted once; page traversal remains unchanged after adding a native file; cursors fail after release/expiry and across engine instances                                           |
| Sorting/filtering             | Name/size/created/modified/kind, direction, directories-first, case comparison, hidden/kind/substring filters; deterministic native-name tie breaks retain distinct invalid-byte names                |
| Cancellation/concurrency      | Fixed configurable pool, admission bounds, backpressure cancellation, cancellation on shutdown, one/two-worker tests and shared snapshot accounting                                                   |
| Partial access                | Failed root opening is typed PermissionDenied; per-entry and iterator failures preserve partial coverage and bounded examples; no silent success on truncation                                        |
| Native identifiers/boundaries | macOS device/inode identity survives a fixture rename; hard-link object identity is distinct from per-entry IDs; injected volume changes identify boundaries; Windows volume/file-ID adapter compiles |
| Snapshot management           | Shared conservative byte cap, per-snapshot entry cap, slot admission, lazy TTL expiry, explicit release and budget reclamation tests                                                                  |
| Frontend memory               | No full directory IPC or frontend array was added. Rust pages are bounded; future UI transport must retain only the visible window                                                                    |

The full synthetic corpus was created and cleaned within exclusively owned temporary roots. Special fixtures cover 64 nested directory levels, Unicode/decomposed names, a 234-character component, paths longer than 450 characters, broken/cyclic links, a package/application bundle and permission-restricted directories. Native tests also validate sparse allocation and hidden attributes. Windows runtime fixture qualification remains pending native CI.

## Benchmark protocol

Hardware: Apple M1 Pro, 10 physical cores, 32 GiB RAM, MacBookPro18,1. OS: macOS 26.7.3 (25G342), ARM64, local APFS temporary volume. Optimized Rust build, four engine workers, one active directory scan per measured sample, batch/page cap 256. Each directory is enumerated serially within its worker; these are not four-way parallel metadata scans.

For each size: three fresh-process samples; five unreported warmups followed by thirty warm samples in the first process. Measurements include native metadata retrieval, progressive delivery, global final sorting and snapshot publication. Complete latency ends when the batch stream closes and completion is available. First-batch timing includes admission and first-use native work, but not executable startup or engine construction. Paging is measured separately while verifying the full sorted result in bounded pages. Every measured sample had the expected entry count, zero errors, no truncation and released snapshot accounting at completion.

**Cold means process-cold with OS cache uncontrolled.** Fixture creation itself warms OS metadata. No privileged cache purge, reboot or volume remount was performed. These results do not measure cold physical storage. Three process-cold samples are descriptive, not a reliable tail-latency distribution. Warm p95 uses nearest rank over thirty samples.

Source data: [all measured samples and hardware metadata](benchmarks/phase03-enumeration.json). Reproduce with `pnpm fs:bench`; save pure JSONL from `target/release/fs-bench`. CI uses `--quick` with all four directory sizes and fewer warm samples, not the thirty-sample local qualification protocol.

## Actual latency results

All timings below are milliseconds.

|   Files | Process-cold complete median (3 samples; OS cache uncontrolled) | Warm first batch median | Warm first batch p95 | Warm complete median | Warm complete p95 | Warm complete maximum |
| ------: | --------------------------------------------------------------: | ----------------------: | -------------------: | -------------------: | ----------------: | --------------------: |
|     100 |                                                         113.524 |                   0.792 |                0.977 |                0.972 |             1.205 |                 1.266 |
|   1,000 |                                                         117.342 |                   1.862 |                2.089 |                5.797 |             6.755 |                 6.766 |
|  10,000 |                                                         145.669 |                   1.953 |                2.295 |               52.093 |            55.389 |                62.834 |
| 100,000 |                                                         649.571 |                   2.327 |                2.534 |              538.752 |           559.679 |               564.683 |

|   Files | Median time to read all frozen pages | Maximum backend peak RSS across warm samples | Conservative snapshot accounting |
| ------: | -----------------------------------: | -------------------------------------------: | -------------------------------: |
|     100 |                             0.010 ms |                                    18.47 MiB |                         0.10 MiB |
|   1,000 |                             0.088 ms |                                    18.48 MiB |                         0.95 MiB |
|  10,000 |                             0.859 ms |                                    21.06 MiB |                         9.46 MiB |
| 100,000 |                             9.849 ms |                                    47.20 MiB |                        94.61 MiB |

RSS is the benchmark process's high-water resident size, including runtime/native-framework allocations and allocator caching. It excludes a Tauri webview and is not a whole-application memory result. Snapshot accounting deliberately overestimates owned row allocations and excludes bounded channel buffers and caller-owned page copies. Neither figure is a disk-cache footprint estimate. Network/external media, cold-device I/O, concurrent tabs and Windows throughput are unmeasured.

## Memory regression found and corrected

The initial implementation used a contiguous metadata-row vector. At 100,000 files, repeated warm scans reached approximately 887.67 MiB peak RSS even though snapshot accounting returned to zero. A generated provider reproduced the growth without filesystem I/O. `vmmap` showed freed large allocations retained as dirty `MALLOC_LARGE (empty)` regions; the allocation tool reported no live leaks, with a restricted-process inspection caveat.

The engine now stores small boxed rows and sorts pointers. Ten synthetic 100,000-entry scans stabilized around 47 MiB, and the complete native rerun peaked at 47.20 MiB across thirty warm samples after five warmups. The benchmark now rejects more than 32 MiB additional RSS high-water growth after warmup on macOS. This evidence motivated the allocation change; it is not an unmeasured optimization. It is also not an eight-hour leak qualification. Windows RSS is explicitly null until a native profiler is integrated.

## Verification and remaining qualification

Verified locally: **39 Rust tests** across the workspace suite and the added sorting regression (11 filesystem-engine policy tests, 4 native filesystem integration tests and the existing/native utility coverage); **4 frontend tests**; Rust formatting and workspace Clippy with warnings denied; TypeScript strict checking, ESLint, Prettier, contract drift and Cargo dependency boundaries. The new native engine end-to-end path is exercised by the fixture suite and all 132 recorded benchmark samples. The unchanged renderer/browser E2E and production launch tests were not rerun for this backend-only phase.

Windows x64 and ARM64 platform libraries and both probe binaries pass cross-target compilation/Clippy with warnings denied. Windows test execution and full benchmark linking require a native Windows runner and SDK; these results are not a runtime pass. The native Windows adapters must still run on Windows; cross-compilation is not a runtime pass. Native CI runs the fixture tests and a reduced-sample full-corpus benchmark on configured macOS/Windows runners, including opt-in Windows ARM64. Windows symlink fixtures require Developer Mode or symlink privilege; failures are explicit.

Security review: no filesystem mutation UI, unrestricted IPC, content decoding, script execution or recursive scanning was added. Native metadata remains subject to races and native permissions. Scan roots are trusted Rust inputs today, not handle-anchored authorization scopes. Any future IPC must bind snapshot access to a window and authorized root. Error examples redact native paths/messages; per-entry names are intentional result data. The fixture generator changes permissions only under its exclusively created root and restores them for cleanup.

Known limits: default 200,000-entry / shared 128 MiB cap, partial results beyond budget, no disk-backed external sort, no atomic filesystem snapshot, no watcher refresh, no hard interruption of an in-flight OS call, lazy expiry rather than a background eviction timer, and no native Windows performance evidence. There are no new third-party dependencies. See [the engine guide](FILESYSTEM_ENGINE.md) for precise contracts and [ADR 0010](adr/0010-bounded-filesystem-snapshots.md) for architectural tradeoffs. Do not proceed to Phase 04 automatically.
