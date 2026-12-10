# Phase 05 validation — database and cache architecture

Date: 2026-12-06. Host: macOS ARM64. Scope authorized: local SQLite persistence,
15 versioned record collections, migration/backup/recovery and four bounded cache tiers.
No subsequent phase was started.

## Acceptance and safety

- Domain-owned persistence port; infrastructure-only SQLite adapter; desktop bounded owner worker.
- Schema v1 plus v2 indexes, checksummed migration ledger, incompatible schema rejection.
- Insert-only creation, revision compare-and-swap updates/deletes, prepared statements,
  bounded atomic batches, WAL/FULL synchronization, integrity checks and explicit checkpoint.
- Consistent backup and recovery into a new file; original damaged user data preserved.
- Memory metadata, memory thumbnails, persistent thumbnails and directory snapshots:
  LRU, quotas, TTL, fingerprint validation, invalidation, cleanup and statistics.
- Disk cache exclusive ownership, checksum verification and corrupt-cache quarantine.
- No cache-dependent destructive API; filesystem remains the authority.

## Verification

See the test suite in `crates/infrastructure/tests/persistence.rs` and migration unit tests.
Coverage includes all collections across restarts, Unix and Windows native path round trips,
transaction rollback, stale revision conflicts, concurrent writers, WAL backup recovery,
future/tampered schema rejection, v1 upgrade and failed DDL rollback, LRU/TTL/byte limits,
cache restart/promotion/invalidation, payload corruption and whole-cache recovery,
exclusive ownership and storage-worker recovery after a panicking request.

| Check                                          | Result                                                                                             |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Rust workspace tests                           | 66 passed; includes 12 persistence/cache integration tests and migration upgrade/rollback coverage |
| Rust formatting                                | Passed                                                                                             |
| Clippy, workspace/all targets, warnings denied | Passed                                                                                             |
| TypeScript / ESLint / Prettier                 | Passed                                                                                             |
| Frontend unit tests                            | 5 passed                                                                                           |
| Contract generation and dependency boundaries  | Passed                                                                                             |
| Chromium + WebKit E2E                          | 2 passed (local server required execution outside sandbox)                                         |
| Production desktop build                       | Passed, macOS ARM64                                                                                |
| Native desktop smoke                           | Passed: renderer and storage ready, exit 0, 1,145 ms                                               |

Native evidence: [phase05-native-smoke.json](benchmarks/phase05-native-smoke.json).
All destructive/corruption/recovery tests use isolated temporary directories.

## Benchmark

Run `pnpm storage:bench`. It uses isolated temporary databases and emits JSON; measured
output is [phase05-storage.json](benchmarks/phase05-storage.json). This is a single local
release-mode sample, not a cross-machine latency guarantee. Database workload: 10,000
records in 500-record batches, 10,000 point reads and 500-row keyset pages. Cache workloads:
100,000 requests cycling over 1,000 keys, an undersized 100-entry churn cache, and disk hits
after reopening the persistent thumbnail cache. Synthetic hit rates describe those access
patterns, not observed production use.

| Final release-mode measurement        | Result              |
| ------------------------------------- | ------------------- |
| 10,000 writes, 500-record batches     | 23.29 ms            |
| Batch p50 / p95                       | 1.05 / 1.49 ms      |
| 10,000 point reads                    | 22.45 ms            |
| 10,000 rows through keyset pagination | 2.69 ms             |
| 100,000 memory-cache requests         | 14.97 ms, 99% hits  |
| Warm-cache accounted residency        | 530,000 bytes       |
| Undersized churn workload             | 0% hits             |
| 100 persistent thumbnail writes       | 32.72 ms            |
| 1,000 disk-cache reads after reopen   | 75.77 ms, 100% hits |

## Remaining limits and next steps

- Windows native behavior is unverified locally. The existing Windows CI matrix runs all
  Rust tests and now also records the persistence/cache benchmark.
- Feature payloads are bounded versioned JSON; most feature-specific validation belongs to
  future application services. Ratings additionally have a database range/type constraint.
- This is storage infrastructure. Preferences/workspace UI, thumbnail decoding, watcher
  invalidation, Tantivy projection, scan/history producers and mutation recovery are separate
  features. The in-memory Phase 04 scheduler does not replay jobs from this database.
- Backups/quarantines are retained, not automatically rotated; encryption and recovery UI
  are not supplied. No power-loss hardware, disk-full injection, network filesystem or
  Windows runtime qualification was performed.
- Disk quotas count live data plus an accounting allowance; database pages and retained
  evidence add overhead. Consumers retaining Arc payloads also consume memory beyond cache
  residency. Submitted worker operations must be bounded/cooperative for prompt shutdown.
- Next: connect authorized feature services through RecordStore and CacheManager, with
  fresh filesystem identity checks and explicit invalidation. Do not begin another phase
  without instruction.
