# ADR 0010 — Bounded filesystem snapshots

Status: implemented for the user-requested Phase 03 filesystem engine. Native Windows qualification remains pending.

## Decision

Keep filesystem facts in `explorer-domain`, the engine and injectable filesystem port in `explorer-application`, and native metadata/enumeration in `explorer-platform`. Do not create a new crate or add dependencies for responsibilities already covered by these layers. This Phase 03 replaces the original roadmap's mutation milestone; copy/move/delete planning is not part of this work.

Use a fixed pool of dedicated Rust threads and lazy `std::fs::ReadDir` adapters. Each job enumerates one directory sequentially; multiple directories can run concurrently. A channel of capacity two provides backpressure. Batches are provisional discovery order. On completion, sort the retained observations and publish an immutable snapshot. Cursor pagination addresses that snapshot, not the mutable filesystem or a restarted directory iterator.

The initial backend is deliberately bounded in memory: default 128 MiB conservative shared accounting, 200,000 retained entries per snapshot, eight admitted/retained snapshots, four workers and a queue ceiling of 16. The first applicable limit wins. Limits return explicit Busy or partial/truncated results. No million-entry results are pushed to JavaScript. The application has no new unrestricted filesystem IPC.

This is a narrower implementation than the Phase 00 disk-backed snapshot proposal. SQLite external sorting remains a later scalability extension, not an unused dependency. The metadata budget is raised from the proposal's 64 MiB to 128 MiB of conservative accounting for this bounded engine, justified by the measured 100,000-file workload. It is not a promise that arbitrary directory sizes fit. Future workloads beyond the cap require a disk-backed implementation and quota/migration tests.

## Identity and consistency

Directory-entry identity is `(snapshot, discovery ordinal)`. Native object identity is separate: device/inode on macOS and volume/file ID on Windows where readable. Hard links share an object ID; identifiers can be reused after deletion. Unicode display/search keys never replace the native filename bytes or UTF-16 units.

Snapshots freeze observations, not the filesystem. Stat and enumeration can race; partial errors remain visible. A changed root ID or modification time flags observed change; unchanged root facts do not prove an atomic listing. Links are inspected without following, directory totals are never recursively computed, and opening a link/reparse point as a scan root is rejected.

## Performance-driven allocation decision

The first repeated-scan benchmark found growing macOS resident memory despite released snapshots. A synthetic provider reproduced it. Native allocation diagnostics showed freed large regions retained by the allocator, not live engine rows. Store rows as small boxed allocations and sort pointers instead of repeatedly allocating a large contiguous metadata vector. The exception to Clippy's `vec_box` advice is intentional and supported by the before/after measurements in the validation report. Conservative budgeting includes row storage, names, cached sort keys, vector slack and error-summary allowance.

## Consequences

Blocking OS calls cannot be forcibly cancelled. Cancellation is checked between observations, during backpressure and before/after final sorting. Shutdown cancels work without joining potentially blocked native calls on the UI thread. TTL expiration is lazy, checked at admission, paging and stats access. Callers release snapshots explicitly when navigation ends.

All engine inputs are trusted Rust application inputs today. A future transport adapter must bind snapshot tokens to a window/root authorization scope and retain only a bounded visible working set. Raw native filenames and backend buffers are not a frontend wire protocol.
