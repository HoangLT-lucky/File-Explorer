# Performance requirements and measurement plan

> [Phase 29 · SA-34](PHASE29_VALIDATION.md#sa-34--safety-testing) The additional activity read runs only during a separately confirmed force request. A dropped review continues to occupy its worker slot until the worker returns. Sampling and history limits are unchanged.

> [Phase 29 · SA-33](PHASE29_VALIDATION.md#sa-33--functional-testing) The timer in `artifacts/activity-smoke.json` includes launch, all seven views, live reads, diagnostic capture and shutdown. Compare it separately from idle CPU, frame timing and startup measurements.

> [Phase 29 · SA-32](PHASE29_VALIDATION.md#sa-32--performance-optimization) Use the [measurement guide](release/PERFORMANCE.md#system-activity-measurements) for synthetic ranking, incremental scroll and native CPU and memory runs. Record the machine, workload and helper stability with results.

> [Phase 29 · SA-31](PHASE29_VALIDATION.md#sa-31--empty-loading-and-error-states) The activity state checks reuse existing inventory reads and polling. A failed process refresh releases the rendered rows. Benchmarks cover issue classification and host samples containing 256 unavailable core readings.

> [Phase 29 · SA-30](PHASE29_VALIDATION.md#sa-30--keyboard-shortcuts-and-accessibility) Shortcut dispatch uses the existing shell listener. Only a matched command needs to check for open menus or dialogs. The process table continues to render a bounded row window.

> [Phase 29 · SA-29](PHASE29_VALIDATION.md#sa-29--system-activity-settings) Hidden monitor sampling defaults to off. Opt-in schedules one host request 10 seconds after each completed cycle with no hidden process inventory request. Task notifications reuse existing deltas and yield at most one notice per page. A synthetic 1,024-event page took a median of 0.095 ms to summarize on macOS ARM64.

> [Phase 29 · SA-28](PHASE29_VALIDATION.md#sa-28--history-and-audit-log) History loads on entry and manual refresh, capped at 500 records with 20 visible per page. For 500 synthetic records on macOS ARM64, median local search took 0.35 ms, JSON generation 0.42 ms and CSV generation 0.60 ms. These Node measurements exclude IPC, layout and clipboard access.

> [Phase 29 · SA-27](PHASE29_VALIDATION.md#sa-27--rule-based-recommendations) A local five-batch microbenchmark measured median batch means of 1.61 µs for the four host rules on 60 readings, 313.55 µs for a 64-mount refresh and 52.58 µs for the low-space lookup. These synthetic Node timings exclude OS collection, IPC and rendering. See the [SA-27 verification record](PHASE29_VALIDATION.md#verification-record-for-sa-27).

> [Phase 29 · SA-26](PHASE29_VALIDATION.md#sa-26--diagnostics-center) One capture holds a single inventory permit. No interval runs in Diagnostics. Process lists show ten rows at a time and family links show up to ten direct children. The 2,048-row browser fixture took 48 ms in Chromium and 41 ms in WebKit from requesting capture to seeing the count in the focused run. These single observations include browser automation and exclude native sampling.

> [Phase 29 · SA-25](PHASE29_VALIDATION.md#sa-25--startup-and-background-items) Startup enumeration runs on demand with no polling. The response has at most 512 names and the table renders at most 40 rows. The host enforces a shared 500 ms loop budget and existing inventory admission, while synchronous filesystem calls can exceed that budget.

The SA-25 local filename fixture averaged 449.195 µs across 20 warm debug-build scans capped at 512 entries. This excludes setup, IPC, sorting and rendering. Cold and network filesystem latency remain unmeasured. See the [SA-25 verification record](PHASE29_VALIDATION.md#verification-record-for-sa-25).

> [Phase 29 · SA-24](PHASE29_VALIDATION.md#sa-24--photographer-specific-monitoring) Photo and video profiling reuses the bounded process sample. It adds no timer, file inspection or storage. The selected application view scans up to 2,048 rows. The admission benchmark measures the cost of matching 2,048 labels independently of OS sampling.

> [Phase 29 · SA-23](PHASE29_VALIDATION.md#sa-23--shutdown-protection) Waiting makes one status check at a time, 500 ms after the previous check. The host scans the bounded job records and checks worker leases without joining on the UI thread. The 15-second deadline covers window replies only. The worker drain has no forced cutoff. The jobs benchmark includes an idle check with full history.

> [Phase 29 · SA-22](PHASE29_VALIDATION.md#sa-22--file-operation-integrity) The writer compares files in 256 KiB chunks with two buffers and holds one 32-byte digest per regular file in the current item. Later checks use one 256 KiB buffer. Publication requires a new destination read. Cross-volume removal checks both trees again. Retiring a replaced destination requires another check. Transfer progress counts copied bytes only.

> [Phase 29 · SA-21](PHASE29_VALIDATION.md#sa-21--task-lifecycle-and-scheduling) The four-worker pool still admits up to two concurrent disk jobs. Each participating volume admits one running step. The storage scanner can use up to four readers within that step. A blocked job releases its worker and all declared resources. The full-history benchmark exercises a volume reservation and record replacement with 512 retained entries.

> [Phase 29 · SA-20](PHASE29_VALIDATION.md#sa-20--task-manager-interface) Task Activity mounts up to 20 rows per page and the status panel shows up to four jobs. Status requests share one in-flight read per window. Visible task views and unfinished jobs use a 500 ms interval. Other visible windows use two seconds. Hidden windows suspend timer polls. Directory progress checks the clock every 64 entries and reports at most four intermediate updates per second.

> [Phase 29 · SA-19](PHASE29_VALIDATION.md#sa-19--advanced-process-actions) Restart uses the existing single native review slot and 25-second worker deadline. The 15-second authorization must still be valid when reopening begins. Normal exit and the launch callback each have up to five seconds. Installation signature checks only run on explicit request.

> [Phase 29 · SA-18](PHASE29_VALIDATION.md#sa-18--protected-system-processes) Protection classification uses the existing two libproc credential reads and sampled executable path. Signing metadata is read only for a native quit review. Explicit file lookups read the path before and after enumeration.

> [Phase 29 · SA-17](PHASE29_VALIDATION.md#sa-17--restricted-force-quit) Normal quit compares cumulative counters around dispatch and after the five-second wait. Force review takes further samples before and after confirmation. There is no background force timer or new polling service. One pending review is retained in memory and another normal review invalidates it.

> [Phase 29 · SA-16](PHASE29_VALIDATION.md#sa-16--graceful-termination) Routine samples compare the main executable against a fixed list. Signature verification and kernel exit registration happen only on explicit review. One process-wide review slot has a 25-second caller timeout and stays occupied until the worker returns. The worker waits up to five seconds for the exit event. The sampler uses a different slot.

> [Phase 29 · SA-15](PHASE29_VALIDATION.md#sa-15--context-menus-and-toolbar) Sample now reuses the active scheduler and resets the next automatic deadline. Paused reads run once. Native bundle resolution searches at most 512 indexed applications and releases the index lock before filesystem checks.

> [Phase 29 · SA-14](PHASE29_VALIDATION.md#sa-14--process-inspector) The inspector reuses the selected process history and requests file metadata only on demand. The Mac adapter examines at most 512 descriptor entries and returns at most 64 regular files. It checks a 150 ms budget between lookups. The two-second caller deadline leaves the inspection permit occupied until the worker exits. This keeps repeated requests from accumulating.

> [Phase 29 · SA-13](PHASE29_VALIDATION.md#sa-13--advanced-process-monitor) The full table mounts five extra rows on each side of the viewport. At a height of 440 pixels the 2,048-process fixture mounted at most 23 data rows in both tested browsers. A separate live Mac sample took 266.8 ms including the 250 ms sampling interval. The new columns use the same native calls.

> [Phase 29 · SA-12](PHASE29_VALIDATION.md#sa-12--applications-monitor) Grouping 2,048 synthetic processes into 512 applications and updating four selected-app histories took 2.167 ms at p95 across 1,000 iterations. Each history retained 60 points. This excludes the OS sample and drawing. A live Mac process sample took 274.6 ms including the 250 ms sampling interval.

> [Phase 29 · SA-11](PHASE29_VALIDATION.md#sa-11--network-gpu-and-energy) Network counters use the same sampling interval as host CPU. A live Mac resource sample took 258.0 ms. In a separate synthetic 1,000-iteration run, updating history and listing the latest 60 power readings took 0.024 ms at p95. This excludes native calls and rendering.

> [Phase 29 · SA-10](PHASE29_VALIDATION.md#sa-10--disk-activity-monitor) Disk history retains at most 64 devices × 60 timestamps × two directions. In a synthetic 1,000-iteration run, updating all series and resolving the last of 256 mounts took 0.673 ms at p95. Preparing the mount list took 1.038 ms at p95, separate from host polling. Measurements exclude native calls and rendering.

> [Phase 29 · SA-09](PHASE29_VALIDATION.md#sa-09--memory-monitor) Memory history retains at most 60 samples. A synthetic update with nine physical counters and two chart series took 0.019 ms at p95 over 1,000 iterations. The live Mac resource read, including CPU sampling, took 313.1 ms outside the sandbox during a build. The two timings measure different operations.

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
