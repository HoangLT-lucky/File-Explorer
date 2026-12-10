# ADR 0012: Local SQLite persistence and bounded disposable caches

Status: accepted for Phase 05 (2026-12-06).

The core currently uses dedicated blocking workers, not an async database runtime. Use
rusqlite 0.38.0 with bundled SQLite instead of the proposed SQLx adapter. This avoids a
second executor and keeps transaction lifetimes explicit. The domain owns `RecordStore`,
`Record`, `Mutation`, and `Collection`; only infrastructure imports SQLite or hashing.
A future SQLx adapter can implement the same port. Bundling makes STRICT tables and JSON
constraints consistent across supported platforms; native Windows qualification remains required.

A single serialized durable connection uses WAL, FULL synchronous commits, foreign keys,
a two-second busy timeout, and 32 cached prepared statements. The desktop starts one
64-slot storage worker. Initialization, submitted operations, cleanup and final checkpoint
run there. Admission is nonblocking and returns Busy when full. Reply receivers must be
awaited on blocking workers, never the renderer/UI thread. Worker drop drains accepted
requests and joins; callers must bound work submitted in a request.

All 15 collections have distinct STRICT tables with versioned, bounded JSON payloads and
lossless optional native paths. This is an extensible persistence foundation, not a completed
search engine, operation recovery protocol, thumbnail generator or preferences UI. Revision
compare-and-swap and atomic batches prevent lost updates. Payload-specific feature semantics
belong to future application services; ratings already enforce integer values 0 through 5.

Memory metadata, thumbnail and directory snapshots use entry/byte limits, TTL and LRU.
Persistent thumbnails use a separate SQLite BLOB cache rather than loose files: atomic
writes and cleanup require no untrusted filename handling. The disk cache has an OS file
lock for exclusive ownership, SHA-256 payload checks, a separately versioned schema and
corruption quarantine. Quarantine files are retained for diagnosis and require explicit
maintenance; they are not included in the live-cache quota.

Filesystem state remains authoritative. Every cache lookup requires a caller-supplied
source/producer fingerprint and checks TTL. Watcher events must invalidate the affected
path and parent snapshot; overflow/disconnection requires broader invalidation. No cache
record or historical database observation authorizes a delete, move or overwrite. Such
operations must use fresh native inspection and identity checks at execution time.
