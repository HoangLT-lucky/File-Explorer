# Phase 25 performance report

**19 December 2026 · macOS 27.2.1, Apple silicon, release build 0.3.0.** The [rebuilt ARM64 package](../benchmarks/phase25-remediation.jsonl) ran with a fresh profile, five warmups, 30 measured warm launches, an active workload and a separate idle run. [Repeat measurements](../benchmarks/phase25-repeat.jsonl) use the extracted ZIP, first in idle mode, then with one launch and the same active workload. The [first review](../benchmarks/phase25.jsonl) used the earlier build. All timings below are milliseconds. The renderer reports microseconds, converted here with nearest-rank p95. Startup starts before spawn and ends after rendering the first file row and focusing the address field. File caches were uncontrolled.

| Workload                           | Median |   p95 | Maximum | ZIP repeat p95 | First review p95 |
| ---------------------------------- | -----: | ----: | ------: | -------------: | ---------------: |
| Warm startup                       |  631.3 | 663.6 |   668.2 |              — |            809.9 |
| Retained 256-entry page            |      2 |     2 |      10 |              3 |                3 |
| New sorted 10,000-file page        |     30 |    32 |      32 |             32 |               41 |
| Folder change to first visible row |     44 |    50 |      51 |             70 |               60 |
| Cached viewport jump               |     17 |    18 |      20 |             18 |               26 |
| Cancellation acknowledgement       |      1 |     2 |       2 |              2 |                2 |
| New thumbnail to decoded image     |     25 |    33 |      48 |             26 |               26 |
| Next image overview                |    153 |   158 |     162 |            165 |              184 |
| Scroll interval, 180 frames        |     17 |    17 |      18 |             17 |               21 |

The first launch took 630.2 ms. Warm startup and the 200 ms first-result target passed. A separate idle fixture took 1,154 ms to launch. The repeated 10,000-entry folder switch missed the strict **below 50 ms** target in both runs. The 32 ms page measurement excludes the wait for the visible row, which the navigation test checks at frame boundaries. Cached viewport jumps met the budget. Next image p95 improved over the first review but stayed above the [Phase 24](../PHASE24_VALIDATION.md) sample of 152 ms. The main application chunk fell from 722.51 to 432.10 kB minified, with React in a separate 218.23 kB chunk. Secondary workspaces load on demand. These measurements do not isolate causes or imply the full initial download fell by that amount.

Peak sampled active RSS was 131.7 MiB for the host and approximately 529.4 MiB including helpers. The two one-minute idle samples differed substantially.

| Sample                 | Host RSS at end | Group RSS at end | Host CPU | Group CPU |
| ---------------------- | --------------: | ---------------: | -------: | --------: |
| Rebuilt app, 60.05 s   |       128.2 MiB |        325.1 MiB |    2.85% |     6.46% |
| Extracted ZIP, 60.10 s |       119.7 MiB |        240.6 MiB |    0.55% |     0.80% |

CPU is a percentage of one core. A two-second native profile during the repeat showed job workers waiting on condition variables. The three WebKit helper IDs were stable at the endpoints of each sample. The sampler associates newly observed WebKit processes with the application, which can include unrelated work. RSS may count shared pages twice. The first review measured 1.17% group CPU. The repeat met the 1% reference, but **consistent idle compliance remains unverified**. Longer controlled runs must separate host and renderer work, profile the slow folder switches and measure memory over a working day. Do not use stale snapshots as a shortcut for file actions.

## Search after the dependency upgrade

The [updated search benchmark](../benchmarks/phase25-search.jsonl) used 100,000 synthetic entries in a release build. The catalog took 538.0 ms to build, 333.5 ms to reconcile a change and 1.63 ms p95 to query. The separate non-catalog run reported 573.8 ms to build, 66.7 ms to update and 0.96 ms p95 to query. These numbers exclude real folder traversal. Older catalogs require a rebuild.

## Other samples from the first review

These component measurements predate the dependency and enumeration changes. They are context for comparison and are not measurements of the rebuilt package.

