# Phase 17 · Search and Indexing

## Search a folder

Open the folder in Explorer and select **Search**. The heading shows the active folder. Enter a query in **Global search** and press Enter. Suggestions fill in examples. Multiple filters must all match. Select **Open folder** on a result to navigate to its parent. Results arrive progressively, 50 per page. Cancel stops additional work at the next cooperative check.

- **Direct filesystem** scans the selected tree without creating an index.
- **Operating system** uses Spotlight on macOS for simple filename or extension candidates. Metadata checks and filtering remain local. Windows, unsupported queries and empty candidate streams use a labeled direct fallback. Spotlight can miss files even when it returns some candidates.
- **Local index** reads this folder's Tantivy generation. Under **Index settings and search syntax**, enter comma-separated names to exclude at any depth. Enable document text if desired. Choose **Build or refresh index**. **Rebuild index** creates a replacement generation. **Remove local index** clears both generations for this folder. Changing policy requires a refresh. Re-enable text when reopening a text-enabled index.
- **Save search** stores the query for reuse against the current folder. The webview profile retains up to 40 saved queries and 20 recent successful searches. Clear history and unsave queries separately. The index and these lists are local, unencrypted application data.

| Input                       | Meaning                                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------- |
| `name:holiday` or `holiday` | Case-insensitive filename substring, including extension                                    |
| `fuzzy:holidy`              | Filename word within one insertion, deletion or substitution                                |
| `ext:raf type:image`        | Exact extension and file class. Other classes are video, audio, document, archive and other |
| `size:>100MB`               | Greater than 100,000,000 bytes. Binary KiB, MiB and GiB are also supported                  |
| `modified:last30days`       | Last 30 rolling days. Comparisons against Unix seconds also work                            |
| `path:"Summer Trips"`       | Substring of the relative parent path, with slash separators                                |
| `meta:read-only`            | Read-only or writable status, dimensions or selected exposure and lens fields               |
| `camera:Sony rating:>=4`    | Camera make or model and a rating from zero to five                                         |
| `tag:mountain`              | Embedded keywords, subjects and labels, plus local photo labels for marked items            |
| `content:budget`            | One complete alphanumeric word in supported text. Repeat to require several words           |

Use up to 16 clauses and 1,024 UTF-8 bytes. Filters accept quoted values. Comparisons support `=`, `<`, `<=`, `>` and `>=`. Invalid values produce an error. Matching ignores case through Unicode lowercasing. Name, extension and path highlights are literal. A fuzzy-only match highlights the result path.

## Coverage, privacy and recovery

- The broker accepts an owned, live browse snapshot. Each root must have a stable native identity. No automatic startup crawl runs. The renderer explicitly requests a build. This permission model relies on the local application UI and OS account permissions. It has no independent OS folder grant.
- The scanner skips links, junctions, reparse points, unknown or nonresident entries, hidden children, protected names, other volumes and unrepresentable relative names. It checks parent identity, residency and verified handles before reading. Directory depth is bounded at 64 and paths at 4,096 encoded bytes. Up to 64 additional names are accepted. Exclusions and extraction failures contribute to a partial coverage counter. A skipped subtree counts once.
- Text is opt-in. Bounded preview readers support UTF-8 plain text, Markdown, RTF, supported code and structured text, CSV, TSV, DOCX, PPTX and XLSX. They index up to 64 KiB of extracted text per document under existing preview limits. The index contains terms. PDF text, OCR, archive contents and separate XMP sidecar parsing are outside this coverage.
- The existing isolated metadata helper supplies selected image fields, including supported RAW formats. GPS fields are discarded. Embedded ratings default to zero when absent. Up to 4,096 local Photography marks in the selected folder can override embedded ratings and add color, flag and collection tags. Local annotations in nested folders require searching those folders directly. Tags on a local mark are limited to 64 JavaScript code units. Refresh after editing annotations.
- Recursive watcher hints flag a potentially stale index while its snapshot is held. Refresh compares stamps, re-extracts changed files and removes missing entries. Interrupted or incompatible checkpoints require refresh. Rebuild is available for unreadable segments. Results are rechecked against live paths, size and modification seconds. Changes within a second at the same size may remain visible until refresh. Paging replays the request, so live mutations may shift results.
- One search or build at a time, one Tantivy writer thread with a 48 MiB budget, a 10 million entry ceiling, 2 GiB of changed input per pass, a 32 MiB estimate for pending deletes and periodic checks for 1 GiB free space and an 8 GiB search cache. Disk checks are soft limits during merges. Memory mapping, helper processes, SQLite, merge buffers and the OS cache are additional. A blocked native call, search scorer construction or final commit can delay cancellation.

