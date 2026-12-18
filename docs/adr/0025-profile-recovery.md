# ADR 0025 · Recover local state without replaying file operations

Accepted for implementation on 2026-12-18. Release qualification remains open.

## Decision

One storage thread owns the profile lock, the unclean-exit marker, durable SQLite connection and disposable thumbnail cache. The operation journal stays separate because it must survive restoration of an older workspace. Search generations stay disposable and require the original folder and policy to rebuild.

Use the [SQLite backup API](https://www.sqlite.org/backup.html) after draining work and checkpointing. Verify the temporary copy, switch it to DELETE journal mode, sync it and publish it in the same directory. A corrupt primary can be recovered from this snapshot into a fresh numbered database. Check the schema and migration history before publishing a four-byte generation number. Preserve the original and never derive a filename from renderer or journal text.

Give the user evidence for manual reconciliation. The journal can describe a committed phase immediately before a crash but cannot establish that today's source, target or scratch file is safe to modify. Keep failed transfers and backups available for inspection. Never retry a mutation as part of startup.

## Consequences

Restoration can lose changes since the last successful snapshot. Extra disk space and shutdown I/O are required. A missing or unusable backup without a healthy primary requires offline intervention. A second instance cannot own the same profile. Snapshot integrity checks detect structural damage and do not authenticate a database against a malicious local account. File sync and atomic replacement alone do not establish power-loss durability across filesystems.
