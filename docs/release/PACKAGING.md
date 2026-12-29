# Candidate packaging and release controls

Use the [pinned environment](../DEVELOPMENT.md) and a clean, reviewed source tree with frozen dependencies. Run `pnpm check`, `pnpm rust:fmt`, `pnpm rust:lint`, `pnpm rust:test`, `pnpm test:e2e --workers=2` and `pnpm release:check`. Review advisories, notices, platform evidence and [open findings](../PHASE25_VALIDATION.md) before considering distribution.

## Cleanup safety checks

Both signed and unsigned candidates run `pnpm cleanup:audit` through the same [audit module](../../scripts/cleanup-audit.mjs) before staging. Cargo must succeed and each required test must report one pass. Missing, ignored, repeated and failed results stop packaging. The checks exercise the current host. Use native validation on each release platform before distribution. See the [Phase 28 report](../PHASE28_VALIDATION.md) for scope and limitations.

## Internal test builds

Run on the matching OS. Install each Rust target with rustup first. Build one target at a time. The script checks version agreement, builds with Cargo.lock, bundles the native application, adds notices, and emits SHA256SUMS for transport files in a unique directory under `artifacts/phase25/packages`. Separate directories prevent mixing old packages with new evidence. The scripts do not publish.

```sh
pnpm release:package aarch64-apple-darwin
pnpm release:package x86_64-apple-darwin
pnpm release:package x86_64-pc-windows-msvc
pnpm release:package aarch64-pc-windows-msvc
```

Mac packages contain a single-architecture application, ZIP and compressed DMG with an Applications link. Run `pnpm release:dmg "<package directory>"` on an interactive Mac. This requires a matched DMG and ZIP with unique checksum entries. It verifies the checksums, mounts the image read-only, copies the application to a temporary directory and detaches the image. It checks both app signatures, compares the extracted files and notices, checks the bundle identifier, version and architecture, then launches the DMG copy with a disposable profile. Launch Services starts a new instance. The smoke report records the exit status of `open -W` in `launcherExitCode` and requires the app’s own `recovery.shutdown` event for `cleanShutdown`. A launcher timeout preserves the temporary profile because the app may still be running. Test Gatekeeper separately on a clean Mac using the actual downloaded and quarantined distribution.

The [Windows workflow](../../.github/workflows/packages.yml) is manual. Use a disposable VM without an earlier installation. The default x64 hosted runner covers Server only. Select the x64 client input only for a dedicated interactive Windows 11 x64 runner labelled explorer-test. The ARM job requires a Windows 11 ARM64 runner with the native C++ tools. The [Tauri installer guide](https://v2.tauri.app/distribute/windows-installer/) describes the NSIS installer stub and native ARM64 payload. The workflow checks installed PE architecture, notices, startup, recovery and removal. Test update, refusal, permissions and reboot separately.

## Signing and notarization

Internal builds request ad-hoc signing on Mac and no production signing on Windows. A valid ad-hoc seal alone has no verified publisher. The optional `--signed` mode is for a protected release machine only. Never put private keys or passwords in repository files, CLI arguments, build logs or published artifacts.

- Follow [Tauri macOS signing](https://v2.tauri.app/distribute/sign/macos/). Install the Developer ID Application identity and provide APPLE_SIGNING_IDENTITY, APPLE_API_ISSUER, APPLE_API_KEY and APPLE_API_KEY_PATH from a protected environment. The embedded media helper uses the signing identity with its existing sandbox entitlements and hardened runtime. The bundler handles the app. The script verifies its seal, stapling and Gatekeeper acceptance, then signs, submits, staples and validates the DMG. Confirm the helper can still decode files under quarantine.
- Follow [Tauri Windows signing](https://v2.tauri.app/distribute/sign/windows/). Provide the installed signing certificate thumbprint in WINDOWS_CERTIFICATE_THUMBPRINT and an HTTPS RFC 3161 endpoint in WINDOWS_TIMESTAMP_URL. The overlay selects SHA-256. SignTool must be available for verification. Check the actual signer, timestamp and certificate chain on the installed application and installer.

## Automatic update configuration

Updates are **disabled** in these test builds. The [configuration generator](../../scripts/release-config.mjs) prepares Tauri updater artifact signing only when both `--signed` and `--updates` are explicit. Use a dedicated update key with TAURI_SIGNING_PRIVATE_KEY and TAURI_SIGNING_PRIVATE_KEY_PASSWORD, the matching encoded EXPLORER_UPDATE_PUBLIC_KEY and an approved static HTTPS EXPLORER_UPDATE_URL. The checks validate encoding and required settings. Verify the real key pair against a signed staging build. Never publish the private key. See [Tauri updater configuration](https://v2.tauri.app/plugin/updater/).

Both flags compile the optional [native updater](../../apps/desktop/src-tauri/src/updates.rs). Use a separate static endpoint ending in `/darwin-aarch64.json`, `/darwin-x86_64.json`, `/windows-x86_64.json` or `/windows-aarch64.json` for the target. The packaging script stages the versioned payload, detached signature, platform JSON, signed JSON sidecar and hashes. Host them together on the configured HTTPS origin only after staging acceptance. The script does not upload anything.

In an update-enabled build choose **File Explorer → Check for Updates**. Setting EXPLORER_CHECK_UPDATES_ON_START to 1 opts into a launch check. Manual checks report errors. A failed unattended check leaves startup alone. The native confirmation asks whether to download and install at the next clean quit. A rejected prompt or interrupted download leaves the installed application unchanged. Finish file operations, quit normally, then reopen the application.

[ADR 0026](../adr/0026-signed-updates.md) records the trust and shutdown boundaries. Before release verify actual signed and notarized builds, a matching key pair, refusal of invalid packages and metadata, downgrade rejection, offline startup, interrupted installation, key rotation and recovery with a private staging service. The local fixture verifies signatures only. No production feed or production key is configured here.
