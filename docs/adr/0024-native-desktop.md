# ADR 0024 · Native desktop handoff

## Decision

Keep the OS in charge of file associations, launch policy, permissions, indexing and removable media. The local Tauri window selects one entry from its own live browse snapshot. Rust re-resolves the parent and leaf and compares native IDs, residency, kind, modification time, size and application classification. The platform crate owns the Objective-C and Windows calls. A native confirmation, with Cancel or No as the default, precedes every external open. Repeat the association and identity checks after the prompt. The adapter cannot prevent a concurrent path or association substitution after the final check.

Shell icons are optional. Request one per opened details dialog. The file grid keeps the bounded thumbnail queue and isolated type-icon renderer. Cap concurrent native item calls at three, including blocked workers. Dispatch AppKit drawing, alerts and Quick Look to the main loop after checking filesystem metadata on workers. Windows COM and WinRT initialization stays on the worker that uses it. Use a native Quick Look view for supported macOS documents. On Windows, check for an IPreviewHandler registration and hand selection to Explorer. Loading third-party COM handlers in the desktop process would give them access to private application state.

Use mount notifications to wake the existing snapshot monitor. Treat the snapshot as authoritative and retain polling for missed events, network drives and registration failure. Restrict native search to name and extension candidates. Independently check scope, exclusions, metadata and query filters. Continue using the local index or direct traversal for other work.

## Drag and drop evaluation

Tauri can deliver incoming path lists, while AppKit file promises and Windows OLE virtual items can require deferred data transfer. A dropped path alone carries no application snapshot, stable identity, conflict decision or download consent. A shell-reported move can also cause source removal outside the operation journal. Disable Tauri file-drop handling on every window. Filter external drag events before they reach renderer controls. Retain same-window tab, favorite and column reordering. No drop opens a file, extracts content or authorizes writes.

For a future copy-only implementation, register incoming items in the host, expire references with the window and reject promises, unavailable cloud items, links and unbounded lists initially. Revalidate at review and execution through the same operation planner. Test cancellation, cross-volume drops, overwrite review, source changes, promised files and elevated Explorer before exposing move or an outbound drag source.

## System ownership

No shell replacement, association registration, registry edits, Finder extensions, simulated keystrokes, privilege elevation or privacy-setting changes. The app honors the user's default viewer. OS handlers and external applications have their own permission and network policies.
