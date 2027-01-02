# File Explorer — future development backlog

Status: proposed, not implemented. Import into `docs/planning/` in the existing Rust repository. Baseline: previously discussed Phase 27.3; verify actual repository state before assigning phases. FileOS reference: https://fileosmac.com/ and https://fileosmac.com/docs/ . Competitor feature claims are carried forward from the discussion and require independent verification.

## Codex import instructions
1. Read this file, `photography.md` and `backlog.json`.
2. Audit existing modules, dependencies, UI, tests and roadmap. Map each backlog ID to existing code; classify implemented, partial, missing, redesign or refactor.
3. Merge into existing planning documents without duplicating functionality or changing production code. Preserve stable IDs; reconcile phase numbering.
4. Record dependencies, acceptance criteria, risks and test coverage. Mark unknowns explicitly. Do not begin implementation until approved.

## Product scope
Retain Explorer, Gallery, Storage Overview, Disk Usage/Treemap, Large Files/Largest Folders, Application Monitor and Process Monitor. Extend with workspaces, smart organization, safe cleanup, developer tools and offline photography assistance. macOS first; preserve Windows adapter boundaries.

## Architecture and safety
Share filesystem metadata, incremental indexing, scanning, previews and background jobs. Use bounded concurrency, cancellation, progress, cache invalidation and platform adapters. Evaluate SQLite, Tantivy, Tokio, Rayon, notify, BLAKE3, gix, sysinfo, objc2 and windows-rs against existing dependencies before adoption.

All destructive operations use preview, explicit confirmation, conflict handling, operation journal and Trash/recovery where supported. Never force-delete protected system files or bypass OS security. Revalidate file identity and permissions immediately before changes; handle symlinks, hard links, external drives, cloud placeholders and interrupted operations. Verify copies before removing sources. Do not equate age or missing access timestamps with disuse. Process termination must verify PID identity, block protected processes, prefer graceful quit and require confirmation for force quit. Package removal and server termination follow equivalent safeguards.

## UI and testing
Unified collapsible sidebar, customizable navigation, consistent toolbar, tabs, context menus, dialogs, charts and Liquid Glass treatment. Light/Dark/System, contrast, keyboard access, Apple Silicon scaling and responsive layouts. Test actual app launch and interaction, screenshots, visual regression, accessibility, permissions, cancellation, recovery, external storage, session restoration and 10K/100K/1M-file fixtures. Use disposable fixtures for destructive tests; never user files. Establish measured performance baselines before setting numerical targets.

## Roadmap
See machine-readable backlog.json. P0 foundation and safety first; P1 core user value; P2 optional expansion. Photography is a dedicated Gallery submodule, not a replacement for Lightroom.
