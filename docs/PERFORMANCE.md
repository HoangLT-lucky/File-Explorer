# Performance requirements and measurement plan

> [Phase 28.22](PHASE28_VALIDATION.md) On macOS ARM64, the release analyzer processed 10 million generated metadata records in 2.054 seconds. A separate native scan of 1.25 million temporary files took 13.116 seconds.

> [Phase 25 benchmark report](release/PERFORMANCE.md) · Packaged ARM64 launch, navigation, memory and decoded media measurements, plus filesystem, storage, search and browser stress results.

> [Phase 24](PHASE24_VALIDATION.md) · The report separates app launch, native folder navigation, cached pages, browser scripting, disk workloads and indexed queries. Its reference machine and raw samples apply only to this run.

> [Phase 23](PHASE23_VALIDATION.md) · Release samples measured 155 ms to extract a 32 MiB ZIP with 512 files and 344 ms to reconcile a 100,000-entry search catalog with one change. Full checksums run during refresh. Measure shutdown backup latency on large profiles before release.

> [Phase 22](PHASE22_VALIDATION.md) limits shell requests to three active workers. System icons load on demand. Windows index pages contain up to 64 items, deep breadcrumb lists show at most 32 entries and volume callbacks wake a single monitor.

> [Phase 21](PHASE21_VALIDATION.md) bounds drive discovery, browsing and download wait times. The local 100,000-entry benchmark completed in 555–571 ms warm with peak RSS below 60 MB.

> [Phase 20](PHASE20_VALIDATION.md) streams and hashes payloads on a single blocking worker, pages by 64 and throttles byte updates. Run `pnpm archive:bench` for a 32 MiB ZIP round trip with 512 files.

> [Phase 19](PHASE19_VALIDATION.md) returns 32 cleanup items per page. Run `pnpm cleanup:bench` for a release scan and preview benchmark on 1,024 disposable files.

> [Phase 18](PHASE18_VALIDATION.md) samples file ends before full hashing. Run `pnpm duplicates:bench` for the 128 MiB disposable corpus. One comparison pair crosses IPC at a time.

> Run `pnpm search:bench` for independently timed 100k, 1M and 10M projections and catalog-backed refreshes. [Phase 17 results and methodology](PHASE17_VALIDATION.md).

> [Phase 16](PHASE16_VALIDATION.md) · The release scanner processed 1.25 million real files in 8.91 seconds on a newly created local APFS tree. See the [raw results](benchmarks/phase16-usage.jsonl) for dataset sizes and process peak RSS.

> [Phase 15](PHASE15_VALIDATION.md) bounds the contact sheet at 4,096 entries per group and prioritizes visible photos. Explicit sensor work requires exclusive scheduler admission and a separate 640 MiB ceiling. See the RAW memory measurements and limits.

> [Phase 14 measurements](PHASE14_VALIDATION.md) cover cached switching, zoom, overview and tile decode, peak worker footprint and mapped memory. Run `pnpm viewer:bench` on macOS.

> [Phase 13 measurements](PHASE13_VALIDATION.md) include provider latency and process high-water marks for bounded text, tables and PDF pages. Media delivery uses single ranges capped at 2 MiB.

> [Phase 12](PHASE12_VALIDATION.md) measured native thumbnail processing on 2,048 JPEG/RAW entries and browser fixture scrolling separately. The macOS native benchmark is available as `pnpm thumbnail:bench`.

> [Phase 11](PHASE11_VALIDATION.md) · Six shared roots, constant-space native hint counters and a 4,096-entry detail limit bound watch state. Large roots still require enumeration.

> [Phase 10](PHASE10_VALIDATION.md) · The transfer loop uses 256 KiB buffers and a bounded selection. Optimized fixture measurements and their scope are in the validation report.

> Phase 08: native 100k-file enumeration/sort measured 533.99–641.81 ms; peak process RSS 51.36 MiB, accounted reservation 106.82 MiB. The renderer caches at most 3,072 entries per viewport and virtualizes all six views. Native and injected-renderer measurements are separate. [Protocol/results](PHASE08_VALIDATION.md).

> Phase 07.3 native smoke observed 120 frames, max 20 ms, 8 interactions, one job and 2,676 ms process duration. A single smoke sample is not a statistically valid improvement claim. Native browsing uses 256-entry pages; storage has explicit partial-result bounds. See [measurement scope](PHASE073_VALIDATION.md).

Phase 06 adds native renderer responsiveness measurement during a CPU-bound Rust simulation. The shell uses debounced serialized saves and sequential 500 ms task polling. See [Phase 06 evidence](PHASE06_VALIDATION.md).

