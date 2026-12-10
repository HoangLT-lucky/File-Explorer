# Phase 04 validation

Date: 2026-12-05 (Asia/Ho_Chi_Minh). Scope: the user-requested Background Job Management system, superseding the earlier preview milestone.

## Acceptance evidence

| Requirement                           | Evidence                                                                                                                                               |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Eleven job categories and identifiers | Executable JobTask interface; all-category test; process-wide checked ID allocation                                                                    |
| Priority and bounded admission        | Interactive dispatch before background; reserved interactive slot; saturation returns Busy                                                             |
| Resource limits                       | Shared CPU/disk slots, independently runnable network work, memory admission tests; mandatory disk contention for thumbnails/indexing/disk scans       |
| States and progress                   | Monotonic progress validation, unknown totals, retry reset, cancellation acknowledgement and generated UI enum validation                              |
| Pause/resume                          | Queued pause, running PauseRequested → Yield → Paused, release of worker, resumed completion                                                           |
| Cancellation and shutdown             | Running token observation, queued cancellation without execution, admission rejection after shutdown, directory cancellation, cooperative worker joins |
| Retry/failure handling                | Transient retry success and exhaustion, unsafe retry rejection, panic conversion and subsequent worker reuse                                           |
| Dependencies                          | Waiting for success, failure/cancellation propagation, nonexistent dependency rejection, history protection                                            |
| Deduplication                         | Outstanding matching kind/key returns the same ID without repeated execution                                                                           |
| Bounded events/history                | Event overflow signals resync; atomic snapshots; removal tombstones; history saturation and explicit forgetting                                        |
| Existing workload integration         | Directory scans execute through the shared manager and retain bounded batch/snapshot behavior                                                          |
| UI contract                           | Rust-generated TypeScript/schema/CSP-safe validator; desktop status/control commands restricted to the main window; lossless counters                  |

## Local checks

- Workspace Rust tests passed (the shared-directory integration test was rerun after the final history-cleanup fix): 53 tests (27 application, 1 contracts, 1 desktop, 1 domain, 2 infrastructure, 5 platform unit, 4 native filesystem integration, 12 platform integration).
- TypeScript strict check, ESLint, Prettier, five frontend tests, generated-contract drift and Cargo architecture boundaries passed.
- Workspace Clippy with warnings denied and Rust formatting passed.
- Native macOS production launch/renderer IPC/shutdown smoke test passed: exit code 0, ready handshake observed, 1,228 ms. The sandboxed attempt was blocked by macOS window services; the retry with native desktop access passed.
- Production macOS desktop build passed. Application and contract libraries also passed Windows x64 cross-target Clippy; this is not native Windows execution.
- Chromium and WebKit renderer regression tests: both passed. The first sandboxed attempt could not bind localhost; the rerun with local-server access passed.

## Measured executor overhead

`cargo bench --locked -p explorer-application --bench jobs` ran an optimized submit → execute no-op → observe terminal state → forget loop, four workers, default resource limits, one outstanding job, on this local macOS ARM64 host. Criterion used one second of warmup and 20 samples over approximately two seconds (about 146,000 iterations).

Reported estimate: **14.471 microseconds**, interval **12.167–17.114 microseconds**. Four samples were outliers. This measures scheduler/control overhead, including caller polling; it is not an I/O throughput, UI latency or cold-start measurement. The benchmark continuously forgets history and bounds its event ring; it does not prove an eight-hour RSS plateau. Raw estimates are saved in [benchmark evidence](benchmarks/phase04-jobs.json). Reproduce with `pnpm jobs:bench`. Native CI runs the benchmark smoke mode and full workspace tests.

## Security, architecture and UI review

No new dependency, native filesystem mutation command, raw path, exception text, shell command or arbitrary workload submission is exposed to the renderer. Main-window authorization and request validation precede control. Dependencies are acyclic by construction. UI payloads are bounded by configured history/event capacities; atomic resync handles slow consumers. Integer strings preserve native precision. All task execution stays outside scheduler locks. The domain remains framework-independent.

The existing renderer layout is unchanged. This phase delivers a task-manager contract, not a new screen. Existing browser regressions cover shell usability. Future multi-window task ownership requires an explicit scope model.

## Remaining qualification and debt

Native Windows runtime tests and performance measurements are unverified on this Mac; configured Windows x64/optional ARM64 CI runs the new suite. No persistence, crash recovery or rollback is claimed. Cooperative cancellation cannot interrupt stuck OS calls. Memory budgets constrain declared running working sets, not arbitrary allocations or retained snapshots. Background jobs can be delayed by continuous interactive traffic. Future feature workloads must implement their own safe bounded steps and retry recovery. Directory progress currently reports completion, and pause is unsupported for that workload. No Phase 05 work was started.
