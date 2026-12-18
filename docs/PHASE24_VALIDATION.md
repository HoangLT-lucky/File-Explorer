# Phase 24 · Performance audit

**2026-12-18 · Measured on one Mac.** The largest improvements were filename search and time to visible files. On a two-million-record catalog the slowest of nine measured filename p95s was 2.23 ms. Reopening a 10,000-file directory took 50 ms at p95, down from 150 ms. A retained page is faster. Thumbnail-heavy scrolling, sustained memory use and platform coverage still need qualification.

**Upgrade impact.** Existing folder indexes require **Refresh** or **Rebuild** before indexed queries. Direct search remains available. The new format applies only to disposable indexes. No profile, journal, source file or saved search migration is needed.

## Reference machine and method

- Apple M1 Pro, 10 logical CPUs, 32 GiB RAM, internal SSD, APFS, AC power, macOS 27.2.1 build 26B131, arm64. FileVault was off on the workspace volume. System WKWebView, 1100 × 760 logical window, observed frame cadence near 60 Hz. Rust 1.100.1, locked release profile with thin LTO, Tauri 2.13.0, Node 24.23.0 and pnpm 11.25.0.
- Baseline was e0aa975 with the existing uncommitted shell and design edits plus measurement code, before hot path changes. The optimized runs used that same workspace. Measurements span two sessions on one day. Build jobs and fixture preparation overlapped some runs. The separate quiet repeats are recorded alongside them. No privileged cache flush or system tuning.
- [Recorded data](benchmarks/phase24.jsonl) includes launch times in milliseconds, individual WebView samples in microseconds, search summaries and each throughput run. Use nearest-rank p95, five warmups then 30 samples for latency unless noted. Browser clocks can round very short intervals to zero. Frame rates use total elapsed time. A single cold launch or sampled memory peak has no percentile.
- The [native runner](../scripts/performance.mjs) creates private temporary profiles and generated data. The smoke path also creates a small media fixture. Launch starts before process spawn and ends on receipt of the renderer handshake after the first file row appears and the address field takes focus. Cold means first process with a new profile and uncontrolled OS caches. Warm means another process using the same on-disk profile and fixed single tab. The WebView uses private storage. This excludes real multiwindow restore, a reboot and a cold device.
- Host RSS and cumulative CPU come from macOS ps. The group estimate adds direct children and newly appearing WebKit content, GPU and network processes. These helpers are attributed by timing, so shared pages may be counted twice and unrelated launches can contaminate the sample. The idle run checks stable helper IDs at both endpoints. Active sampling runs every 100 ms and can miss shorter decoder peaks. Idle sampling runs every second after at least five seconds of settling. Percentages are fractions of one logical CPU.

## Native desktop measurements

Latency columns give **median / p95 / maximum** in milliseconds. Rows use the same workload except the new cached jump. The additional isolated run checks variability.

| Measurement                           |            Before |           Final | Isolated repeat |
| ------------------------------------- | ----------------: | --------------: | --------------: |
| First process, fresh profile          |             1,305 |           1,428 |             637 |
| Warm startup                          |   762 / 800 / 802 | 657 / 720 / 731 |               — |
| Small validated status IPC            |         0 / 1 / 2 |       0 / 1 / 2 |       0 / 1 / 1 |
| Retained snapshot, 256 rows via IPC   |        1 / 3 / 14 |    1.5 / 3 / 10 |       1 / 2 / 2 |
| New 10k scan to first sorted IPC page |      38 / 39 / 40 |    41 / 47 / 50 |    37 / 39 / 77 |
| Folder change to first visible row    |   150 / 150 / 150 |    50 / 50 / 51 |    50 / 51 / 53 |
| Resident viewport jump to mounted row |                 — |    17 / 19 / 20 |    17 / 18 / 19 |
| Cancel to rejected browse promise     |         1 / 2 / 2 |     1 / 10 / 10 |       1 / 2 / 2 |
| New thumbnail to decoded image        |      22 / 26 / 26 |    25 / 30 / 31 |    24 / 26 / 27 |
| Next image overview to decoded image  | 151.5 / 168 / 175 | 144 / 152 / 152 | 144 / 155 / 155 |
| Scroll frame interval, 180 frames     |      17 / 18 / 19 |    17 / 17 / 18 |    17 / 19 / 21 |

Two 10,000-file fixtures alternate through shell navigation and layout restoration. They contain ASCII names and 8-byte files. Row readiness is sampled at animation callbacks, without measuring physical display latency. A cached jump alternates rows 0 and 128 in the resident page. The retained snapshot test includes IPC, serialization and validation. Ordinary folder revisits release their snapshot and scan again. The **strictly below 50 ms** target passed for cached access. It remains open for full folder revisits. The **below 200 ms** local first-result and **below one second** warm startup targets passed for this fixture.