> Phase 05 adds `pnpm storage:bench`: batched writes, point/keyset reads, warm/churning memory workloads and persistent thumbnail reads. [Measured JSON](benchmarks/phase05-storage.json) and [methodology](PHASE05_VALIDATION.md). Quotas bound resident/accounted data, not consumer-held Arc buffers or all SQLite page overhead.

> Phase 04: [central background jobs and task manager contract](BACKGROUND_JOBS.md) are implemented. See [validation and limits](PHASE04_VALIDATION.md). Jobs are in-memory; no durable job schema or mutation authorization is added.

> Phase 01 update: the following is the Phase 00 design baseline. See [implemented foundation](FOUNDATION.md), [development workflow](DEVELOPMENT.md) and [current validation evidence](PHASE01_VALIDATION.md) for the executable subset and current status. Historical statements about the absence of code or CI describe Phase 00.

All figures are proposed targets, not benchmark results. Phase 01 calibrates instrumentation; Phase 05 qualifies MVP and Phase 08 qualifies production. Any revision records evidence and an ADR; silently relaxing a failed gate is prohibited.

## Workloads and reference environment

R1 minimum: 4 logical cores, 8 GiB RAM, local SSD; R2 recommended: 8 logical cores, 16 GiB RAM, local SSD. Use native macOS and Windows hardware with recorded CPU, RAM, filesystem, OS/webview/build versions, encryption, power state and storage throughput. Compare each OS against its own native file-copy baseline. Tests run on disposable fixtures, never a user's files.

D1: 10k mixed entries in one directory. D2: 1M entries distributed across 10k directories, including a 100k-entry directory. D3: 10M metadata entries on R2 and a separate 1M-entry directory stress fixture. M1: 1k JPEG/PNG/WebP up to 24 MP plus 100 qualified RAW samples for production. F1: deep trees, links, permission failures and sparse/hard-linked files. N1: mounted SMB fixture with latency/disconnect injection; report actual network configuration separately from local targets.

Distinguish generated metadata benchmarks from real on-disk traversal. Include name lengths, Unicode distribution, file sizes and bytes scanned. A metadata-only fixture cannot establish content indexing speed.

## Acceptance budgets

| ID      | Measurement                                               | MVP target                                                                        | Production target / conditions                                                                               |
| ------- | --------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| PERF-01 | Launch to keyboard-responsive window, no index rebuild    | p95 ≤ 2.5 s warm / 5 s cold, R1                                                   | Same; OS startup overhead recorded separately                                                                |
| PERF-02 | Navigate D1 to first 256 usable rows                      | p95 ≤ 250 ms warm / 1 s cold local                                                | Same; complete sorting has separate progress                                                                 |
| PERF-03 | Input-to-next-paint while indexing/copying                | p95 ≤ 50 ms; no main-thread task > 100 ms attributable to app                     | Same under D3 on R2                                                                                          |
| PERF-04 | Scroll frame duration on 60 Hz display                    | p95 ≤ 20 ms; fewer than 1% frames > 50 ms                                         | Same with visible thumbnails                                                                                 |
| PERF-05 | Search first page, metadata query                         | p95 ≤ 150 ms warm / 750 ms cold, D2                                               | p95 ≤ 300 ms warm / 1.5 s cold, D3/R2                                                                        |
| PERF-06 | Preview first visible image                               | cached p95 ≤ 100 ms; uncached 24 MP p95 ≤ 1 s                                     | RAW embedded p95 ≤ 2 s; full decode ≤ 5 s on qualified corpus                                                |
| PERF-07 | Cancel acknowledgement                                    | UI ≤ 100 ms; scheduler acknowledges ≤ 250 ms; local chunk worker quiesces ≤ 1 s   | Blocked OS calls excluded from quiescence bound but remain visible as pending; test disconnection separately |
| PERF-08 | Total process-tree resident memory, two windows/four tabs | idle ≤ 350 MiB; D2 active ≤ 750 MiB                                               | D3 active ≤ 1.25 GiB on R2; no monotonic leak in 8-hour soak                                                 |
| PERF-09 | Idle CPU over 60 s after settling                         | < 1% of one logical core on average, no scheduled scan                            | Same; disclose periodic maintenance separately                                                               |
| PERF-10 | Local transfer throughput                                 | ≥ 80% native baseline, same source/destination and verification/durability policy | Same, report small-file and large-file cases separately                                                      |
| PERF-11 | Watcher-to-query visible update                           | p95 ≤ 2 s local after isolated write                                              | Same; overflow starts reconciliation ≤ 5 s, completion proportional to scope                                 |
| PERF-12 | Frontend data and mounted entries                         | ≤ 2k records/pane, ≤ 200 mounted file rows/tiles                                  | Same regardless of catalog size; global memory budget overrides per-pane maxima                              |

