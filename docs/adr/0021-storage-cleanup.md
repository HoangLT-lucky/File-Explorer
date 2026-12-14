# ADR 0021 — Separate storage recommendations from Trash authorization

Accepted 2026-12-14. Extends [duplicate detection](0020-duplicate-detection.md) and [file operations](0006-native-paths-and-operation-journal.md).

## Decision

Keep broad disk accounting metadata-only. Run content comparisons only when the user requests a cleanup scan of one folder. Reuse the window-owned browse snapshot, bounded native traversal, duplicate comparison service and cancellation channel. The Rust application assigns overlapping categories and retention rules. The desktop service owns the scan and an expiring selection. The renderer receives bounded pages and can propose indices only.

Retain one member of every exact group across all filters. Prefer a regular copy over a temporary, log or cache copy. Never move directories through cleanup. An apparently empty directory could gain contents after a check. Caches may store offline work. Files without a verified keeper require a separate caution acknowledgment.

A plan includes a sample of every selected stream. Capture a full BLAKE3 digest for each unique file and reuse the verified digest for exact copies. Consume the plan once on confirmation. Check all selected metadata and keeper metadata before the first move. Revalidate contents inside each journaled Trash operation. Stop at the first failure.

## Consequences

A plan can involve several full reads of large files. A batch is sequential and can partially succeed. The existing local journal provides per-file history without a database migration. Recovery never repeats a move. Unavailable Trash results in a stop. The native path-based call still has a short race window. See [validation and limitations](../PHASE19_VALIDATION.md).
