# Phase 16 · Disk Usage Analyzer

## Using Storage

Open a directory in Explorer and select **Analyze folder**, then **Analyze current folder**. For a mounted drive use **Storage Overview → Analyze volume**. Internal and external SSDs, removable USB drives and mounted network shares use the same native filesystem adapter. A network location must already be accessible to the OS. Analyze each filesystem separately, including separately mounted APFS volumes. The analyzer never connects to a remote server with its own credentials.

**Exclusions and Protected Files** configures subsequent scans. The default includes accessible content on the chosen filesystem. The optional conservative preset skips common system, cache, application and build names. Add up to 64 individual names, one per line, matched at any depth with ASCII case folding. Preferences stay in the local webview profile. Links, junctions, reparse points, special files, cloud placeholders and other filesystems are always excluded. Directory exclusions do not estimate the bytes below them.

**Disk Analyzer** shows the running entry count, total files and descendant folders, the current scope and any partial results. An indeterminate indicator avoids predicting the number of unseen entries. Cancel in Storage, or pause and resume in Activity. Cancellation keeps the current observations in memory until a new scan replaces them. Native calls already in progress have to return before cancellation takes effect. Errors and denied access have separate counts. Up to 32 sample errors with locations appear in the workspace.

Choose a folder in either chart or the legend with a click, Enter or Space. **Parent** moves up. The center total, selected path and legend refer to that folder. Gray includes local files and folders outside the current chart. The summary and category distributions cover the scan root. **Largest Folders** opens the top 128 folders by logical size. Parent and child totals overlap. **Large Files** pages through the largest retained files. Use **Reveal in Explorer** to request native selection in Finder or Windows Explorer. Select a file name for evidence and **Open folder** in the app. Adding to the review queue only records a reference.

**Storage History** saves up to 100 completed summaries locally, including walks that finished with access errors. Select two scans of the same native root to compare logical and allocated sizes, counts, exclusions and category totals. Different policies, older summaries, partial coverage and changed exclusion counts trigger a warning. A reused mount path may refer to a different device. Canceled walks stay out of saved history.

## Accounting and safety

- Logical bytes measure file length. The first path to a recognized hard-linked object receives its count and bytes. Other aliases are recorded separately. Unidentified links can overlap. Directory counts omit the selected root. Totals exclude directory metadata.
- Allocated bytes use macOS block counts or Windows file allocation and compression information where available. Sparse holes and compression can produce smaller allocations. Unknown allocation propagates to the containing folder. Confirmed APFS full clones share one allocation charge while retaining distinct logical lengths. Per-file allocation shows the native report. Partially shared extents, snapshots and server behavior prevent an exact physical total.
- Estimated reclaimable space uses reported private bytes of single-link files. The scan estimate requires a finished walk without partial coverage and private information for every counted file. Otherwise the estimate is unknown. File counts and logical or allocated totals are never treated as a deletion forecast.
- Type categories use file extensions. Age uses last modification with buckets under 30 days, 30–179 days, 180–364 days, one year or older, and future or unavailable timestamps. Inactivity uses the separate existing timestamp policy.
- Analysis reads metadata without opening file contents for decoding. Recheck directory type, identity when available, residency and volume before descent. IPC validates roots and exclusions. Reveal resolves an active job and a retained file serial, then rechecks file type, residency and available identity. The renderer cannot supply a reveal path. Native dispatch does not guarantee the shell subsequently selected the file. No scan or reveal command deletes files or requests elevation.

## Measurements on Apple Silicon

Run `pnpm usage:bench` in the repository, or append `-- --quick` for the first dataset only. The release example creates an isolated tree, grows it between walks and cleans up its own temporary fixture. Each directory has 249 empty text files and one 4 KiB image-named file. Assertions check counts, sizes, completion and retention of every larger file across the full stream. The single-run results below use newly created, cache-warm files on local APFS. Elapsed time includes scheduling and aggregation, excluding generation, cleanup, IPC, SQLite and UI. Peak RSS is the cumulative high-water mark of the benchmark process, including fixture generation.

| Actual files | Folders | Scan time | Files/s | Peak RSS |
| -----------: | ------: | --------: | ------: | -------: |
|      100,000 |     400 |   0.574 s | 174,228 | 33.4 MiB |
|    1,000,000 |   4,000 |   7.502 s | 133,307 | 49.8 MiB |
|    1,250,000 |   5,000 |   8.912 s | 140,257 | 65.6 MiB |

[Machine-readable measurements](benchmarks/phase16-usage.jsonl) · [Design decision](adr/0018-disk-usage.md)

## Verification and remaining work

- Rust workspace tests passed on macOS with native helpers enabled, with 128 passing and two manual benchmarks ignored. The scan tests cover sparse files, hard links, loop avoidance, custom names, cloud and volume exclusions, APFS clone metadata, allocation, catalog replacement, age, denied metadata, interrupted scans, stable page IDs and older history records. The APFS copy fixture supplied distinct file IDs, a matching clone ID and zero private bytes on this host.
- Workspace formatting and Clippy, Windows x64 platform library cross-target Clippy, generated contracts, dependency boundaries, TypeScript, ESLint, Prettier and 48 frontend tests passed. Production frontend and debug desktop builds passed. Vite reported a main chunk over 500 kB.
- Ten targeted Playwright cases passed across Chromium and WebKit using simulated transport. They cover keyboard navigation, chart visibility at 1280 × 720, mounted capacity, exclusions, tables, reveal requests, review safety and comparison. The native desktop smoke test separately exercised real scan, paging and history IPC in a disposable profile.
- One active scan is shared across windows. The scheduler reserves 160 MiB for a scan step. The folder tree uses an estimated 64 MiB budget, with paths up to 8,192 native bytes below the root. The directory and potential hard-link identity set and the full-clone set each allow 250,000 keys. Hitting these limits marks coverage partial. The catalog retains up to 50,000 files within 32 MiB of accounted entries. Very long names can reduce this count. Inactivity filters cover that subset. Pages contain up to 128 files, 64 child directories and 96 grandchildren. Scans are live observations and can race with moves, path replacement or disconnection.
- Windows runtime, Intel Mac, physical USB and external drives, real mounted shares, cloud providers, native reveal selection, screen readers and cold-cache performance remain unverified. The [native CI workflow](../.github/workflows/validate.yml) includes Windows x64 and the 100,000-file benchmark. Next, exercise removal and reconnect, long paths, compressed NTFS files and permission changes on physical devices. Measure very broad trees before selecting a spill-to-disk strategy.
