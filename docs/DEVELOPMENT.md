# Development workflow

> Use [Phase 25 packaging](release/PACKAGING.md) for test installers and opt-in signing configuration. The default development build produces a standalone executable.

## Prerequisites

Install Rust through rustup (the repository pins 1.100.1 with rustfmt/clippy), Node 24.23.0 and pnpm 11.25.0. macOS needs Xcode command-line tools and an OS meeting the support baseline. Windows needs Visual Studio C++ build tools/Windows SDK and WebView2; ARM64 builds additionally require ARM64 C++ tools. Use a native host for each OS.

This machine's validation toolchains are isolated in ignored `.tooling/`. `node scripts/run.mjs <command> ...` uses them when present and otherwise uses PATH. No global shell configuration is modified. On a clean checkout, install prerequisites normally; `.tooling` is not required or checked in.

## Commands from the repository root

```sh
pnpm install --frozen-lockfile
pnpm env:check
pnpm build
pnpm check
pnpm rust:fmt
pnpm rust:lint
pnpm rust:test
pnpm dev
```

`pnpm dev` runs the Tauri native app and Vite with a development-only CSP/devtools overlay. `pnpm --filter @explorer/desktop dev` runs only the browser UI and correctly shows that the desktop is unavailable. It never fabricates backend health.

```sh
pnpm desktop:build
pnpm desktop:smoke
pnpm exec playwright install chromium webkit
pnpm test:e2e
pnpm bench
```

Production uses embedded static assets, no development server and no webview devtools. Bundling is currently disabled: build produces an unsigned executable, not a signed distributable installer. `desktop:smoke` launches that binary, requires startup and frontend-ready structured events, imposes a timeout and writes `artifacts/native-smoke.json` and `.log`. The native window briefly opens and closes. The native probe also checks window transfer, restore, search, storage, duplicates, cleanup planning, archives, previews and photo metadata. It does not automate every native dialog.

For explicit targets:

```sh
pnpm desktop:build aarch64-apple-darwin
pnpm desktop:build x86_64-apple-darwin
pnpm desktop:build x86_64-pc-windows-msvc
pnpm desktop:build aarch64-pc-windows-msvc
```

Install each target with `rustup target add <target>` first. Cross-architecture compile does not prove launch compatibility; run the resulting binary on that architecture. `desktop:smoke <path-to-binary>` supports target-specific output. Build scripts pass paths as arguments to support repository names containing spaces.

## Configuration and contracts

`config/development.toml` and `config/production.toml` are compiled into the backend and validated before launch. Production profile follows Rust release compilation. The only runtime override is `EXPLORER_LOG_LEVEL=error|warn|info|debug|trace`; invalid values fail startup without printing their contents. No `.env` file or arbitrary environment filters are loaded. Vite exposes only deliberately named `VITE_PUBLIC_` values; do not place secrets there.

Edit wire DTOs in `crates/contracts/src/lib.rs`, run `pnpm contracts:generate`, and review generated schemas/types/validators under `packages/contracts/src/generated/`. `pnpm contracts:check` detects drift. Do not hand-edit generated output. `pnpm boundaries` validates every direct Cargo dependency against the documented allowlist. Adding a crate/dependency requires updating the policy and explaining its active responsibility.

## Validation and CI

`pnpm check` runs strict TypeScript, ESLint, Prettier, Vitest, contract drift and Cargo boundaries. Rust formatting/lint/tests and build/launch are separate explicit commands. Playwright covers Chromium/WebKit renderer behavior. Criterion measures admission cost; this is not a filesystem benchmark.

`.github/workflows/validate.yml` runs macOS ARM64, macOS Intel and Windows x64 native jobs plus renderer E2E. Enable `ENABLE_WINDOWS_ARM64=true` only when the repository can use `windows-11-arm`; this additional job fails on actual build/test errors rather than ignoring them. Runner versions may need a reviewed update as GitHub retires images. Windows x64 hosted Server runners establish build/API startup evidence, not Windows 11 desktop certification.

The scheduled/manual dependency audit checks npm advisories and RustSec. Dependabot proposes pinned updates weekly. Review licenses, release notes and security changes; run frozen installs and all applicable checks before accepting updates. Production publication remains disabled. Signing is an explicit release packaging option.

## Optional local macOS bundle

After `pnpm desktop:build`, run `pnpm --filter @explorer/desktop exec tauri bundle --bundles app` on macOS to produce `target/release/bundle/macos/File Explorer.app`. This development bundle has not been signed/notarized for distribution. The default build still creates only the executable.
