# ADR 0011: Central resource-aware background execution

Status: accepted for the user-requested Phase 04 background job system.

The foundation admission primitive does not execute tasks, and the standalone directory engine has an isolated pool. Future thumbnails, indexing and disk analysis must share budgets instead of independently flooding storage.

Use one application-layer `JobManager` injected by the desktop composition root. Standard-library threads, mutexes, a condition variable and a bounded event ring suffice; no new dependencies are needed. One fixed pool acquires all required resource-class permits atomically and reserves declared working memory. Workloads use bounded steps, cancellation tokens and optional cooperative pause. Strict interactive priority and a reserved admission slot protect foreground requests. The Rust domain remains free of OS, Tauri and serialization dependencies.

Dependencies may refer only to existing jobs, guaranteeing an acyclic graph. Retained history and outstanding work have separate hard count limits. Explicit forgetting applies backpressure instead of silently dropping outcomes. Lifecycle polling includes atomic recovery snapshots and removal events. Retries are opt-in for safe workloads and only apply to typed transient failures.

Rejected alternatives: a pool per feature (uncoordinated contention); unbounded channels (unbounded memory); forceful thread cancellation (unsafe partial effects); automatic retry of all operations (can repeat mutations). This executor does not claim to implement durable operation journals or to limit allocations made by arbitrary task code.

The desktop directory engine uses the shared manager. Standalone probe construction remains supported to preserve earlier benchmark comparability. Native platform calls stay in providers. See [contracts, limits and lifecycle](../BACKGROUND_JOBS.md).