## Benchmark results

Run `pnpm search:bench` or `pnpm search:bench --quick` for the 100,000-entry pair. The release example builds isolated, disposable indexes. These are synthetic records on Apple Silicon macOS with local APFS storage. Timings include record generation. The two sets use the same schema. They exclude native traversal, live authorization checks, document decoding, webview and IPC. The host was also used for development during the run.

**SQLite catalog and Tantivy** includes catalog creation, reopening and verifying the index for each query and reconciling every stamp during a single changed-record refresh.

|    Entries |   Build | Query median | Query p95 | Index + catalog |  Peak RSS |  Refresh |
| ---------: | ------: | -----------: | --------: | --------------: | --------: | -------: |
|    100,000 |  0.47 s |      0.60 ms |  14.35 ms |        16.88 MB |  87.85 MB |  0.396 s |
|  1,000,000 |  4.60 s |      3.75 ms |  25.20 ms |       172.55 MB | 126.26 MB |  5.583 s |
| 10,000,000 | 46.38 s |      5.07 ms | 165.25 ms |     1,746.64 MB | 238.26 MB | 64.204 s |

**Tantivy projection alone** uses an open reader and directly replaces a known document. The last column includes opening a writer, deleting, adding, committing, waiting for merges, reopening a reader and verifying the changed hit.

|    Entries |   Build | Query median | Query p95 |     Index |  Peak RSS |   Update |
| ---------: | ------: | -----------: | --------: | --------: | --------: | -------: |
|    100,000 |  0.44 s |     0.084 ms |  13.60 ms |   5.54 MB |  72.78 MB | 59.78 ms |
|  1,000,000 |  3.90 s |     0.101 ms |  20.55 ms |  55.58 MB | 121.88 MB | 65.41 ms |
| 10,000,000 | 39.89 s |     0.429 ms | 161.61 ms | 559.52 MB | 240.22 MB | 73.01 ms |

Each size and mode ran once in a new process. Sizes are logical file lengths in decimal MB after the initial commit. Peak RSS comes from macOS `/usr/bin/time -l` over the complete process. The benchmark verifies document counts, 50 hits per query, one replacement and its visibility. Median and nearest-rank p95 summarize 42 first-page measurements, seven repetitions each of extension, type with size and rating, filename substring, fuzzy, camera with date, and content. The data repeats four stems and extensions with unique numeric suffixes. These are common-hit queries. Rare or absent substring terms may scan substantially more of the dictionary. At 10 million entries, the catalog-backed median for `name:holiday` alone was 164.56 ms. These results do not establish a cold-cache or end-to-end latency guarantee.

[Raw measurements](benchmarks/phase17-search.jsonl) · [Architecture decision](adr/0019-scoped-search.md)

## Validation and remaining risks

On macOS, 134 Rust tests passed and two manual benchmarks were ignored. All 50 frontend tests and 14 targeted Playwright tests passed. Workspace formatting, Clippy, Windows x64 platform library cross-target Clippy, TypeScript, ESLint, Prettier, generated contracts, dependency boundaries, the frontend build, debug desktop build and native desktop smoke test passed.

Local checks covered grammar and boundaries, provider agreement, protected folders, link escape, root replacement, cancellation, pagination, changes and deletes, nonce mismatch, policy changes, interrupted rebuild, image metadata, local photo marks, nested notifications and document search. The desktop smoke probe uses a disposable profile to verify actual Tauri search, text extraction and indexed image dimensions. Playwright exercises the keyboard, history, saved queries, highlighting and navigation with simulated transport. The Windows CI job includes the Rust tests, smoke probe and quick benchmark.

Spotlight returned no candidates for a freshly created disposable file on this host. Positive Spotlight coverage remains unverified. Windows runtime, Intel macOS, physical cloud placeholders, network mounts, hostile concurrent path swaps, power loss during publication and screen readers also remain unverified. The frontend build reports a main chunk above 500 kB. Next priorities are event-driven partial reconciliation for large roots and broader native qualification.
