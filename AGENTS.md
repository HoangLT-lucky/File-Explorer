# Cross-Platform File Explorer — Engineering Rules

## 1. Project Objective

Build a production-grade, high-performance, scalable desktop file explorer and storage management application for macOS and Windows 11.

The application must support:

* Advanced file and folder management.
* Universal file previews.
* Image and RAW photography management.
* Disk usage analysis.
* Advanced file search.
* Duplicate file detection.
* Storage management.
* External and network storage.
* Native operating system integration.
* Modern and responsive desktop UI.

The application must be local-first, privacy-focused, reliable, extensible, and suitable for long-term development.

## 2. Engineering Principles

* Use Rust for core application logic and performance-critical operations.
* Use Tauri 2 for the desktop application shell.
* Use React and TypeScript for the presentation layer.
* Follow Clean Architecture and modular monolith principles.
* Maintain strict separation between presentation, application, domain, infrastructure, and platform-specific layers.
* Prefer composition over inheritance.
* Prefer explicit interfaces and typed contracts.
* Avoid unnecessary abstractions.
* Avoid duplicated business logic.
* Avoid unnecessary dependencies.
* Do not introduce microservices into the desktop architecture.
* Never place all application logic inside a single crate or component.
* Evaluate the scalability implications of every major architectural decision.

## 3. Technology Stack

Use the following proposed technologies, subject to compatibility and performance validation:

* Rust
* Tauri 2
* React
* TypeScript
* Vite
* Tailwind CSS
* Radix UI
* Zustand
* Tokio
* Rayon
* SQLite
* SQLx
* Tantivy
* Notify
* Jwalk
* TanStack Virtual
* Tracing
* windows-rs
* objc2
* Vitest
* Playwright
* Criterion

Document any technology substitutions through Architecture Decision Records.

## 4. Architecture Rules

The dependency direction must remain:

Presentation → Application → Domain

Infrastructure and platform implementations must implement interfaces defined by the appropriate inner layers.

The domain layer must not depend on:

* Tauri
* React
* SQLite
* Operating system APIs
* UI frameworks
* External infrastructure implementations

All operating system-specific behavior must be isolated behind platform abstractions.

Do not create unnecessary crates merely to satisfy an architectural diagram. Create modules first where appropriate and extract independent crates when their responsibilities and dependency boundaries are established.

## 5. Performance Rules

* Never block the UI thread.
* Never execute blocking filesystem operations directly on asynchronous runtime threads.
* Never load millions of file entries into frontend memory.
* Never render thousands of DOM elements simultaneously.
* Use progressive loading, pagination, virtualization, and batched events.
* Use bounded worker pools.
* Implement task prioritization and cancellation.
* Implement backpressure.
* Avoid unnecessary memory allocations and data copying.
* Avoid transmitting large binary buffers through JSON IPC.
* Prioritize visible content.
* Implement incremental indexing.
* Implement memory and disk cache limits.
* Pause or reduce background processing when system resources are constrained.
* Benchmark performance before introducing optimizations.

## 6. Filesystem Safety

* Respect native operating system permissions.
* Handle symbolic links, junctions, mount points, and hard links correctly.
* Prevent recursive traversal loops.
* Preserve native path representations.
* Do not assume every filesystem is case-sensitive.
* Do not assume every path is valid UTF-8.
* Handle Unicode normalization differences.
* Handle external drive disconnection.
* Handle files being changed or removed during operations.
* Do not silently overwrite files.
* Do not silently delete files.
* Prefer native Trash or Recycle Bin operations.
* Require explicit confirmation for permanent deletion.
* Never automatically delete files based on storage recommendations.
* Treat all external files and metadata as untrusted input.

## 7. UI/UX Rules

* Build a consistent desktop design system.
* Support native light and dark appearance.
* Support high-DPI displays.
* Support keyboard-first navigation.
* Support accessibility.
* Support resizable panels.
* Support multiple tabs and windows.
* Support native keyboard conventions for macOS and Windows.
* Use native window decorations where practical.
* Avoid excessive animations.
* Avoid oversized UI components.
* Avoid unnecessary visual clutter.
* Maintain responsive interactions during background operations.
* Persist user preferences and workspace layouts.

## 8. Security and Privacy

* Keep user files and metadata local by default.
* Do not upload user data without explicit authorization.
* Apply least-privilege access.
* Restrict Tauri IPC capabilities.
* Validate IPC requests.
* Do not expose unrestricted filesystem commands to the frontend.
* Do not execute scripts contained in previewed files.
* Isolate untrusted preview decoders where practical.
* Protect against path traversal, archive extraction attacks, malicious documents, decompression bombs, and malformed media.
* Do not log sensitive file contents.
* Do not request administrator privileges unless required by an explicitly authorized operation.

## 9. Testing Rules

Every feature must include appropriate tests.

Required testing categories:

* Rust unit tests.
* Integration tests.
* Frontend component tests.
* End-to-end tests.
* Performance benchmarks.
* Memory usage tests.
* Security tests.
* Regression tests.
* Cross-platform compatibility tests.
* Accessibility tests.
* Failure recovery tests.

All destructive tests must operate exclusively on isolated temporary directories or disposable test volumes.

## 10. Development Workflow

Before implementing any phase:

1. Inspect the existing repository.
2. Understand the current architecture.
3. Review existing implementations.
4. Identify missing requirements.
5. Identify architectural risks.
6. Define implementation tasks.
7. Define acceptance criteria.
8. Identify affected modules.
9. Define the testing strategy.
10. Implement the approved scope.

After implementing any phase:

1. Run Rust formatting.
2. Run Rust linting.
3. Run TypeScript type checking.
4. Run frontend linting.
5. Execute unit tests.
6. Execute integration tests.
7. Execute relevant end-to-end tests.
8. Execute relevant performance benchmarks.
9. Review security implications.
10. Review architecture boundaries.
11. Review UI/UX.
12. Update documentation.
13. Record remaining limitations.

Do not mark a feature complete merely because the UI exists.

A feature is complete only when its underlying functionality, error handling, integration, and acceptance criteria have been verified.

Never fabricate test results, benchmark results, or platform compatibility results.

If Windows testing cannot be performed on the current development machine, clearly report it as unverified and provide a Windows CI validation workflow.

## 11. Documentation

Maintain the following documentation:

* README.md
* AGENTS.md
* docs/ARCHITECTURE.md
* docs/ROADMAP.md
* docs/REQUIREMENTS.md
* docs/IPC_CONTRACTS.md
* docs/DATABASE_SCHEMA.md
* docs/SECURITY.md
* docs/PERFORMANCE.md
* docs/TESTING.md
* docs/PLATFORM_COMPATIBILITY.md
* docs/KNOWN_ISSUES.md
* docs/CHANGELOG.md
* docs/adr/

Documentation must remain synchronized with the implementation.

## 12. Definition of Done

Every completed phase must provide:

* Working implementation.
* Updated documentation.
* Passing applicable tests.
* Verified acceptance criteria.
* Performance measurements where applicable.
* Security review.
* Known limitations.
* Remaining technical debt.
* Recommended next steps.

Do not proceed to another phase while unresolved critical defects exist in the current phase.
