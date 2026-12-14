# ADR 0023 · Mounted and OS-managed storage

## Decision

Extend the application’s synchronous `FilesystemProvider` with location capabilities, managed roots and explicit single-item download. Keep native paths and directory snapshots as the identity boundary. Continue using separate operation, search, watch, preview and space ports for their specialized behavior. The default provider can list and inspect. A new backend must declare additional capabilities, supply identity and implement the relevant ports. A backend without native paths will also need an opaque locator and content broker before it can participate in desktop file transactions.

The operating system owns connections, authentication, account setup, synchronization, caching and eviction. A registered sync root is a shortcut into the mounted namespace. Including it in physical capacity totals could count the same volume twice. Report local availability and the mounted volume’s available bytes independently of account quota. Treat capability flags as support hints. Enforce permissions and revalidate identity when using a file.

## Content boundary

Metadata is sufficient for browsing. Suppress background content work on cloud-only, uncertain and syncing entries. Recheck before opening a verified source, including nested copies. On macOS set the process policy to deny implicit materialization before starting the app. Only a dedicated thread serving the confirmed file enables it. On Windows query Cloud Files attributes, reject unrecognized reparse points for content and use no-recall handles. The explicit operation uses Cloud Files hydration. A file that changes while waiting requires a refresh.

Confirmation is a gesture in the trusted local renderer, like the existing file-operation confirmations. The native host refuses an unconfirmed request, an expired snapshot, another window’s selection, a mismatched ordinal, a non-placeholder or a changed source. No raw download path or persistent grant crosses IPC. A compromised renderer could assert confirmation. A native secure prompt would add protection against that threat. Provider behavior and concurrent changes outside the app remain trust boundaries.

## Responsiveness

Use Tokio timers around bounded blocking tasks, including discovery and pre-scan metadata. The worker retains its permit until the OS call returns. Cooperative cancellation prevents further work at checkpoints. An OS timeout cannot guarantee rollback. Never replay a timed-out mutation or download. In-memory paging has its own admission limit. Watcher hints trigger fresh snapshots after a change. The engine rejects roots that disappear or change identity during enumeration.

See the [validation report](../PHASE21_VALIDATION.md) for limits, evidence and outstanding qualification.
