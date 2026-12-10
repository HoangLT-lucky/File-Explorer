# ADR 0006: Lossless identity and recoverable operation plans

Date: 2026-12-03. Status: **Proposed Phase 00 baseline**. Mandated stack choices inherit AGENTS.md; implementation and empirical qualification are not yet approved or complete.

## Context

Filesystem names, permissions, race behavior and crash semantics differ by volume and OS.

## Decision

Preserve bytes/UTF-16, use opaque entry references and handle-time checks, plan before mutation, journal each item and require explicit conflicts. Cross-volume moves verify destination before removing source.

## Alternatives considered

UTF-8-only paths lose valid names; string canonicalization alone loses races; filesystem-wide rollback is not generally available.

## Consequences and risks

More explicit partial states and recovery UX. Undo is limited to validated receipts; storage estimates are not deletion authority. Network ambiguity can require refusing an operation.

## Validation and revisit trigger

Phase 02 path corpus; Phase 03 race/crash/no-data-loss tests; Phase 07 duplicate revalidation.

References: [architecture](../ARCHITECTURE.md), [technology comparison and primary sources](../TECHNOLOGY_EVALUATION.md), [testing](../TESTING.md), [risk register](../KNOWN_ISSUES.md).
