# ADR 0007: Explicit platform baseline and layered native validation

Date: 2026-12-03. Status: **Proposed Phase 00 baseline**. Mandated stack choices inherit AGENTS.md; implementation and empirical qualification are not yet approved or complete.

## Context

Cross-platform dependencies do not prove compatibility or accessibility; browser mocks cannot validate native behavior.

## Decision

Propose macOS 14 arm64/x86_64 and Windows 11 25H2 x64 with security-maintained revision policy. Use Vitest/Playwright for renderer tests and qualify an additional WebdriverIO Tauri harness for native webviews. Direct signed distribution initially.

## Alternatives considered

Supporting every OS/CPU and stores immediately multiplies scope. Hosted Windows server builds alone cannot qualify Windows 11. Test-only driver routes must not enter production.

## Consequences and risks

Requires native runners and separate manual assistive-technology evidence. Additional test tooling is an additive proposal, not replacement of the mandated stack. OS minimums may rise by ADR before release.

## Validation and revisit trigger

Phase 01 pinned harness/toolchain and native feasibility; Phase 08 release compatibility, signature, offline and test-driver absence evidence.

References: [architecture](../ARCHITECTURE.md), [technology comparison and primary sources](../TECHNOLOGY_EVALUATION.md), [testing](../TESTING.md), [risk register](../KNOWN_ISSUES.md).
