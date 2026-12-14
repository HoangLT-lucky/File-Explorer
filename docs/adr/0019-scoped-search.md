# ADR 0019 — Folder-scoped hybrid search

Accepted 2026-12-14. Extends [ADR 0003](0003-state-and-search.md) and the rusqlite decision in [ADR 0012](0012-local-persistence-and-cache.md).

## Decision

The Search workspace requests a new browse snapshot of the active folder. The broker resolves its owner and native object identity. An explicit build or refresh starts indexing. A request carries no index path, native query program or arbitrary search root. The application parses a bounded conjunction of typed filters. A direct scan evaluates the filters against observations. Tantivy translates them into mandatory literal, fuzzy, term and fast-field range clauses. Spotlight can narrow the candidate set on macOS. Every candidate goes through the same scope policy. Windows uses direct discovery until a Windows Search adapter is qualified. There is no ranking across providers.

A blocking broker admits one operation per process and uses a profile lock for index operations. The native provider owns no-follow traversal, verified source handles, recursive events and Spotlight. The broker reuses the existing document providers and image helper. The renderer handles input, query history, annotations and pages. Indexing is user-initiated, with cancellation through Search. Automatic background scheduling remains out of scope for this implementation.

## Durability and recovery

The filesystem and user annotations remain authoritative. Only disposable observations go into this catalog. Each scope has two generation slots in the local cache. SQLite stores stamps and the publication checkpoint. Tantivy stores the relative path, numeric facts and search terms. The two stores share a nonce. During refresh, a temporary table records observed paths. Only changed stamps require extraction and replacement. Missing keys produce deletes. Incomplete extraction is retried on refresh.

This replaces the proposed durable outbox for disposable search observations. No source document or durable user edit depends on replaying that queue. A writer commits Tantivy before committing the SQLite transaction. A crash in the gap produces a nonce mismatch, which prevents reads. Refresh recovers by rebuilding from a new authorized scan. A full build writes the inactive generation and publishes its pointer by atomic replacement. Cancelled builds can leave a disposable inactive slot. The next build reuses it. Per-folder removal clears both slots.

## Consequences

A recursive watcher signals possible staleness. Flaky or dropped notifications cannot establish freshness. Refresh walks the entire scope, including when only one file changed. This trades update latency for straightforward reconciliation. The [measurements](../PHASE17_VALIDATION.md) justify exploring a bounded queue of changed paths with full reconciliation after overflow or missed events. Additional qualification should include power loss, corrupt segments, simultaneous launches and physical provider tests.
