# Testing strategy and validation workflow

> [Phase 28.26](PHASE28_VALIDATION.md#2826--release-validation) Run `pnpm release:dmg "<package directory>"` separately for each Mac architecture. Record timeouts as well as successful runs.

> [Phase 28.25](PHASE28_VALIDATION.md) Run `pnpm cleanup:audit` in a clean native checkout. The required tests use disposable roots. The Windows fixture requires a real directory junction. The journal fixture exits a child process without running database destructors and checks two successive reopens.

> [Phase 28.24](PHASE28_VALIDATION.md) Run `pnpm exec playwright test tests/e2e/unified-workspace.spec.ts --grep "storage visuals" --update-snapshots=none`. Review any diff in the Playwright report before replacing an individual reference. The macOS host runs pixel comparisons. All hosts run geometry, contrast and keyboard assertions.

> [Phase 28.23](PHASE28_VALIDATION.md) Run the workspace tests with isolated fixtures, then the cleanup browser scenarios. The suite varies temporary suffixes, changes permissions, retries stale proposals and simulates unavailable Trash at every position in a three-file batch.

> [Phase 28.22](PHASE28_VALIDATION.md) Exercise full-cache reuse, partial listings and equal-size page boundaries. Scroll through row 128, reveal its file and check compact filenames and actions in Chromium and WebKit.

> [Phase 28.21](PHASE28_VALIDATION.md) Verify incomplete and busy samples, high traffic at the exact threshold, executable name variants, stale confirmations and activity starting during verification. Confirm that inspection remains available, the plan button stays disabled when activity is unknown, and a recheck never triggers cleanup.

> [Phase 28.20](PHASE28_VALIDATION.md) Test disabled defaults, idle and busy deferral, both sides of midnight, lock contention, stale volume identity, invalid exclusions and disable during inventory. Verify one scan per interval, one in-app notification for a low reading and no file operations.

> [Phase 28.19](PHASE28_VALIDATION.md) Exercise vetoes before ranking, unknown allocation, cancellation, protected paths, open files and a changed keeper. Check that paging preserves unique indices and filtering does not authorize Trash. Run the ignored desktop recovery_benchmark separately with disposable files.

> [Phase 28.18](PHASE28_VALIDATION.md) Test local, online-only, pinned, syncing, failed and missing metadata. Check absolute indices after filtering and paging, stale selections, managed roots and refresh. Instrument download, preview, thumbnail and file operation calls. Use synthetic entries and verify ordinary local files cannot request cloud review.

> [Phase 28.17](PHASE28_VALIDATION.md) Use disposable trees to test cancellation during staging and after publication, rejected links, full drives, conflicts, changed contents with restored timestamps, separate approval and restoration. The operations integration fixture simulates a second volume and its own Trash.

> [Phase 28.16](PHASE28_VALIDATION.md) Exercise all three advisor profiles with saved, default and invalid settings. Verify opening Storage leaves missing scan preferences absent. Paste only synthetic Local History lines and verify rejection of unrelated keys and removal of prior values.

> [Phase 28.15](PHASE28_VALIDATION.md) Exercise replaced folders, incomplete observations, changes in coverage, UTC boundaries, exact byte deltas and missing categories. Verify a steady decline supports a conditional estimate and sparse, stale or erratic measurements suppress it.

> [Phase 28.14](PHASE28_VALIDATION.md) uses temporary protected-folder fixtures and keyboard-driven macOS and Windows browser simulations. Check that each tool opens only on request, failed requests offer a retry and recovery guidance contains no action. Do not perform maintenance on the test host.

> [Phase 28.13](PHASE28_VALIDATION.md) checks cross-library ID collisions, empty and linked game manifests, opaque meeting and messaging folders, installer protection, mixed result counts and disabled selection with disposable fixtures.

> [Phase 28.12](PHASE28_VALIDATION.md) uses generated media trees to verify parent-dependent cache names, excluded paths, links, catalog and preset protection, direct plan refusal and offline preview guidance. No real editor catalog is required.

> [Phase 28.11](PHASE28_VALIDATION.md) covers developer directory boundaries with generated fixtures and an indexed listing. Run the desktop cleanup tests and the developer cleanup case in unified-workspace.spec.ts. Verify the protected checkbox, unknown size and missing preview action.

> [Phase 25 test report](release/TEST_REPORT.md) · Reproduction steps, coverage by workflow, Mac installation probes, known UI gaps and Windows [installer validation](../.github/workflows/packages.yml).

> [Phase 24](PHASE24_VALIDATION.md) · Use the release smoke benchmark on a quiet Mac, the two-million-record catalog test, the large filesystem fixture and the independent Playwright profile. See the report for reproduction commands, measured scope and caveats.

> [Phase 23](PHASE23_VALIDATION.md) · Run the four-launch session smoke test, macOS sandbox and isolated full-volume probes, locked workspace tests and recovery browser fixtures. The report lists commands, platform coverage and remaining checks.

> [Phase 22](PHASE22_VALIDATION.md) adds native item, path and keyboard tests, disposable macOS disk image validation and Windows 11 CI checks. Run `pnpm native:validate` on an interactive macOS or Windows 11 client and `pnpm test:e2e -g "Windows actions|macOS actions|external drops"` for the renderer fixtures.

> [Phase 21](PHASE21_VALIDATION.md) covers disconnect, replacement, reconnect, stalled navigation, timeout and consent. Run `pnpm rust:test`, `pnpm check` and `pnpm exec playwright test -g "cloud consent"`.

> [Phase 20](PHASE20_VALIDATION.md) covers hostile archive fixtures, encrypted round trips, stale content, cancellation and conflicts. The native smoke fixture creates an encrypted ZIP, previews text and an image and extracts one file. The CI matrix runs it on macOS and Windows.

> [Phase 19](PHASE19_VALIDATION.md) adds protection, estimation, plan, replay and mutation tests. Run `pnpm rust:test`, `pnpm check`, `pnpm exec playwright test -g "storage cleanup dashboard"` and `pnpm cleanup:bench`. The desktop smoke probe previews a plan without confirming it.

> [Phase 18](PHASE18_VALIDATION.md) adds collision, mutation, disconnection, image similarity and confirmation fixtures. Run `pnpm rust:test`, `pnpm check`, `pnpm exec playwright test -g "duplicate review"` and `pnpm duplicates:bench`.

> Phase 17 adds search parser, recovery, native filesystem, image metadata, watcher and UI tests. Run `pnpm rust:test`, `pnpm check`, `pnpm exec playwright test tests/e2e/sessions.spec.ts` and `pnpm search:bench --quick`. The desktop smoke test checks real search IPC. [Validation details](PHASE17_VALIDATION.md).

> [Phase 16](PHASE16_VALIDATION.md) · Run pnpm usage:bench for the disposable 100k, 1M and 1.25M trees. The desktop smoke probe verifies native scan, paging and history. Browser tests cover comparisons, navigation and reveal requests.

> [Phase 15](PHASE15_VALIDATION.md) adds RAW container fixtures, XMP safety tests, a 2,048-entry photography browser scenario and native metadata and sidecar smoke coverage.

> [Phase 14](PHASE14_VALIDATION.md) adds the image worker regression, viewport tests, browser pointer and keyboard coverage, native overview and tile smoke checks and the macOS `pnpm viewer:bench` benchmark.

> [Phase 13](PHASE13_VALIDATION.md) adds provider and worker regressions, an opt-in native benchmark, renderer component tests, browser navigation tests and native image, text and audio smoke checks.

> [Phase 12](PHASE12_VALIDATION.md) adds worker, source identity and local resource ownership tests plus a large-directory renderer fixture. macOS can also run `pnpm thumbnail:sandbox-probe` and `pnpm thumbnail:bench <directory>`.

> [Phase 11](PHASE11_VALIDATION.md) · Run the platform monitoring integration target, workspace tests and core-explorer browser suite. Physical disconnection remains a manual gate.

> [Phase 10](PHASE10_VALIDATION.md) · Run the platform operations integration target, desktop bridge and infrastructure journal tests with isolated temporary fixtures. The unified workspace browser suite exercises confirmation through a test-only gateway.

> Phase 08 regression: run `node scripts/run.mjs pnpm check`, `pnpm rust:lint`, `pnpm rust:test`, `pnpm rust:fmt`, `node scripts/run.mjs pnpm test:e2e`, and `pnpm fs:bench -- --quick`. Core browser cases are in `tests/e2e/core-explorer.spec.ts`; use the pinned toolchain wrapper. [Evidence and unverified gates](PHASE08_VALIDATION.md).

> Phase 07.3 adds native storage aggregation/exclusion integration tests and `unified-workspace.spec.ts` test-only IPC fixtures. Chromium/WebKit passed 48 checks. Native smoke passed; native screenshot and Windows qualification remain open. See [validation](PHASE073_VALIDATION.md).

Phase 06 tests tab/history bounds, panel resizing, keyboard/context menus, focus restoration, volume failures, durable workspace updates, invalid state and save-before-quit failure recovery. Native smoke now requires frame/interaction/background-job and restored-tab evidence; `pnpm test:e2e` exercises Chromium and WebKit.

> Phase 05 adds persistence/cache integration tests and migration failure tests in explorer-infrastructure. `cargo test --workspace --locked` covers them; `pnpm storage:bench` measures performance. Native smoke now requires both storage and renderer readiness and uses isolated temporary storage. [Evidence](PHASE05_VALIDATION.md).

> Phase 04: [central background jobs and task manager contract](BACKGROUND_JOBS.md) are implemented. See [validation and limits](PHASE04_VALIDATION.md). Jobs are in-memory; no durable job schema or mutation authorization is added.

> Phase 03: the [filesystem engine](FILESYSTEM_ENGINE.md) implements bounded native enumeration and immutable pagination. See [actual performance and validation](PHASE03_VALIDATION.md). No new frontend filesystem IPC is exposed.

> Phase 02 implementation: see [platform interfaces and native behavior](PLATFORM_LAYER.md) and [capability validation and remaining qualification](PHASE02_VALIDATION.md). Native APIs remain behind Rust application ports; no new frontend filesystem IPC is exposed.

> Phase 01 update: the following is the Phase 00 design baseline. See [implemented foundation](FOUNDATION.md), [development workflow](DEVELOPMENT.md) and [current validation evidence](PHASE01_VALIDATION.md) for the executable subset and current status. Historical statements about the absence of code or CI describe Phase 00.

Phase 00 is documentation-only. Rust formatting/lint, TypeScript checking, unit/integration/E2E execution and performance benchmarks are **not applicable yet**, because there is no source, manifest or runnable application. No platform compatibility result is claimed. Document structure and links are checked separately from future runtime tests.

## Test layers and ownership

| Layer                    | Required checks                                                                                                 | Owner module / milestones           |
| ------------------------ | --------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Rust unit/property tests | Path identity, plan invariants, collision policies, accounting, query AST and scheduler transitions             | Domain/application / 01–07          |
| Integration              | Real temporary filesystems, repository transactions, watcher overflow, search replay, native operation adapters | Infrastructure/platform / 02–07     |
| Frontend components      | Focus, selection, virtualized list semantics, error/partial states, keyboard shortcuts                          | Presentation / 02 onward            |
| End-to-end               | Browse → preview → select → plan → move/Trash; restart recovery; native clipboard and drag/drop                 | Desktop / 03–08                     |
| Performance              | Criterion algorithms plus reference-machine end-to-end budgets and concurrency                                  | Application/desktop / 01, 05, 08    |
| Memory                   | Process-tree memory, bounded cache eviction, cancellation cleanup, 8-hour workload soak                         | Scheduler/media / 04, 08            |
| Security                 | IPC fuzzing, path races, XSS, malicious archives, decoder confinement, update tampering                         | Shell/platform/helper / 01–08       |
| Regression               | Every reproducible defect gains a meaningful fixture at the lowest sufficient layer                             | Affected module / all phases        |
| Cross-platform           | Native macOS arm64/x86_64 and Windows 11 x86_64, filesystem/case/path/metadata matrix                           | Platform / 02, 03, 08               |
| Accessibility            | VoiceOver/Narrator, keyboard-only, contrast, reduced motion, text zoom, chart alternatives                      | Presentation / 02–08                |
| Failure recovery         | Process kill at journal boundaries, disk full, corruption, disappearing source, unmount and locked destination  | Operations/persistence / 03, 05, 08 |

No destructive test may target a real user directory. Each fixture root has a generated marker and canonical identity; destructive harnesses refuse roots without it, root directories, home directories and unexpected mounts. Use disposable test accounts/VMs for native Trash/Recycle Bin and OS integration tests. Test race fixtures must remain inside a disposable volume. Test datasets contain synthetic or explicitly licensed samples without private metadata.

## Failure scenarios that block release

1. Copy failure or cancellation preserves source and reports any app-created destination fragment.
2. Cross-volume move interruption never removes an unverified source; restart does not repeat deletion.
3. Destination changes after conflict confirmation invalidate the plan.
4. Symlink/junction replacement cannot redirect a privileged core mutation outside its permitted scope.
5. Watch overflow and offline drives cannot cause false catalog deletions or claim a complete scan.
6. Crash between SQLite commit and Tantivy commit/checkpoint yields eventual correct replay without duplicate logical results.
7. Decoder hangs, malformed dimensions and decompression bombs stay within configured limits; confinement denies outside canaries/network.
8. Failed migration preserves durable state and refuses unsafe writes; derived index rebuild preserves annotations.
9. Keyboard/screen-reader users can resolve a collision and cancel a job; virtualized focus does not disappear.
10. Release packages contain no test driver, debug listener, development keys or unrestricted capability.

## Future CI workflow specification

This is an implementation-ready workflow design, not an active CI file. Phase 01 will add `.github/workflows/validate.yml` once source/build manifests exist. No empty workflow that falsely passes missing tests is installed in Phase 00.

Triggers: pull requests and main-branch pushes; nightly extended fixtures and scheduled dependency review. Concurrency cancels superseded read-only PR builds but never interrupts a release publication. Permissions default to repository contents read; release signing runs separately with protected credentials.

Jobs:

- `rust-policy`: pinned stable Rust + rustfmt/clippy, `cargo fmt --all -- --check`, `cargo clippy --workspace --all-targets --locked -- -D warnings`, `cargo test --workspace --locked`; audit dependency boundaries and denied unsafe use outside adapters.
- `frontend`: pinned Node/package manager with frozen lockfile; `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm exec vitest run`, `pnpm build`; generated IPC drift check. Phase 01 defines these scripts and pins their versions.
- `windows-core`: Windows hosted runner (record actual OS; typically not Windows 11 desktop), install pinned toolchains/WebView2 prerequisites; run workspace tests and build Tauri bundle. Test NTFS paths, long names, ACL denial, locks and reparse fixtures; permission-dependent tests must report skipped reason explicitly and remain required on dedicated runner.
- `windows-11-native`: isolated self-hosted disposable Windows 11 25H2 x64 VM/hardware with interactive session, plus current supported feature release. Run real command/native integration and native-webview E2E, Narrator/keyboard checklist, offline startup, standard-user install/uninstall and driver-removal release inspection. Reset VM after run. Do not run untrusted PR code on a persistent privileged runner; use ephemeral runners without secrets.
- `macos-native`: native arm64 and x86_64 machines/VMs for minimum and current supported releases, WKWebView behavior, TCC denial, Trash, case-sensitive/insensitive volumes, VoiceOver and signed helper confinement. Compile-only cross targets do not satisfy runtime checks.
- `browser-e2e`: Playwright against the frontend with controlled IPC fixtures, Chromium and WebKit coverage. Label these renderer tests; mocks do not validate the Tauri transport or OS APIs.
- `native-webview-e2e`: qualify the [Tauri-documented WebdriverIO service](https://v2.tauri.app/develop/tests/webdriver/) on pinned dependencies. Embedded test driver is allowed only in an explicitly test-only build; assert its absence in production. Plain `tauri-driver` alone does not provide macOS WKWebView support.
- `nightly-stress`: reference machines, real D2/D3 data, fault injection, malformed-media corpus, leak soak and memory/performance reports. Avoid treating noisy shared-runner times as release benchmarks.
- `release-audit`: SBOM/licenses, vulnerabilities, signed/notarized package validation, update authenticity, migration/rollback constraints and artifact hashes. No deployment occurs without its authorized release workflow.

Uploads: JUnit/test logs, structured benchmark JSON, platform/fixture manifest, privacy-scrubbed traces, screenshots/accessibility audit record and binary checksums. Required jobs must fail if the expected suite or artifact is missing. Cache keys include OS/architecture/toolchain/lockfile; caches are not trusted release artifacts. Retain failure artifacts for investigation without user data.

## Traceability and release evidence

Each test case records requirement ID, phase, fixture, expected result and evidence path. Roadmap gates define acceptance. A milestone report lists passed, failed, skipped and unverified checks separately, remaining defects, measured budgets and follow-up tasks. Critical data-loss/security defects prevent proceeding to another phase. Lower-severity deferrals need explicit impact and scope decisions.

Windows validation in Phase 00: **unverified; no Windows execution performed**. macOS runtime validation: **unverified; no application exists**. The workflow above is the required plan, not evidence of successful runs.

## Phase 07 renderer checks

`pnpm test` includes preference recovery, menu execution and accessible feedback tests. `pnpm test:e2e` includes system/explicit theme, density persistence, reduced motion, modal keyboard wrapping, menu/context keyboard navigation, table sorting, resizing and 100k-grid DOM bounds. Light/dark × compact/comfortable screenshots are attached to the Playwright report. Renderer CI runs on macOS and Windows; screenshots require human review and are not approved golden baselines.

## Phase 09 — Tabs, windows and workspaces

The session smoke harness tests native tab transfer, abrupt termination and two relaunches in an isolated profile. Playwright covers 256 tabs, split panes and restoration. See [validation and limits](PHASE09_VALIDATION.md).

The session browser suite checks concurrent layout saves and removal in two windows, legacy migration, active-tab visibility at 256 tabs and native path history after reload. The unified workspace suite injects an IndexedDB write failure and checks that the failed layout stays out of the list.