Cancellation starts 25 ms into a 110,000-file request and requires the Cancelled error. A first snapshot-only implementation raised p95 to 16 ms because it waited for the receiver timeout. Workers now read the request flag directly, and late publication is released. Acknowledgement stayed under 100 ms. This cannot interrupt a blocked OS call or prove worker quiescence on external storage.

Each media test used 35 distinct files copied from a generated 1920 × 1080 JPEG. Thumbnail requests used 128 pixels. Switching requested an overview without prefetch and awaited image decoding. This covers the native helper, delivery and WebView decode. It excludes viewer controls, final compositing, high-resolution RAW and real photo variety. A status round trip includes validation and the trivial handler. Its sub-millisecond median cannot be resolved by the WebView clock.

## Resource use and frontend profile

| One window and one tab                   |    Before |     Final |
| ---------------------------------------- | --------: | --------: |
| Idle host RSS                            | 117.9 MiB | 116.6 MiB |
| Estimated idle group RSS                 | 260.7 MiB | 239.6 MiB |
| Peak host RSS during desktop workload    | 128.4 MiB | 127.7 MiB |
| Estimated peak group RSS                 | 501.3 MiB | 573.5 MiB |
| Idle host CPU over 60 seconds            |     0.80% |     0.90% |
| Estimated idle group CPU over 60 seconds |     2.43% |     1.35% |

Both samples included three new WebKit helpers with stable endpoint IDs. Idle group CPU improved but still exceeded the project's 1% reference budget. The final run included the added cached jump workload. The quiet repeat peaked at 510.2 MiB across the estimated group. Peak memory needs further investigation with WebKit process attribution and a longer soak. A single-window run does not qualify the two-window memory budget.

The release details view advanced 120 pixels per animation callback for six groups of 30 intervals. Both full runs averaged 60.0 FPS, with zero intervals above 50 ms. The injected thumbnail workload with 2,048 items and 70 ms provider delay produced p95 intervals of 50 ms in Chromium and 25 ms in WebKit. Three of 90 Chromium intervals exceeded 50 ms. **Smooth 60 FPS remains unverified for thumbnail grids** and under simultaneous heavy background work.

The [independent renderer test](../tests/e2e/performance.spec.ts) used Vite development mode, React Strict Mode and 100,000 synthetic rows with a delayed transport. Each navigation also builds fixture indices in JavaScript. Chromium scripting time comes from CDP Performance metrics during the scroll. Neither this fixture nor its calendar time measures native disk work.

| Browser metric                                              |        Before |        After |
| ----------------------------------------------------------- | ------------: | -----------: |
| Chromium navigation p95                                     |      170.5 ms |      61.7 ms |
| WebKit navigation p95                                       |        142 ms |        37 ms |
| Chromium script time over 180 frames                        |      1,234 ms |     1,014 ms |
| Chromium layout time                                        |         44 ms |        41 ms |
| NumberFormat constructions during scroll, Chromium / WebKit | 8,868 / 8,914 |        0 / 0 |
| Maximum mounted rows in either profile                      |            23 |           23 |
| Chromium / WebKit frame interval p95                        |  16.8 / 25 ms | 16.7 / 26 ms |

A separate jump, sort and filter test mounted at most 24 rows and observed 1,810 cached slots. Chromium JS heap grew by 23.5 MiB without forced collection. The existing 12-page upper bound is 3,072 rows per viewport, above the aspirational 2,000-record budget. The short sample and repeated native scan checks cannot rule out leaks. Full eight-hour retention testing remains open.

## Rust and storage profile

A three-second macOS sample at a requested 2 ms interval during baseline search found 742 of 1,209 main-thread samples directly in Tantivy's regex automaton scorer. The next costs included memory movement and term dictionary traversal. This is the Rust benchmark main thread. Desktop search runs on a blocking worker.

The [search workload](../crates/infrastructure/examples/search-bench.rs) builds a real SQLite and Tantivy catalog from synthetic album names, sizes and short metadata. Each query reopens the catalog and reader, then visits up to 50 live hits. Each build verifies the count, changes one record and checks that exactly one updated hit survives. The figures exclude filesystem discovery, extraction, desktop revalidation of result paths, IPC and UI. They qualify indexed lookup only.

