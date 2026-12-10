# ADR 0013: Native semantic desktop UI primitives

Status: accepted for Phase 07.

The foundation proposed Radix UI and Tailwind, but neither is installed. Phase 07 uses shared semantic CSS tokens, native buttons/tables/progress and native modal dialog with explicit focus wrapping, plus small React menu/tab adapters. This avoids new dependency versions and preserves existing shell integration. TanStack Virtual remains the virtualization engine and is now declared by its shared UI consumer.

Tradeoff: menu behavior and accessibility regressions require component and cross-engine browser coverage. Nested menus, arbitrary rich tooltip content and complex composed popovers are outside this implementation; reassess Radix before adding them. The existing HTML/CSS approach is deliberate, not an assertion that all future interaction patterns should be hand-built.
