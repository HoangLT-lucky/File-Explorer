# Phase 28 — Smart Disk Cleanup

Proposed roadmap; audit current implementation before coding. P0 foundation, P1 core enhancement, P2 advanced. Dependencies are conservative sequential gates; testing runs throughout.

## Phase 28.0 — Research and audit (P0)

**Implementation:** Inspect workspace, dependencies, licenses, existing scanners and design tokens; verify rule evidence.

**UI icon:** `clipboard-check` (reuse existing icon family if different).

**Acceptance:** Architecture audit and feature matrix; no destructive operations.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.1 — Unified storage index (P0)

**Implementation:** Shared SQLite metadata, volume/file identity, allocated and logical sizes, incremental events, bounded queues.

**UI icon:** `database` (reuse existing icon family if different).

**Acceptance:** Shared index, cancellation, no redundant full scans.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.2 — Central safety engine (P0)

**Implementation:** Validate roots, ownership, permissions, identity, links, active apps, cloud and protected resources; fail closed.

**UI icon:** `shield-check` (reuse existing icon family if different).

**Acceptance:** All destructive entry points enforce policy.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.3 — Platform adapters (P0)

**Implementation:** macOS FSEvents/Foundation and Windows USN/Win32; native Trash and Recycle Bin; capability detection.

**UI icon:** `hard-drive` (reuse existing icon family if different).

**Acceptance:** Unsupported actions disabled; no permanent fallback.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.4 — Rule registry (P0)

**Implementation:** Versioned declarative rules with evidence, supported versions, exclusions, retention and impact.

**UI icon:** `list-checks` (reuse existing icon family if different).

**Acceptance:** Reject unknown or corrupt rules; no arbitrary commands.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.5 — Smart scan (P0)

**Implementation:** Quick, Deep, Custom and Safe modes; progressive results, pause, cancel, partial errors.

**UI icon:** `scan-search` (reuse existing icon family if different).

**Acceptance:** Read-only scan; responsive UI.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.6 — Cleanup dashboard (P0)

**Implementation:** Disk selector, capacity metrics, category table, filters, inspector, selection footer.

**UI icon:** `sparkles` (reuse existing icon family if different).

**Acceptance:** Drill-down, sorting, selection and explanations.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.7 — Executor and recovery (P0)

**Implementation:** Immutable reviewed plans, final identity validation, per-item journal, native recoverable removal.

**UI icon:** `trash-2` (reuse existing icon family if different).

**Acceptance:** No silent permanent deletion; accurate partial results.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.8 — General and browser cleanup (P0)

**Implementation:** Verified caches, expired temporary files, archived logs, installers, downloads; privacy separate.

**UI icon:** `globe` (reuse existing icon family if different).

**Acceptance:** Protect credentials, active databases and user content.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.9 — Duplicates (P1)

**Implementation:** Size grouping, identity filtering, partial/full BLAKE3, byte verification; perceptual similarity advisory.

**UI icon:** `files` (reuse existing icon family if different).

**Acceptance:** Keep verified copy; protect backups and dependencies.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.10 — Uninstaller and leftovers (P1)

**Implementation:** Application inventory, native uninstall, separate support files and user data.

**UI icon:** `package-minus` (reuse existing icon family if different).

**Acceptance:** No force uninstall or shared dependency removal.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.11 — Developer cleanup (P1)

**Implementation:** Cargo, Xcode, Node, Python, Docker, Gradle, Homebrew; rebuild cost and activity.

**UI icon:** `code-2` (reuse existing icon family if different).

**Acceptance:** Protect source, lockfiles, credentials, volumes and active builds.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.12 — Photography and video (P1)

**Implementation:** Lightroom, Photoshop, Luminar, Capture One, ON1, Premiere, Resolve, Final Cut; previews and caches.

**UI icon:** `camera` (reuse existing icon family if different).

**Acceptance:** Protect originals, catalogs, sidecars, presets and projects.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.13 — Gaming and communication (P2)

**Implementation:** Verified game caches, installers, meeting media and messaging thumbnails.

**UI icon:** `gamepad-2` (reuse existing icon family if different).

**Acceptance:** Protect saves, mods, messages and local-only content.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.14 — Native maintenance (P1)

**Implementation:** OS-managed update cleanup, snapshots and backups; advisory for recovery and hibernation.

**UI icon:** `settings` (reuse existing icon family if different).

**Acceptance:** No direct protected system deletion.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.15 — Storage growth (P1)

**Implementation:** Daily/weekly/monthly snapshots, growth contributors, capacity forecasts with sufficient data.

**UI icon:** `trending-up` (reuse existing icon family if different).

**Acceptance:** No invented history or unsupported predictions.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.16 — Application advisor (P1)

**Implementation:** Read supported settings; performance-first, balanced and storage-saving profiles.

**UI icon:** `sliders-horizontal` (reuse existing icon family if different).

**Acceptance:** Advisory unless documented write mechanism exists.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.17 — Migration and archive (P1)

**Implementation:** Destination validation, metadata preservation, copy/checksum verification, separate source removal approval.

**UI icon:** `arrow-right-left` (reuse existing icon family if different).

**Acceptance:** Preserve source on failure or cancellation.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.18 — Cloud optimization (P2)

**Implementation:** Detect online-only, local, pinned, syncing and error states; supported offload only.

**UI icon:** `cloud` (reuse existing icon family if different).

**Acceptance:** No remote deletion or unintended hydration.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.19 — Recovery planner (P1)

**Implementation:** Rank eligible actions by recovery, risk, rebuild cost, time and workflow impact.

**UI icon:** `list-filter` (reuse existing icon family if different).

**Acceptance:** Safety constraints override scoring; no guaranteed uncertain savings.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.20 — Scheduled maintenance (P1)

**Implementation:** Read-only scheduled scans, low capacity notifications, quiet hours and resource throttling.

**UI icon:** `calendar-clock` (reuse existing icon family if different).

**Acceptance:** No unattended destructive actions.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.21 — Process integration (P1)

**Implementation:** Detect running apps, builds, rendering and disk activity; defer unsafe actions.

**UI icon:** `activity` (reuse existing icon family if different).

**Acceptance:** No automatic termination; unknown state defers cleanup.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.22 — Performance (P0)

**Implementation:** Virtualized tables, bounded workers, batched SQL, lazy thumbnails, incremental scanning.

**UI icon:** `gauge` (reuse existing icon family if different).

**Acceptance:** Benchmark 1–10 million files; no UI-thread I/O.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.23 — Functional automation (P0)

**Implementation:** Unit, integration, property and end-to-end tests; isolated destructive fixtures.

**UI icon:** `test-tube` (reuse existing icon family if different).

**Acceptance:** Mandatory tests pass and regressions resolved.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.24 — Visual automation (P0)

**Implementation:** Light/dark, scaling, contrast, dialogs, menus, charts, icons, keyboard and accessibility.

**UI icon:** `layout-dashboard` (reuse existing icon family if different).

**Acceptance:** Approved screenshot baselines and visual review.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.25 — Security audit (P0)

**Implementation:** Race conditions, symlink/junction escapes, malicious rules, disconnection, crash recovery.

**UI icon:** `shield-alert` (reuse existing icon family if different).

**Acceptance:** Any unauthorized destructive operation blocks release.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.

## Phase 28.26 — Release validation (P0)

**Implementation:** Build, launch, test, capture screenshots, fix, repeat; platform compatibility reports.

**UI icon:** `check-circle` (reuse existing icon family if different).

**Acceptance:** Verified release reports and documented limitations.

**Status:** Planned; compile, test, launch, inspect screenshots and document results before completion.