| Two million entries, three successful runs   |                      Before |                       After |
| -------------------------------------------- | --------------------------: | --------------------------: |
| Common name holiday, p95 ms                  |    164.70 / 322.59 / 165.70 |          2.05 / 1.96 / 2.15 |
| Unique number 00001234, p95 ms               |    200.25 / 201.32 / 210.78 |          1.93 / 1.92 / 2.23 |
| Absent name, p95 ms                          |    199.73 / 199.98 / 238.02 |          1.95 / 1.88 / 1.89 |
| Build records per second                     | 215,010 / 184,595 / 221,957 | 214,134 / 197,359 / 213,341 |
| One change with full reconciliation, seconds |          6.24 / 6.22 / 6.95 |          6.17 / 6.29 / 6.21 |
| Approximate catalog bytes                    |               347.3 million |               354.4 million |
| Maximum successful process RSS               |                   225.0 MiB |                   244.5 MiB |

The sub-100 ms target passed for these filename literals. The index grew about 2.1%. For strings of at least three Unicode scalars the query intersects up to eight distinct overlapping trigrams and verifies the full lowercased basename before delivering hits. Short queries use escaped literal matching over the gram vocabulary. Very common short terms, long shared prefixes, high offsets and other languages need larger timing corpora. Tests cover Unicode, punctuation, deleted documents, repeated grams, noncontiguous candidates, conjunctions, early stop and cancellation.

One additional baseline build and one intermediate build failed with a storage error during initial indexing. A directory quota walk can lose a segment during a concurrent merge. The final code retries the entire measurement after 2 and 8 ms only on missing paths. Persistent failures and permission errors still fail closed. One such retry was logged during the three successful final builds. The earlier generic errors do not prove an identical cause.

**Filesystem.** The original 110,000-file corpus failed its complete-snapshot assertion. At 100,000 synthetic names the reservation had already reached 131,204,096 bytes. The old formula counted embedded entries twice in addition to the containing rows. A revised estimate includes two rows, both path capacities, key capacity and 128 extra bytes per item. The global 128 MiB cap and 200,000-entry limit are unchanged. In ten synthetic runs the reservation fell to 84,804,096 bytes, median completion fell from 25.6 to 23.6 ms, and peak RSS remained near 64 MiB. This is an accounting correction, with no equivalent physical memory saving claimed.

All 33 final real scans of 110,000 small files passed count, ordering, paging and budget-release checks. After five warmups the 30 warm scans reached a provisional 256-row batch in 2.32 / 2.53 / 2.70 ms and the full sorted snapshot in 625 / 684 / 744 ms. Peak RSS was 68.1 MiB against a reservation of 89.0 MiB. The streaming benchmark uses the standalone Rust engine. The desktop waits for the checked, sorted snapshot. A 200 ms visible result for a folder this large remains open. Longer names or simultaneous panes can still produce explicitly partial results.

| Independent release controls        |                      Before |      After, isolated repeat |
| ----------------------------------- | --------------------------: | --------------------------: |
| Disk usage scan, files/s            | 154,443 / 163,998 / 160,927 | 183,555 / 180,244 / 182,441 |
| 64 MiB verified copy, logical MiB/s |       1,435 / 1,239 / 1,526 |       1,422 / 1,370 / 1,435 |
| 10k SQLite point reads, ms          |       18.06 / 18.36 / 18.57 |       21.71 / 17.40 / 17.80 |
| 500-write batch p95, ms             |          1.06 / 1.04 / 1.06 |          1.22 / 0.98 / 1.03 |

The usage fixture has 100,000 files under 400 folders with 1,638,400 logical bytes. The copy uses the operation plan and native path with a test journal, checking byte equality after timing. It excludes planning, a durable journal and a comparable native-copy baseline. Clones and OS caching can dominate logical throughput. No storage or transfer speedup is attributed to these changes. During overlapping work disk scan throughput dropped to 122–141k files/s and copies to 978–1,234 MiB/s. Isolated repeats narrowed that difference.

A separate serialized storage-worker read miss took 7–13 µs at p95 when idle, rising to 1.12–1.22 ms immediately behind one 500-write batch. This demonstrates queue delay, without evidence of a sustained SQLite lock stall. The storage owner uses a 64-request bounded queue. The memory cache reached 99% hits with a fitting working set and 0% in the deliberate 1,000-key cycle through 100 slots. Persistent thumbnail reads hit 100% for the small seeded set. These tests provide no basis for increasing quotas.

## Changes and remaining risks

