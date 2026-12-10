# ADR 0005: Brokered previews with qualified decoder confinement

Date: 2026-12-03. Status: **Proposed Phase 00 baseline**. Mandated stack choices inherit AGENTS.md; implementation and empirical qualification are not yet approved or complete.

## Context

Files and metadata are hostile inputs; format breadth must not compromise trusted mutation services.

## Decision

Broker minimal read handles into confined helpers; validate output and cap dimensions/time/memory. Start with common raster/text, embedded RAW previews later. Qualify native adapters individually.

## Alternatives considered

In-process native handlers reduce plumbing but share the core trust boundary. A process alone offers crash isolation, not access control. Bundling every codec adds licensing/security cost.

## Consequences and risks

More packaging and IPC complexity; disable high-risk formats if sandbox proof fails. LibRaw/FFmpeg are not adopted until license/build and sandbox gates pass.

## Validation and revisit trigger

Phase 04 outside-canary/network/process denial tests on both OSes; Phase 06 each enabled format and color-fidelity corpus.

References: [architecture](../ARCHITECTURE.md), [technology comparison and primary sources](../TECHNOLOGY_EVALUATION.md), [testing](../TESTING.md), [risk register](../KNOWN_ISSUES.md).
