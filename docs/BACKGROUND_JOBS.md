# Background job management

> [Phase 29 · SA-23](PHASE29_VALIDATION.md#sa-23--shutdown-protection) Quit checks all retained nonterminal jobs, including paused jobs. The scheduler closes admission under its submission lock only if every job is terminal. Explicit cancellation uses the existing shutdown request and joins workers off the event loop.

Phase 04 implements a central Rust executor in `explorer-application::jobs`, owned by the desktop composition root. This replaces the original Phase 04 preview scope. Phase 29 SA-20 and SA-21 extend the task interface and scheduler.

## Scope and acceptance

The implementation covers identifiers, priorities, states, progress, cancellation tokens, cooperative pause/resume, bounded retries, typed failures, dependencies, bounded admission, backpressure, resource reservations, a fixed worker pool, deduplication and lifecycle events. All twelve kinds are supported by `JobSpec` and `JobTask`: directory scanning, thumbnails, previews, metadata extraction, copy, move, delete, hashing, indexing, disk usage, duplicate detection and archive extraction.

The desktop runs directory enumeration, disk usage scans, previews and thumbnail decoders through the executor. Other services have their own execution paths. A job kind alone never authorizes a filesystem mutation.

Affected modules: application jobs and filesystem integration, Rust/TypeScript contracts, desktop composition/IPC/permissions, scheduler tests/benchmarks and CI. Acceptance requires concurrent execution, prioritization, saturation, cancellation, pause/resume, retry exhaustion, dependency failures, panic recovery, bounded event/history retention, resource contention and cooperative shutdown to pass. Native Windows execution remains a separate qualification gate.

## Scheduling and resources

Four named worker threads execute trusted `JobTask::step` implementations outside scheduler locks. A task returns `Complete`, `Yield` or a typed error. Yield retains its state but releases all execution permits, goes to the back of its priority group, and lets other work run. The legacy admission benchmark remains independent; it is no longer the desktop execution system.

Priority order is Interactive, High, Normal, Background, with FIFO ordering within a priority. One outstanding-job admission slot is reserved for interactive work. Interactive work is selected before background work when its resource requirements fit. Running steps are not preempted; tasks must yield and check cancellation during lengthy work. Continuous interactive traffic can delay lower-priority work.

Default limits:

| Limit                                                       | Default |
| ----------------------------------------------------------- | ------: |
| Worker threads                                              |       4 |
| Outstanding jobs, including running/paused/waiting/retrying |     128 |
| Retained job records                                        |     512 |
| Retained lifecycle/progress events                          |   1,024 |
| Concurrent declared working memory                          | 256 MiB |
| CPU-intensive slots                                         |       2 |
| Disk I/O-intensive slots                                    |       2 |
| Memory-intensive slots                                      |       1 |
| Network-intensive slots                                     |       2 |
| Interactive slots                                           |       4 |

A task declares all required classes and working memory. All permits are acquired together, so there is no partial-acquisition deadlock. Thumbnail jobs always require CPU and disk; search indexing and disk usage always require disk, even if a caller omits those classes. Thus those workloads cannot independently saturate the disk without sharing limits. Interactive tasks also acquire the interactive class. Additional classes are allowed. CPU and disk defaults also apply to hashing, duplicate detection and archives.

Memory reservations are cooperative admission accounting, not an allocator sandbox or a process RSS ceiling. Captured inputs and paused task state must stay small; tasks must include their working set in the reservation. Resource slots bound concurrency, not bytes/sec. There is no automatic OS-pressure adaptation in this phase.

Submission is nonblocking. Saturation returns `AppError::Busy`; producers must defer or coalesce, rather than spin or accumulate an unbounded external queue. Terminal history requires explicit removal by default. When history is full, the scheduler can remove the oldest submitted eligible terminal job. Only previews, thumbnails and debug or smoke simulations opt in on the desktop. Active jobs and prerequisites of unfinished or incoming jobs are protected. If no record qualifies, admission still returns Busy. Each removal generates an ordered event before admission. Replacing a storage scan releases the previous terminal record while preserving saved scan history. The directory engine acknowledges and forgets its earlier completed job records when admitting a later scan; removal events keep the UI synchronized. Forgotten jobs cannot be dependencies of new work; forgetting is rejected while an unfinished dependent still needs the record. Dependencies must refer to existing IDs, which makes cycles impossible. Failed/cancelled prerequisites fail dependent jobs without running them.

Deduplication uses `(kind, opaque caller-scoped key)` among outstanding jobs. The first job's specification and priority win. Callers must include resource identity, parameters and revision in their key and must not use private paths as display strings. Terminal jobs do not suppress later submissions. IDs are unique within the process and not durable across application restarts.

## Per-volume scheduling

SA-21 limits each participating volume to one running job step. Directory and storage scans use the root metadata. Preview and thumbnail requests use the root identity for the requesting window and snapshot. All missing identities share one fallback slot. The scheduler never accepts volume identifiers from the task control API. A volume key is independent of file authorization and never appears in the job feed.

Workers call `JobContext::try_volume` after looking up identity and before opening a directory stream or decoding a file. On contention they immediately return `Step::Yield`. The scheduler remembers the key, releases the other permits and waits for a dispatch that fits all limits. The next step revalidates its input. A changed key cannot silently rebind the job. The worker releases ownership on every step return, including yield, retry, failure, cancellation and panic. Running cancellation retains the reservation until the step returns.

This limit applies to scheduled steps. Initial metadata probes may overlap, and the storage scan can run up to four scoped readers inside one step. Other services and independent volumes on a shared physical disk can still compete for I/O. An OS call can delay the next cooperative checkpoint.

## Control and failure semantics

Cancellation is cooperative. Queued/paused/retry-waiting jobs become Cancelled immediately; running jobs become Cancelling and their token is signalled. They become Cancelled when the step returns. Cancellation takes precedence over a concurrent success result. Progress reports after the signal are rejected. Repeated control requests that leave the state unchanged produce no duplicate event. Shutdown signals the same Cancelling transition for running work. It does not undo already performed effects.

Pause is opt-in. A queued job pauses immediately. A running job enters PauseRequested; its next Yield acknowledges Paused and releases worker/resource permits. A step that completes before yielding succeeds. Resume restores Waiting or RetryWaiting while a prerequisite or a retry delay remains outstanding. A new attempt clears the previous transient error when it starts. Directory scans currently support cancellation but not pause.

Only Transient errors retry, and only when the workload explicitly declares retry safety. Retry count is bounded to ten; exponential delay is capped and uses monotonic time. Retry waiting does not occupy a worker or permits. Progress resets at a new attempt and is monotonic within an attempt. The task owns restart/recovery state. Copy/move/delete/archive jobs are not retry-safe by default. Worker panics become WorkerPanicked, release permits, and do not kill the worker thread. Error codes contain no native paths or arbitrary exception messages.

`request_shutdown` rejects admission, cancels queued work and signals active tokens without joining workers. `shutdown` joins on a lifecycle/caller thread. Desktop requests cancellation at the exit event and joins after its event loop stops. A stuck native OS call or non-cooperative task cannot be forcibly interrupted; shutdown can wait for it. This phase does not claim crash recovery, persisted jobs or rollback.

## Directory engine integration

The desktop constructs `FilesystemEngine::with_job_manager` with the same shared executor used by other workloads. Directory jobs reserve disk and interactive slots plus a conservative scan-memory budget; no additional filesystem worker pool is created on this path. Cancellation is observed while enumerating and while waiting for a bounded batch consumer. Successful scans publish the existing frozen snapshots. Snapshot retention remains separately capped by the engine's 128 MiB budget after execution permits are released; it is not counted as running-job memory.

The standalone `FilesystemEngine::new` constructor retains its original bounded pool for existing probes and Phase 03 benchmarks. Desktop callers must use the injected constructor. Shared manager limits govern execution concurrency on that path; engine snapshot/admission limits still constrain retained enumeration work. Managed reads check for an intermediate progress update every 64 entries, at least 250 ms apart. Successful completion publishes the final count.

## Task manager UI contract

Rust DTOs in `explorer-contracts::jobs` generate TypeScript, JSON Schema and a CSP-safe validator. Phase 29 SA-20 connects the desktop commands to Task Activity and the status bar panel.

- `task_manager_status({request: {version: 1, requestId, afterSequence}})` returns `{version, latestSequence, resyncRequired, jobs, events}`.
- `task_manager_control({request: {version: 1, requestId, jobId, action}})` supports Cancel, Pause, Resume and Forget.
- `JobView` includes ID, kind, priority, state, completed/total, attempt, typed error, pause capability and optional source and destination names. Unknown totals are null. IDs, sequence counters and progress quantities are decimal strings to preserve 64-bit values in JavaScript.
- Events carry sequence, a full job snapshot and a `removed` flag. Events are bounded and lossy; history loss, an invalid future cursor, or cursor zero produces an atomic authoritative snapshot with `resyncRequired: true` and no events.
- On resync, replace the local task collection. Otherwise, apply events in order; remove records for tombstones and replace records for other events. Advance the cursor to latestSequence. Poll with one outstanding request (for example every 250 ms while visible); stop polling when hidden. After an app restart request cursor zero.
- Local main and workspace windows share the scheduler. The host checks window labels, version, request ID and decimal job ID. Control requests cannot supply paths or create a job. The two task views expose Pause, Resume and Cancel when supported. Forget remains a separate retention operation.
- A job can publish a display name when it knows the input or output. The host omits unsafe or invalid names and bounds labels to 96 Unicode scalar values. Only the final component crosses the task feed. Directory and storage scans supply their source at submission. Decoders supply it after resolving a snapshot. No current desktop producer supplies a destination.
- Active jobs are listed before retained terminal jobs. Search and status filters apply across pages. The footer panel shows the first four jobs. Missing or invalid events force a snapshot refresh. Until it succeeds the last rows remain visible with actions disabled.

The default response is bounded by 512 records or 1,024 events. Slow UI consumers do not block workers. No native paths or workload payloads are exposed. Forgetting is itself an event so other consumers remove stale rows.

## Verification strategy and limits

Rust tests use synchronization gates and deadlines for deterministic concurrency assertions. They cover every category, priorities and reserved admission, deduplication, CPU/disk/memory limits, independent network work, progress validation, retries, pause acknowledgement, cancelled dependencies, panic recovery, event overflow/resync/removal, directory integration and shutdown. Generated-contract frontend tests reject invalid states and numeric IDs. Existing renderer E2E verifies the shell remains usable. The job benchmark measures submit, execute, observe and forget overhead. A second case exercises volume reservation and terminal record replacement with a full history. Both cases exclude actual decoding and file I/O.

See [Phase 04 validation](PHASE04_VALIDATION.md) for actual results and [ADR 0011](adr/0011-central-background-jobs.md) for the design decision.