Initial traversal/index target: metadata-only D2 completion ≤ 5 minutes on R2 local SSD; D3 ≤ 60 minutes, with first searchable batches ≤ 5 seconds. This is a hypothesis requiring real filesystem validation. Native accelerated indexers are not the baseline. Network scan duration has no fixed local-disk SLA; the interface must remain responsive and show observed progress and partial coverage.

## Admission and limits

Start with 4 blocking I/O workers, 1–4 CPU workers (`max(1, min(4, logical_cores-2))`), 2 decoder processes maximum and 1 DB writer. A global CPU admission policy accounts for decoder jobs and Rayon together. Queue cap 1,024 tasks or 16 MiB of task metadata, whichever first; large trees persist a bounded frontier to disk instead of expanding the queue. Excess user requests return Busy/retry-after; background producers wait. Use per-volume quotas and reserve foreground capacity.

One raster decode defaults to 100 MP input dimensions maximum, 256 MiB estimated live decoded allocation and 10-second hard helper deadline; downsample where supported and reject if predicted allocations exceed admission. This cap intentionally excludes some professional images until a qualified high-resolution mode exists. Text preview reads at most 1 MiB initially, with bounded paging. Content extraction defaults to 16 MiB input/1 MiB extracted text per file and 10 s per task. Archive extraction defaults to depth 8, 100k entries, 10 GiB total output and 100:1 expansion limit, with stricter available-space checks; increasing limits is explicit and never bypasses path safety. Limits are product policy, not guarantees that all hostile parsers honor them without process confinement.

Caches: media RAM 128 MiB; metadata/snapshot RAM 64 MiB; preview/thumbnail disk 2 GiB; catalog/index initial quota 4 GiB. In-flight buffers, queues and webviews count toward process targets. Large catalogs require a displayed space estimate and quota increase. Rebuild requires space for old + new generations; otherwise defer. Memory pressure and low battery pause maintenance, reduce decode concurrency and trim caches. Foreground browsing remains available.

## Benchmark protocol

For each latency case: release build, 5 warmups then at least 30 samples; report p50/p95/max and failures. Cold means a documented restart/cache-reset method; if OS cache cannot be reliably cleared, label it “process cold, OS cache uncontrolled.” Run three repetitions of throughput/scan tests and report all runs. Capture process-tree RSS/working set, CPU, disk bytes, queue depth and event volume. Webview memory must not be excluded. Track backend and end-to-end time separately.

Criterion covers pure algorithms; application harnesses measure end-to-end browsing and query times; native tools validate UI stalls and process memory. Compare baseline commits on identical hardware. Investigate >10% regression in a stable metric; absolute budget failures block the milestone. Do not introduce optimizations without evidence, and never trade correctness for throughput.

## Phase 02 measured baseline

On the local ARM64 macOS development machine, Criterion (20 samples, 3-second warmup, 2-second measurement) measured `platform/native_metadata_nofollow` at 5.6671–5.7723 µs (estimate 5.7196 µs) and `platform/search_normalization` at 447.38–453.56 ns (estimate 450.33 ns). Run `pnpm platform:bench`. These warm local temporary-file and short-string measurements do not establish cold/network/external-disk latency, UI responsiveness, memory bounds under native providers, or Windows throughput. Output is under `target/criterion/`. No optimization or production SLA is claimed from this baseline.

## Phase 03 filesystem measurements

The [Phase 03 report](PHASE03_VALIDATION.md) and [raw sample data](benchmarks/phase03-enumeration.json) record all four requested corpus sizes. On the local M1 Pro, 100,000-file warm enumeration reached the first batch in 2.327 ms median and the frozen sorted snapshot in 538.752 ms median / 559.679 ms p95; backend peak RSS was 47.20 MiB. Process-cold completion was 649.571 ms median, with OS caches uncontrolled. No cold-device or whole-webview performance claim is made. A repeated-scan allocator retention regression was diagnosed and corrected before the final measurements. The engine uses conservative 128 MiB shared snapshot accounting, superseding the initial proposal's 64 MiB snapshot budget for this bounded implementation.

## Phase 09 — Tabs, windows and workspaces

With 256 tabs only the active directory mounts in single-pane mode. Automatic checkpoints coalesce pending changes while a save is in flight. See [validation and limits](PHASE09_VALIDATION.md).
