# ADR 0026 · Signed updates and release dependencies

## Decision

The desktop host owns update checks. Local windows have no updater plugin permissions and cannot supply keys, origins, package bytes or install paths. Production credentials belong to a protected build machine. Internal test builds omit the optional Rust update feature entirely. Keep reqwest, base64, minisign-verify and tauri-plugin-updater optional and confined to the desktop crate.

The public key and per-target HTTPS endpoint come from the build configuration. Verify a detached signature over the exact response before parsing JSON. Select the exact platform entry and require a strictly newer stable version and same-origin package. Disable redirects. Limit metadata to 128 KiB, signature to 4 KiB and payload to 128 MiB. Require approval through a native prompt before requesting the payload. Check the package signature and signed version through the Tauri updater. Installation requires a clean exit after the job pool joins and the storage checkpoint succeeds. A quit during transfer discards incomplete in-memory data.

A release operator must validate the staging service, matching keypair, native signatures, interrupted installation and recovery on each target before enabling this build in production. Record a rotation plan with a replacement-key release and a separately authenticated manual installation route for machines that miss that release. There is no production feed in this repository.

## Search and dependency decisions

The change from Tantivy 0.25 to 0.27 removes the old LRU library. Catalog policy generation 3 rejects previous generations. The next authorized refresh builds the alternate slot and publishes only after both stores commit. Direct search remains available.

Cargo.lock includes optional dependencies. The dependency audit runs on the full lockfile and a second check inspects normal and build dependency graphs for each target, with and without update support. The updater is absent in default builds. The check rejects a future introduction of chrono or pin-utils into an active graph. Keep the unmaintained chrono advisory visible in the lockfile scan until upstream serde_with retires its optional feature.
