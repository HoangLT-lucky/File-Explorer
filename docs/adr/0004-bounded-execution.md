# ADR 0004: Hybrid bounded work scheduling

Date: 2026-12-03. Status: **Proposed Phase 00 baseline**. Mandated stack choices inherit AGENTS.md; implementation and empirical qualification are not yet approved or complete.

## Context

Filesystem syscalls and CPU decoding must not block UI or async executor threads; background work spans all windows.

## Decision

Tokio coordinates; explicit bounded blocking pools handle filesystem work; Rayon handles admitted CPU work; dedicated threads handle native affinity. One global scheduler implements priorities, fairness, cancellation and per-volume admission.

## Alternatives considered

Pure async does not make blocking syscalls cancellable; one thread per job is unbounded; one serial worker makes remote latency block local interaction.

## Consequences and risks

Started blocking calls may outlive cancellation requests. Report pending work and circuit-break affected volumes. Pool sizes are proposed defaults until measurement.

## Validation and revisit trigger

Phase 01 scheduler tests; Phase 03 disconnection/cancellation; Phase 08 concurrent workload budgets.

References: [architecture](../ARCHITECTURE.md), [technology comparison and primary sources](../TECHNOLOGY_EVALUATION.md), [testing](../TESTING.md), [risk register](../KNOWN_ISSUES.md).
