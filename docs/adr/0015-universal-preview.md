# ADR 0015 — Snapshot-scoped file previews

The application owns the PreviewProvider contract. The platform registry maps allowlisted extensions to bounded providers. The desktop broker verifies the window, snapshot, entry and native source handle, admits a cancellable job and exposes a typed result. Preview errors retain the file properties already available from directory metadata.

Only bounded text and cells travel through JSON. For images and PDFs a child emits a validated PNG. For media the webview reads bounded ranges using a short-lived local capability. Both use the same window-scoped scheme with no path argument. The renderer never loads active documents, remote references, external viewers or general-purpose preview plugins.

ImageIO and WIC use separate processes. The signed macOS App Sandbox helper also handles PDF rendering and system libarchive 7Z listings. Windows PDF uses Windows.Data.Pdf in the memory-limited worker. A Windows Job Object limits resources and child creation but gives no filesystem or network confinement guarantee. The Windows implementation requires native security qualification before release. The signed helper must be tested again in the distribution package.

The in-process Rust text, archive and OOXML providers operate on bounded streams on job threads. The existing locked flate2 package handles DEFLATE and GZIP. The platform directly depends on the already locked quick-xml for streaming XML events and crc32fast for member integrity. Parsing a small allowlist of parts sacrifices layout and formula fidelity. This keeps external relationships and code execution out of the preview path. See the [validation record](../PHASE13_VALIDATION.md) for budgets, release limits and license evidence.