| Fixture                                       | Measured outcome                                                                                                                                                                                                                               |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 100,000 real files                            | Six enumeration runs with zero reported errors. Three warm completions ranged from 405.6 to 418.0 ms. First warm batches arrived in 1.32–1.71 ms.                                                                                              |
| Disk usage, 100,000 files and 400 directories | 366.26 ms, 273,027 files/s, 38,027,264 bytes peak RSS                                                                                                                                                                                          |
| Search catalog, 100,000 synthetic entries     | 523.3 ms build, 338.5 ms reconciliation for one change, 1.60 ms aggregate query p95. This excludes real folder traversal.                                                                                                                      |
| Local metadata store                          | 10,000 writes in 20.72 ms and 10,000 point reads in 16.84 ms                                                                                                                                                                                   |
| Transfer                                      | Three 64 MiB trials at 1,410–1,502 MiB/s. OS caching and local filesystem behavior affect throughput.                                                                                                                                          |
| ZIP, 512 files and 32 MiB                     | Create 543.4 ms, browse 43.6 ms, extract 155.5 ms                                                                                                                                                                                              |
| 1,024 files, 128 MiB                          | 256 duplicate pairs in 311.8 ms. Cleanup scan and first page in 369.6 ms. Seventeen previews in 9.0 ms.                                                                                                                                        |
| Debug worker tests                            | 24 MP image overview median 192.1 ms and tile median 41.4 ms. Text p95 63 µs, CSV 2.32 ms and tiny PDF 307.2 ms.                                                                                                                               |
| Browser fixture, 100,000 entries              | Both engines peaked at 24 mounted rows and 1,810 cached items. Chromium heap grew by 28,896,024 bytes without forced collection. WebKit heap was unavailable.                                                                                  |
| Mac thumbnail worker                          | 1,024 copies of the 512 × 512 PNG icon decoded in 10.43 s cold (98.2/s, first 24.46 ms). Disk-warm took 104.4 ms with a 100% hit rate. A memory-warm 128-item viewport took 4.74 ms. This repeated input does not model a mixed photo library. |
| Browser thumbnail scroll                      | 2,048 simulated entries and 70 ms injected response latency. Frame p95 was 50 ms in Chromium and 33 ms in WebKit.                                                                                                                              |

Some earlier component benchmarks ran alongside compilation or browser tests. Repeat on Windows and Intel hardware with a photo corpus, slow volumes and a long-running mixed workload.

## Final thumbnail checks

The [decoder measurements](../benchmarks/phase25-thumbnails.jsonl) above cover all files separately from scrolling. The final native grid tests sampled 90 frame intervals in a 1,024-item folder. First thumbnail and frame p95 were [29 ms and 18 ms on ARM64](../benchmarks/phase25-aarch64-scroll.json), [51 ms and 18 ms under x86_64 translation](../benchmarks/phase25-x86_64-scroll.json) and [29 ms and 18 ms on the extracted ARM64 ZIP](../benchmarks/phase25-aarch64-repeat.json). No interval exceeded 50 ms in these samples. The scroll timer begins at the grid switch after navigation. These brief runs do not compare hardware performance.

## System Activity measurements

Use the pinned Node runtime for `pnpm activity:bench`. This measures model functions on 2,048 synthetic processes in 512 application groups. Each result gives the median elapsed and process CPU time per call in milliseconds across seven batches of 100 calls. Heap deltas follow explicit garbage collection. Negative values are possible. The script also reports the first keys to help check ranking stability.

For rendering, run `pnpm exec playwright test --workers=1 --grep "keeps incremental scrolling"`. The test warms up the paused 2,048-row monitor and scrolls three times by one row per frame for 90 frames. Both engines report the 95th percentile frame interval and peak mounted rows. Chromium also reports main thread task and script durations and heap size after collection. These timings include development tooling. Use the same viewport, display and machine for comparisons.

For native CPU and resident memory on macOS, build the current source with `pnpm desktop:build`. Run the following commands separately on an otherwise idle desktop. Keep the windows visible and avoid opening other WebKit apps during the runs.

```sh
node scripts/performance.mjs --idle
node scripts/performance.mjs --activity
```

The first run holds the folder view open. The second opens Overview in a disposable profile and waits for two distinct live process samples before reporting readiness. Each run allows five seconds of warm-up and measures at least 60 seconds. The runner terminates only its own test process. Use the separate desktop smoke checks for normal shutdown.

CPU is a percentage of one logical core. The group includes the host, its other direct children and newly observed WebKit helpers. The RSS sum can count shared pages more than once. Discard a run if `stableHelpers` is false. Check the host-only numbers separately. The process list and system workload vary between runs. See the [SA-32 record](../PHASE29_VALIDATION.md#sa-32--performance-optimization) for local results.

## Reproduction

Run each workload separately. Use the same package path for both desktop measurements. The fixture generator uses private temporary directories. Filesystem benchmark results depend on available space and OS cache state.

```sh
node scripts/performance.mjs "<File Explorer.app>/Contents/MacOS/explorer-desktop"
node scripts/performance.mjs "<File Explorer.app>/Contents/MacOS/explorer-desktop" --idle
node scripts/performance.mjs "<File Explorer.app>/Contents/MacOS/explorer-desktop" --quick
pnpm fs:bench -- --quick
pnpm usage:bench -- --quick
pnpm storage:bench
pnpm search:bench --quick
pnpm archive:bench
pnpm viewer:bench
cargo test --locked -p explorer-desktop --test preview_worker preview_benchmark -- --ignored --nocapture
cargo test --locked --release -p explorer-platform --test operations transfer_benchmark -- --ignored --nocapture
cargo test --locked --release -p explorer-desktop --bin explorer-desktop _benchmark -- --ignored --nocapture --test-threads=1
```