- **Blocking work and copying.** Unfiltered navigation no longer pays the 100 ms typing delay. Filtered requests still debounce. The desktop no longer clones and drains provisional entries on its way to the sorted page. Streaming callers retain the two-batch backpressure mechanism. The engine filters excluded rows before allocating sort keys, lowercases ASCII in place, sizes page vectors to the bounded request and destroys explicitly released snapshots outside the engine lock. Checked root identity, hidden-file handling, non-UTF-8 identities, byte ceilings and partial-result reporting remain in force.
- **React and IPC.** A shared number formatter and weakly keyed file labels avoid repeating formatting work for visible rows. Each reader is scoped to its snapshot, cache, display preferences and marks. Stable props let React skip unchanged file artwork. Page insertions update the map once per affected bucket. The shell previously requested a full job snapshot every 500 ms. It now consumes ordered events after the last applied sequence, skips empty updates and replaces state on resync. Polling still incurs two requests per second while idle. The assembled main JS chunk remains large at 750 kB before compression.
- **Queues and starvation.** The production job manager uses four workers, 128 outstanding admissions, 512 retained jobs and 1,024 events. Interactive work has reserved admission. The tests exercise saturation, cancellation, shutdown and priority reservation. Continuous high-priority submissions can still delay lower priorities. Visible thumbnail demand is indirectly bounded by mounted tiles, with four active requests, a speculative queue threshold of 96 and one active background request. No unbounded backlog was observed in these tests. Sustained queue depths and cross-volume fairness need a longer mixed-workload trace.
- **Filesystem calls.** A fresh directory request checks root permissions and identity, starts a watcher where supported, inspects each child without following links and rechecks the root. Large directories require complete sorting. Index refresh also reconciles the entire selected scope. Retaining arbitrary old listings or skipping filesystem checks would risk stale data. A future provisional UI should use non-actionable rows until verified identities are available.
- **Safety.** The probe changes no capabilities and accepts numeric diagnostic batches only in the main audit smoke window. Benchmark data stays local. Test files, copies, profiles and generated images are disposable. No source path or content is included in the benchmark data. OS authorization, decoder isolation, content policy, live search result checks, publication nonces, journal rules and transfer verification remain in place.

## Verification and reproduction

Locked Rust tests passed 191 with eight ignored by default. The transfer test ran separately. Two decoder tests initially failed under the outer sandbox and passed on a native rerun with the helper sandbox intact. Rust formatting, Clippy with warnings denied, TypeScript, ESLint, contract and boundary checks, release builds and 65 Vitest tests passed. Chromium and WebKit passed 78 explorer, session and workspace scenarios plus both independent profile runs. The repository-wide Prettier check still reports 15 files in the existing UI and design work. The benchmark did not reformat unrelated changes.

Use the [pinned development environment](DEVELOPMENT.md). Run each suite separately on a quiet machine. The native script expects macOS with an interactive session and clang. It writes JSON lines to stdout. The first launch is process cold, followed by five warmups, 30 warm launches and one workload launch. The idle invocation uses a separate disposable profile and ends only its own child after the sampling interval. Repeat the catalog, storage and usage commands three times. The transfer test performs its own three repetitions.

```sh
pnpm build
cargo build --locked --release -p explorer-desktop
node scripts/performance.mjs
node scripts/performance.mjs --idle
node scripts/performance.mjs --quick
cargo run --release --locked -p explorer-platform --bin fs-bench -- --large
cargo run --release --locked -p explorer-platform --bin fs-bench -- --synthetic
cargo run --release --locked -p explorer-platform --example usage-bench -- --quick
cargo run --release --locked -p explorer-infrastructure --example storage-bench
cargo build --release --locked -p explorer-infrastructure --example search-bench
/usr/bin/time -l target/release/examples/search-bench 2000000 --catalog
cargo test --locked --release -p explorer-platform --test operations transfer_benchmark -- --ignored --nocapture
pnpm test:e2e performance.spec.ts --workers=1
pnpm test:e2e core-explorer.spec.ts sessions.spec.ts unified-workspace.spec.ts --workers=2
cargo fmt --all -- --check
cargo clippy --locked --workspace --all-targets -- -D warnings
cargo test --locked --workspace
pnpm typecheck && pnpm lint && pnpm test && pnpm contracts:check && pnpm boundaries
```

The baseline is a measured working-tree snapshot. Checking out the commit alone omits pre-existing UI work and the new instrumentation. Candidate and baseline measurements are retained in the data file. The intermediate run documents the receiver-polling regression. The overlay runs document concurrent benchmark load.

**Next qualification.** Repeat on Windows 11 using [native CI](../.github/workflows/validate.yml) for build and functional coverage and a Windows process-tree sampler for desktop timing. Run an eight-hour mixed workload with physical storage and a realistic photo corpus. Prioritize thumbnail frame stalls, idle wakeups and long directory sorts. The indexed results do not establish end-to-end latency across millions of real filesystem objects. These engineering measurements are specific to the tested environment.
