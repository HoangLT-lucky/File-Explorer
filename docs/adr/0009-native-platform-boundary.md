# ADR 0009 — Native platform boundary

Status: accepted for Phase 02 implementation, with native Windows qualification pending.

## Context and decision

The user's Phase 02 instruction replaces the original roadmap's read-only browsing scope with a platform abstraction layer. Browsing, filesystem IPC, operation planning, preview engines and worker orchestration are not implemented by this phase. They require separately authorized work.

Platform values live in `explorer-domain`; synchronous, capability-specific ports and redacted errors live in `explorer-application`. The new `explorer-platform` crate has a concrete responsibility: implement those ports with Foundation/AppKit on macOS and Win32/COM on Windows. It also supplies a deterministic in-memory provider. Tauri composes the native provider without exposing a generic platform command to JavaScript.

Use `objc2` 0.6.5, Foundation/AppKit bindings 0.3.2, `libc` 0.2.191 and `windows` 0.101.0 behind target-specific dependencies. `unicode-normalization` 0.1.26 provides optional NFC search projection, never path identity. Native dependencies use permissive MIT/Apache-2.0 or MIT-compatible licensing; inspect resolved transitive notices before distribution. No shell/clipboard plugin, general filesystem plugin, process spawning dependency or serialization dependency is added to the domain.

## Safety and threading

Only the platform crate permits unsafe source. Each block documents its pointer, ownership and lifetime assumptions; `unsafe_op_in_unsafe_fn` and Clippy's undocumented-unsafe-block lint are denied. Inner crates retain `unsafe_code = forbid`. Native handles, Objective-C objects and COM interfaces never cross the port boundary. Windows resources use RAII and thread-local COM guards.

Ports are synchronous. Filesystem/volume/shell work must be admitted to bounded workers when application services consume them; cancelling a queued request cannot interrupt a native OS call already in progress. Windows shell workers must allow STA initialization. macOS icon/clipboard calls enforce main-thread affinity. The future desktop coordinator must marshal short native UI operations and move subsequent encoding/work off the UI thread; the current phase does not invoke icon extraction from the production UI. Foundation worker loops should establish autorelease pools. No idle executor is introduced without a workload.

## Consequences

Native path identity remains byte/UTF-16 based. Case sensitivity and filesystem capabilities are queried, with explicit unknown and partial results. Metadata is a snapshot, not authorization or an operation lock. User intent, scoped handles, race revalidation and durable journaling remain application-service responsibilities before exposing mutations through IPC.

Native icons/handlers may call third-party OS extensions. They are not untrusted preview isolation. Native calls may hang on unavailable network storage; bounded admission alone does not provide hard timeouts. Windows Recycle Bin is restricted to fixed volumes with available recycling; the adapter has no permanent-delete fallback. macOS clipboard cut is explicitly unsupported. Qualification limitations are recorded in [the platform guide](../PLATFORM_LAYER.md) and [validation report](../PHASE02_VALIDATION.md).

## References

- [Apple NSWorkspace](https://developer.apple.com/documentation/appkit/nsworkspace)
- [objc2 AppKit NSWorkspace bindings](https://docs.rs/objc2-app-kit/latest/objc2_app_kit/struct.NSWorkspace.html)
- [Microsoft IFileOperation flags](https://learn.microsoft.com/en-us/windows/win32/api/shobjidl_core/nf-shobjidl_core-ifileoperation-setoperationflags)
- [Microsoft volume information](https://learn.microsoft.com/windows/win32/api/fileapi/nf-fileapi-getvolumeinformationw)
