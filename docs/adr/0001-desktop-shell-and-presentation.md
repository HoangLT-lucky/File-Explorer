# ADR 0001: Tauri 2 and React presentation

Date: 2026-12-03. Status: **Proposed Phase 00 baseline**. Mandated stack choices inherit AGENTS.md; implementation and empirical qualification are not yet approved or complete.

## Context

AGENTS.md mandates Rust, Tauri 2 and React/TypeScript; rich desktop interaction must retain testable business logic.

## Decision

Use Tauri 2 only as composition root/transport/native shell. React renders bounded view models with Vite, semantic controls and virtualization. Rust owns all file-operation policies.

## Alternatives considered

Iced, egui and Slint avoid a browser bridge but require separate desktop/accessibility qualification; Vue and Svelte are credible renderers but conflict with the mandated React baseline. See TECHNOLOGY_EVALUATION.md for official sources.

## Consequences and risks

Platform webviews differ and need native qualification; capability hardening and schema validation remain mandatory. No claim of lower memory is accepted without measurement.

## Validation and revisit trigger

Phase 01: both OS launch/accessibility/virtualization/IPC and memory gates. Revisit only after a failed measured gate and explicit rule change.

References: [architecture](../ARCHITECTURE.md), [technology comparison and primary sources](../TECHNOLOGY_EVALUATION.md), [testing](../TESTING.md), [risk register](../KNOWN_ISSUES.md).
