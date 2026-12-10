# ADR 0008: Minimal executable foundation and pinned toolchain

Date: 2026-12-03. Status: accepted for Phase 01 implementation; cross-platform runtime qualification remains pending CI evidence.

## Context

The user authorized a repository/engineering foundation, including native launch validation. Phase 00 describes the eventual system, not a requirement to install every proposed library immediately. Empty platform/database/decoder crates would not enforce useful boundaries today.

## Decision

Create five responsible Rust packages: domain (validated resource policy), application (request policy, foundation service and bounded admission queue), contracts (wire DTOs and schema generator), infrastructure (validated embedded configuration and structured logging), and desktop (Tauri composition root). Do not create a platform or decoder crate before native file/preview adapters exist. No SQLite, Tantivy, Tokio, Rayon, filesystem plugins, Tailwind, Radix or Zustand dependency is added without an active use. Current bounded admission has no I/O or execution workers; later job execution will use ADR 0004's hybrid model.

Use Rust 1.100.1, Node 24.23.0 and pnpm 11.25.0 with exact direct dependency versions and checked-in Cargo/pnpm lockfiles. TypeScript 6.0.3 is selected because the current typescript-eslint peer range excludes TypeScript 7; no unsupported peer bypass. Prettier 3.10.1 satisfies a one-day release-age policy. Shared frontend packages contain active UI primitives/tokens, generated transport contracts and strict compiler configuration.

Schemars derives JSON Schema from Rust DTOs. A build script generates TypeScript and standalone Ajv validators, avoiding runtime code generation incompatible with CSP. CI regenerates into a temporary directory and compares committed artifacts. Transport schemas do not import domain models.

A native `--smoke-test` mode exits successfully only after the real renderer calls authorized IPC. It grants no extra permissions or test server. Browser E2E checks the honest disconnected fallback and a 100,000-row synthetic virtualization diagnostic. Full VoiceOver/Narrator audits and richer native interaction automation remain outstanding; launch evidence is not a complete accessibility certification.

## Consequences

The thin UI is an engineering foundation, not a file explorer implementation. The worker count describes policy, not running worker threads. JSON logging goes to stderr; CI/smoke scripts capture it explicitly. Persistent log files/rotation await a storage policy adapter. Production configuration disables webview devtools and remote asset/network access; development adds only localhost Vite connectivity. Unsigned native binaries are built; installation, signing, notarization and update delivery remain Phase 08 work.

CI qualifies native macOS ARM64, macOS Intel and Windows x64 builds/tests/launches where runners are available. Windows ARM64 is configured as an opt-in native job (`ENABLE_WINDOWS_ARM64=true`) because runner availability depends on the repository/account. No conditional job is reported as passed when skipped.

## Sources and validation

- [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/)
- [Tauri application command manifest](https://docs.rs/tauri-build/latest/tauri_build/struct.AppManifest.html)
- [Schemars](https://docs.rs/schemars/latest/schemars/)
- [GitHub runner architecture and labels](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)

See [development workflow](../DEVELOPMENT.md) and [Phase 01 evidence](../PHASE01_VALIDATION.md) for actual verification and limitations.
