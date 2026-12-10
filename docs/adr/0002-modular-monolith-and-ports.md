# ADR 0002: Modular monolith with inward dependencies

Date: 2026-12-03. Status: **Proposed Phase 00 baseline**. Mandated stack choices inherit AGENTS.md; implementation and empirical qualification are not yet approved or complete.

## Context

The application is local-first; independent services would add operational cost without a distributed requirement.

## Decision

Use domain, application, infrastructure, platform, contracts and shell boundaries. Define application ports in inner layers. Keep feature boundaries as modules unless independent crate boundaries have a concrete purpose.

## Alternatives considered

Single giant crate weakens enforcement; per-feature microcrates add friction; microservices violate the desktop architecture rules.

## Consequences and risks

Composition root depends on adapters; domain/application do not. Helper processes are deployment-internal isolation, not distributed services. Build graph checks enforce direction.

## Validation and revisit trigger

Phase 01 compile graph and mocked-port tests; new crates need responsibility and dependency rationale.

References: [architecture](../ARCHITECTURE.md), [technology comparison and primary sources](../TECHNOLOGY_EVALUATION.md), [testing](../TESTING.md), [risk register](../KNOWN_ISSUES.md).
