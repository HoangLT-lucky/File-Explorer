# ADR 0003: SQLite durable state with Tantivy projection

Date: 2026-12-03. Status: **Proposed Phase 00 baseline**. Mandated stack choices inherit AGENTS.md; implementation and empirical qualification are not yet approved or complete.

## Context

User state/operation journaling need transactional durability; portable search needs controlled scope and query behavior.

## Decision

Use local SQLite via SQLx for durable state/catalog/outbox, one writer and bounded readers. Tantivy holds rebuildable indexed documents with checkpointed idempotent replay.

## Alternatives considered

redb requires custom relational/query mechanisms; DuckDB targets analytics; native search has platform-specific coverage. SQLite-only search remains a viable small-scope fallback if Tantivy qualification fails, but substitution requires a new ADR.

## Consequences and risks

Two stores introduce consistency and disk headroom work. Never treat search results as authorization. Journal persistence precedes mutation. Durable annotations are separate from disposable cache.

## Validation and revisit trigger

Phase 05: replay/crash, migration, quota and 1M search gates; Phase 08 10M qualification.

References: [architecture](../ARCHITECTURE.md), [technology comparison and primary sources](../TECHNOLOGY_EVALUATION.md), [testing](../TESTING.md), [risk register](../KNOWN_ISSUES.md).
