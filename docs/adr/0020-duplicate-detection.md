# ADR 0020 — Verify duplicate content independently of the digest

Accepted 2026-12-14. Extends [folder-scoped search](0019-scoped-search.md) and [journaled operations](0006-native-paths-and-operation-journal.md).

## Decision

Use the existing no-follow traversal and verified file handles. The application owns grouping, rules and stream comparison behind the Source interface. The desktop broker holds one in-memory scan and admits one blocking operation at a time. The renderer receives a pair of relative paths and metadata at a time. The authorized browse snapshot and window determine the root.

Use BLAKE3 1.8.9 (Apache-2.0 option) for both partial and full fingerprints. Compare bytes inside each full-digest bucket and partition it into independent equivalence classes. The forced-collision fixture covers two real pairs plus a singleton in one bucket. Partition names by content class and native identity to avoid presenting an exact copy or another name for one object as conflicting contents.

The native image helper decodes original data. The platform adapter uses the already pinned png library for bounded raster output. The application computes a 64-bit difference hash. A BK-tree enumerates direct pairs within the selected Hamming radius, followed by a mean-color test. This limits transitive false matches. It does not prove correspondence. Only exact groups can generate a Trash proposal.

## Consequences

A second full comparison at confirmation adds I/O. It checks both current files against one another and the saved content digest, including the case where both were rewritten identically. The journaled operation checks its plan immediately afterwards. Native Trash remains a path-based call with a small race against concurrent external changes. No permanent fallback, automatic selection execution or recovery replay is provided.

History stores summaries only. Restarting or replacing the scan requires reading the folder again. One scan, bounded image output and explicit corpus limits keep memory finite. Further scaling calls for a disk-backed grouping strategy and native measurements on removable media.
