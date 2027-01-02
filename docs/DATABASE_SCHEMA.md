# Database and cache architecture — Phase 05

> [Phase 29 · SA-29](PHASE29_VALIDATION.md#sa-29--system-activity-settings) Profile version 3 is unchanged. The `activity.retention.v1` key in `user_preferences` stores a count of 100, 250 or 500. Missing or malformed values use 500. The worker compares the expected value under an immediate transaction before updating the preference and pruning. Future appends use the saved limit.

> [Phase 29 · SA-28](PHASE29_VALIDATION.md#sa-28--history-and-audit-log) Profile version 3 adds the strict `activity_history` table with an integer primary key and JSON payload of at most 512 bytes. Each insert and pruning to the last 500 IDs share an immediate transaction. The original migration checksums are unchanged. An upgrade saves a pre-migration copy. Recovery accepts a version 2 or 3 snapshot and migrates the restored copy before publishing it. Earlier builds reject version 3.

> [Phase 29 · SA-22](PHASE29_VALIDATION.md#sa-22--file-operation-integrity) The [operation status query](../crates/infrastructure/src/journal/status.sql) groups existing events by operation and item. It keeps the last substantive phase when a later error is recorded. The journal adds a quarantined event after moving the source aside and distinguishes uncertain Trash outcomes. Operation IDs cannot start a second batch. No tables, migration or stored checksums were added.

> [Phase 28.17](PHASE28_VALIDATION.md) Migration uses the existing operation journal. The checking published copy phase remains incomplete until verification finishes. Removal is a separate journal transaction. Checksums and removal tokens stay in memory and are never restored on restart.

> [Phase 28.15](PHASE28_VALIDATION.md) StorageScanHistory keeps the latest 100 summaries across all folders. New JSON summaries can include `rootIdentity`, `volumeTotal` and `volumeAvailable`. Legacy summaries remain readable. Growth is derived on demand without a schema migration.

> [Phase 28.7](PHASE28_VALIDATION.md) reuses the events schema. Cleanup History groups by operation and item, including older single-item cleanup records. The latest 100 entries include cleanup and recovery attempts. A recorded handoff without a terminal result requires checking both locations.

> [Phase 28.1](PHASE28_VALIDATION.md) adds a separate in-memory SQLite index. The dirs table keys complete listings by native path, volume/file identity and modification timestamp. Entries retain native child names, identities and nullable logical and allocated sizes. Each directory entry remains distinct, including hard links. IDs and sizes use fixed-width big-endian blobs. Windows path units use little-endian UTF-16. The profile, operation journal and search schemas are unchanged.

> [Phase 24](PHASE24_VALIDATION.md) · The disposable search policy advances to version 2 with NameTrigrams replacing Name. A previous generation is incompatible. An authorized refresh builds a new generation using the existing publication and recovery protocol. The profile database and journal are unchanged.

> [Phase 23](PHASE23_VALIDATION.md) · Schema version 2 is unchanged. The profile uses profile.lock and an unclean marker. A successful final checkpoint publishes last-good.sqlite3. Recovery preserves the original state.sqlite3 and sidecars, creates state-N.sqlite3 and atomically selects it via state.current, a little-endian u32. The operation journal stays separate. Preserve the full directory during offline repair.

> [Phase 21](PHASE21_VALIDATION.md) adds no tables or migrations. Snapshot capabilities, residency and confirmation are transient. Existing navigation history can retain mounted and cloud paths.

> [Phase 20](PHASE20_VALIDATION.md) adds no database tables or migrations. The webview stores numeric archive limits locally. The native catalog is ephemeral. Archive output has no journal replay or undo.

> [Phase 19](PHASE19_VALIDATION.md) reuses the operation journal. Transactions prefixed with `cleanup-` record one file each. The history view joins the initial path and latest phase for 100 attempts. Existing retention applies. Scans, plans and hashes stay in native memory. The existing `storage:excluded` setting supplies exclusions.

> [Phase 18](PHASE18_VALIDATION.md) stores options and 20 summary strings under `duplicates.options` and `duplicates.history` in local webview storage. The current report lives in memory. Trash uses the existing operation journal.

> Phase 17 uses a separate disposable SQLite catalog per search generation under the profile cache. `stamps(path, stamp)` tracks relative identities and observations. `checkpoint(policy, nonce, updated, skipped, entries)` pairs the schema and policy version with Tantivy commit metadata. [Publication and recovery](adr/0019-scoped-search.md).

> [Phase 16](PHASE16_VALIDATION.md) · StorageScanHistory keeps its existing SQLite schema and 100-summary retention. Optional allocated bytes, folder count, serialized exclusion policy and category totals extend the JSON payload. Earlier rows load with missing facts. Files and error paths remain in memory.

> [Phase 15](PHASE15_VALIDATION.md) stores local culling data in IndexedDB `explorer.photography` version 1. The `folders` store maps native folder keys to a map of versioned leaf marks and up to 100 named member sets or smart filter rules. No SQL migration. See [ADR 0017](adr/0017-photography.md).

> [Phase 11](PHASE11_VALIDATION.md) · No migration. Monitoring invalidates path-matched file_metadata, thumbnail_metadata and search_index_state rows. Loss of event detail clears derived observations.

> [Phase 10](PHASE10_VALIDATION.md) · The local operations.sqlite3 database uses FULL synchronization. Its events table stores seq, operation, item, phase, recorded Unix time, NUL-separated native path bytes and escaped display locations. The by_item index orders each item by sequence. The final event determines completion or interruption.

> Phase 08 adds no SQL migration. Folder preferences, favorites and recent paths are validated webview-local state (`explorer:folder:*`, `explorer:favorites`, `explorer:recent`), not yet bridged to SQLite collections. Catalog-backed tags/ratings remain unconnected. [Persistence limits](PHASE08_VALIDATION.md).

Phase 06 uses `workspace_layouts` key `main`, payload version 1, for shell layout, tabs and native logical window geometry. Writes use revision-aware updates on the single storage worker. No schema migration is required.

Implemented in `crates/domain/src/storage.rs`, `crates/infrastructure/src/storage/` and
`crates/infrastructure/src/cache.rs`. See [ADR 0012](adr/0012-local-persistence-and-cache.md)
and [validation](PHASE05_VALIDATION.md).

## Durable schema

`state.sqlite3` lives in the desktop's per-user local application data directory. It must
remain on local storage. SQLite schema version 1 creates the following 15 STRICT tables;
version 2 adds `(updated_at,key)` and partial `(path_platform,path)` indexes to each.
`schema_migrations(version,checksum,applied_at)` records SHA-256 migration checksums.
`PRAGMA user_version` is the SQL schema version; payload version is independently stored.

Every collection has this schema:

| Column               | Contract                                                                                                         |
| -------------------- | ---------------------------------------------------------------------------------------------------------------- |
| key                  | Nonempty unique string, at most 1,024 bytes through the port                                                     |
| payload_version      | Currently 1; unsupported versions rejected                                                                       |
| payload              | Valid JSON, maximum 1 MiB; typed feature semantics validated by its consuming service                            |
| path_platform / path | Both absent or platform 1 (Unix bytes), 2 (UTF-16LE Windows code units); maximum 64 KiB; even length for Windows |
| revision             | Positive signed SQLite integer, incremented by the adapter; caller values ignored                                |
| updated_at           | Commit-time Unix seconds, generated by SQLite                                                                    |

| Collection / table                              | Intended payload responsibility                                           |
| ----------------------------------------------- | ------------------------------------------------------------------------- |
| Application settings / application_settings     | Application-level configuration values                                    |
| User preferences / user_preferences             | Per-user appearance and behavior choices                                  |
| Favorites / favorites                           | User-owned favorite location labels and ordering                          |
| Bookmarks / bookmarks                           | Named native locations and optional platform bookmark data                |
| Workspace layouts / workspace_layouts           | Versioned panel, window and tab layout data                               |
| Recent locations / recent_locations             | Last-visited observations and visit counts                                |
| File metadata / file_metadata                   | Disposable observed identity, size, times and extractor generation        |
| Thumbnail metadata / thumbnail_metadata         | Source identity, producer version and derived thumbnail descriptors       |
| Search index state / search_index_state         | Index generation and incremental checkpoints                              |
| Storage scan history / storage_scan_history     | Scope, completeness, timestamps and aggregate scan results                |
| File operation history / file_operation_history | Outcomes and recovery references; never automatic replay permission       |
| Tags / tags                                     | User labels and associations, retained independently of metadata eviction |
| Ratings / ratings                               | JSON `rating` integer constrained to 0–5 and optional association data    |
| Saved searches / saved_searches                 | Saved query definitions and scopes                                        |
| Background job history / background_job_history | Job outcomes, timing and diagnostics                                      |

Paths preserve invalid UTF-8 and unpaired UTF-16 code units. Display strings are never
used to reconstruct identity. Payloads are inert data; SQL table names come exclusively
from the closed Collection enum and all caller values use prepared statement bindings.
JSON layouts and queries must not be evaluated as code. Derived observations and durable
annotations have separate tables; evicting caches never deletes favorites, tags or ratings.

## Transactions, migration and connection lifecycle

`RecordStore` exposes get, keyset-paginated list (maximum 1,000 rows / 16 MiB of accounted record data), and atomic apply
(maximum 1,000 mutations and 16 MiB JSON per batch). Inserts are insert-only; updates and
deletes require the expected revision. Any conflict or validation error rolls back the
entire batch. Table and path indexes support bounded retrieval; consumers must not load
all rows into the frontend.

One mutex-serialized connection uses WAL, FULL synchronization, foreign keys, two-second
busy timeout and a 32-statement cache. The desktop owns it on a dedicated 64-slot worker,
not the UI or async runtime thread. Initialization failure is logged and stops startup.
Shutdown drains accepted work, cleans caches and checkpoints WAL before closing.

Startup performs integrity checking, rejects future schemas, verifies migration history,
and applies pending migrations under one immediate transaction. Existing older databases
receive a consistent SQLite backup before migration. Failed DDL rolls back with the old
version intact. Migration SQL/checksum generation is immutable once shipped; add a new
migration instead of editing prior migrations.

`backup(destination)` creates a new file with SQLite's online backup facility, includes
committed WAL data and checks the resulting database. It refuses existing destinations.
`recover(backup,new_destination)` validates and copies into a new database, then migrates
it normally. It never replaces the damaged original or deletes its WAL. Switching the
application to a recovered file requires an offline maintenance action. Durable corruption
fails closed; durable user data is never silently rebuilt. Backups may contain private
paths and should remain in OS-protected user storage. Backup rotation/encryption and a
recovery UI remain future work; automatic pre-migration backups are intentionally retained.

## Multi-level cache

`CacheManager` contains independent memory metadata, thumbnail and directory-snapshot
caches, plus a persistent `thumbnails.sqlite3` disk cache. A thumbnail memory miss checks
the disk and promotes a hit into memory. Callers supply opaque lossless identity keys and
source fingerprints (file identity, size, modification evidence and producer version).
All returns are disposable observations. They are never mutation authorization.

Each tier supports entry/byte limits, TTL, LRU, explicit invalidation, clear, cleanup and
statistics (hits, misses, hit rate, evictions, invalidations, corruptions, resident entries
and accounted bytes). Defaults are 4,096 entries / 32 MiB / 60 seconds per tier; callers
can supply `CacheConfig` and change tier limits. Changing limits clears existing entries.
Memory accounting includes payload, fingerprint, duplicate key storage and an overhead
allowance. Outstanding Arc references belong to consumers and are outside resident quotas.

Disk schema v1 stores key, fingerprint, payload, SHA-256 digest, accounted bytes, expiry
and access sequence, with an LRU index. The disk cache uses an exclusive OS lock, prepared
statements and atomic SQLite writes. Invalid payload digests are evicted on read. Corrupt
database files detected on open are quarantined with WAL/SHM and recreated; an unknown
future version is refused. Explicit cleanup expires rows, enforces quotas, checkpoints
and incrementally vacuums. Quotas bound live accounted data; SQLite pages/indexes and
quarantine/backup files add disk overhead. Disk TTL granularity is seconds.

The Phase 03 engine retains its existing bounded snapshot lifecycle. These new cache
interfaces are available to metadata/thumbnail/directory producers; watcher integration,
thumbnail decoding, search indexing and job-history producers are not implemented by
this phase. Watcher events must invalidate file and parent-directory keys, and event loss
must clear affected tiers. Destructive operations must independently inspect the current
filesystem and revalidate native identity immediately before acting.

## Phase 09 — Tabs, windows and workspaces

WorkspaceLayouts stores session-manifest and session-<window label> records in one transaction. Legacy main records remain readable. Closed window records are removed with the manifest update. See [validation and limits](PHASE09_VALIDATION.md).

Named layouts live in the local IndexedDB database `explorer.named-layouts` (version 1). The `layouts` store uses the layout name as its key. A read-write transaction checks uniqueness and the 20-layout limit before inserting. The first open imports valid `explorer.named-layouts.v1` data from localStorage and removes that key only after the upgrade commits.
