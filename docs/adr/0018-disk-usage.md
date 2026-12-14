# ADR 0018 — Bounded disk analysis

## Decision

Use the existing filesystem port and job scheduler. A scan runs one background job. Each step reads at most four directory streams, with up to 256 entries each, using the scheduled worker and up to three scoped Rust threads. The coordinator merges observations in dispatch order, updates ancestor totals and yields. It keeps the streams across steps. This bounds open readers, prevents an unbounded queue of file metadata and lets pause and cancellation use the existing task controls. A single flat folder has one reader. Scoped threads incur creation overhead and a slow reader can delay the batch.

The application owns scan policy, identity sets, the folder tree, a rolling min-heap and modification-age buckets. The platform owns no-follow metadata, allocation attributes and shell selection. The Tauri bridge projects a small window of the tree with stable numeric IDs and paged top files. Native path units retain identity. The renderer calculates signed differences between summary counters using BigInt.

The former fixed entry ceiling and first-encountered catalog could hide late large files. A bounded heap maintains the largest observations while counting the entire accepted stream. This preserves the existing inactivity filters over a subset. The SQLite worker saves local summaries for comparison. There is no permanent per-file index. A disk-backed tree would be a useful extension for extremely directory-heavy volumes.

## Accounting

Hard-link aliases share one object identity and one accounting path. The first observation receives the bytes. Logical size retains distinct full clones. Matching volume, nonzero clone stream ID, full-sharing flag, logical length and reported allocation allow their allocation to be charged once. Without reliable signals, shared storage can remain in multiple reported allocations. Private bytes are a separate estimate with stricter eligibility. A difference between scans is an observation across two walks and cannot establish how much a deletion would free.

See [validation and operating limits](../PHASE16_VALIDATION.md).
