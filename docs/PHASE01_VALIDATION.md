# Phase 01 validation evidence

Completed local validation: 2026-12-04 (Asia/Ho_Chi_Minh). Implementation and local acceptance are complete. Cross-platform runtime qualification remains pending actual CI/native runs. No Phase 02 features were started.

## Environment

macOS 26.7.3 (25G342), native ARM64. Rust 1.100.1, Cargo 1.100.1, Node 24.23.0, pnpm 11.25.0. Rust and Node were installed under ignored `.tooling/` without changing global shell configuration. Playwright uses its standard per-user browser cache. No remote repository, commit, push or release publication was created.

## Acceptance evidence

| Criterion                  | Result and evidence                                                                                                                                                                                                                                                              |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rust workspace compiles    | Passed workspace test compilation and optimized Tauri release build for aarch64 macOS. Five responsible packages; no empty crates.                                                                                                                                               |
| Frontend builds            | Vite production build passed; approximately 267.44 kB JS / 81.96 kB gzip, plus 2.67 kB CSS. Strict TypeScript passed.                                                                                                                                                            |
| Tauri application launches | Native production smoke passed: process exit 0, structured `foundation.start` and `frontend.ready` events, real React-to-Rust IPC. One observed launch took 1,752 ms; this is a single sample, not a p95 SLA.                                                                    |
| Native visual check        | Local `.app` bundle opened, production status visible, resource-policy cards and controls rendered without clipping in the inspected window. “Check connection” remained healthy. Accessible headings/buttons were exposed in the native AX tree. This is not a VoiceOver audit. |
| Logging works              | JSON event unit test passed and actual startup/renderer events captured by the native smoke script. Default logs contain no user paths or file content.                                                                                                                          |
| Automated tests execute    | 7 Rust tests, 4 Vitest component/contract tests and 2 Playwright tests (Chromium/WebKit) passed. Native smoke adds the actual transport/webview integration check.                                                                                                               |
| Formatting/lint            | rustfmt check, Clippy with `-D warnings`, ESLint and Prettier checks passed.                                                                                                                                                                                                     |
| Architecture boundaries    | `pnpm boundaries` passed; domain has no external dependencies and inner layers do not import Tauri/infrastructure.                                                                                                                                                               |
| Contracts                  | Generated Rust→JSON Schema→TypeScript/standalone validators pass drift check. Validators do not require CSP-unsafe runtime code generation.                                                                                                                                      |
| Config/environment         | Both embedded profiles and invalid configuration tests passed; `pnpm env:check` verified pinned tools and macOS build prerequisites.                                                                                                                                             |
| CI configured              | Immutable action pins, frozen dependency installation, native build/test/launch jobs, renderer E2E and scheduled/manual dependency audits are configured. Remote workflows have not been run.                                                                                    |
| Dependencies               | Exact direct versions and both lockfiles checked in as repository files; peer dependencies compatible. No database/search/decoder packages added merely as placeholders.                                                                                                         |

## Performance infrastructure

Criterion `admit_and_dispatch` completed 100 samples after a 3-second warmup and approximately 5 seconds of sampling: reported interval **42.981–43.190 ns**, estimate **43.084 ns**. This measures an empty-queue admission/dispatch cycle with an atomic cancellation token; it does not establish large-queue complexity, filesystem throughput or UI responsiveness under file I/O. Full runs and CI `--test` benchmark smoke both succeeded.

The browser E2E tests open a synthetic 100,000-row diagnostic, scroll far into it, verify fewer than 200 mounted rows and focus the viewport. They do not load real filesystem entries or establish full screen-reader behavior. No calibrated whole-process memory, idle CPU, large-folder or disk throughput claim is made.

## Dependency and security review

`pnpm audit --audit-level high`: no known vulnerabilities reported at the time of validation. RustSec audit: **zero vulnerabilities**, with informational advisory **RUSTSEC-2026-0543** marking `chrono 0.4.45` unmaintained. It is a transitive lockfile dependency through `serde_with`; the native macOS inverse dependency tree did not activate it. Retain visibility of the advisory and review upstream resolution/other target graphs before production; no ignore rule was added.

Local inventories are in `artifacts/npm-licenses.json` and `artifacts/cargo-licenses.json` (286 packages in the filtered macOS Cargo metadata inventory). License metadata is not a complete distribution/legal approval: review target-specific dependency notices, MPL/attribution obligations and the chosen product license before shipping. Exact native dependency and codec qualification remains subject to later phase gates.

Only two read-only/lifecycle IPC commands are exposed to the local main window. No generic filesystem, shell, remote network permission or test automation server was introduced. Production devtools are disabled. The application is unsigned/unnotarized for distribution; the local `.app` bundle is for development validation, not release certification.

## Artifacts and remaining qualification

- Executable: `target/release/explorer-desktop`.
- Local app: `target/release/bundle/macos/File Explorer.app` (approximately 8.38 MiB).
- Native launch records: `artifacts/native-smoke.json` and `artifacts/native-smoke.log`.
- Rust audit: `artifacts/rust-audit.json`.
- Criterion reports: `target/criterion/` or the Criterion output directory selected by the toolchain.
- Playwright report: `playwright-report/`.

Artifacts, toolchains, caches and build outputs are ignored by Git. The configured CI uploads smoke/browser evidence; no remote execution has been claimed.

Windows x64, Windows ARM64 and macOS Intel builds/launches remain **unverified locally**. Windows ARM64 is opt-in via repository variable `ENABLE_WINDOWS_ARM64=true` where `windows-11-arm` is available. Windows hosted Server x64 jobs cannot by themselves certify Windows 11 interactive behavior. Minimum supported OS revisions, full VoiceOver/Narrator interaction, calibrated memory/CPU budgets and signed installers remain qualification work. The proposed full job execution system is not implemented: Phase 01 contains its bounded admission policy and tests only.

Recommended next step: review this foundation, run the configured remote/native matrix when a repository is connected, then separately authorize Phase 02. No critical local build or startup defect remains known.
